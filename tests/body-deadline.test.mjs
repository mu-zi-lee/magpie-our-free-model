import test from 'node:test';
import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { readHead, readRemainder } from '../vendor/ofm/src/http.js';

function stalledJsonHead({ cancel = () => {} } = {}) {
  const prefix = Buffer.from(`{"pad":"${'x'.repeat(4088)}`);
  assert.equal(prefix.byteLength, 4096);
  const stream = new ReadableStream({
    start(controller) { controller.enqueue(prefix); },
    cancel,
  });
  return { stream, head: readHead(stream, 4096, { timeoutMs: 100 }) };
}

test('non-SSE remainder times out after an idle gap and releases the reader', async () => {
  const { stream, head } = stalledJsonHead();
  await assert.rejects(readRemainder(await head, undefined, 30), { code: 'TIMEOUT' });
  assert.equal(stream.locked, false);
});

test('remainder idle timeout renews on bytes and preserves split UTF-8', async () => {
  const text = `{"pad":"${'x'.repeat(4088)}界${'y'.repeat(128)}"}`;
  const bytes = Buffer.from(text);
  let offset = 4096;
  const stream = new ReadableStream({
    start(controller) { controller.enqueue(bytes.subarray(0, offset)); },
    async pull(controller) {
      await new Promise(resolve => setTimeout(resolve, 20));
      const end = Math.min(offset + 32, bytes.length);
      controller.enqueue(bytes.subarray(offset, end));
      offset = end;
      if (offset === bytes.length) controller.close();
    },
  }, { highWaterMark: 0 });
  const head = await readHead(stream, 4096, { timeoutMs: 100 });
  assert.equal(await readRemainder(head, undefined, 45), text);
  assert.equal(stream.locked, false);
});

test('completed sniff releases its reader and flushes a trailing partial character', async () => {
  const stream = new ReadableStream({
    start(controller) { controller.enqueue(Buffer.from([...Buffer.from('{"x":"ok"}'), 0xe2])); controller.close(); },
  });
  const head = await readHead(stream, 4096, { timeoutMs: 100 });
  assert.equal(head.done, true);
  assert.equal(await readRemainder(head, undefined, 30), '{"x":"ok"}�');
  assert.equal(stream.locked, false);
});

test('empty chunks do not renew the remainder deadline', async () => {
  let timer;
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(Buffer.from(`{"pad":"${'x'.repeat(4088)}`));
    },
    pull(controller) {
      return new Promise(resolve => {
        timer = setTimeout(() => {
          controller.enqueue(new Uint8Array(0));
          resolve();
        }, 10);
      });
    },
    cancel() { clearTimeout(timer); },
  }, { highWaterMark: 0 });
  const head = await readHead(stream, 4096, { timeoutMs: 100 });
  await assert.rejects(readRemainder(head, undefined, 35), { code: 'TIMEOUT' });
  assert.equal(stream.locked, false);
});

test('abort is classified promptly even if reader cancellation never settles', async () => {
  let cancels = 0;
  const stream = new ReadableStream({
    start(controller) { controller.enqueue(Buffer.from(`{"pad":"${'x'.repeat(4088)}`)); },
    cancel() { cancels += 1; return new Promise(() => {}); },
  }, { highWaterMark: 0 });
  const controller = new AbortController();
  const head = await readHead(stream, 4096, { timeoutMs: 100 });
  const pending = readRemainder(head, controller.signal, 500);
  controller.abort();
  await assert.rejects(pending, { code: 'ABORTED' });
  assert.equal(cancels, 1);
  assert.equal(stream.locked, false);
  assert.equal(getEventListeners(controller.signal, 'abort').length, 0);
});
