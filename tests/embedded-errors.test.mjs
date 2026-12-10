import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyFailure, CODE } from '../vendor/ofm/src/http.js';

for (const [type, code] of [
  ['authentication_error', CODE.credential],
  ['rate_limit_error', CODE.quota],
  ['invalid_request_error', CODE.client],
]) {
  test(`${type} inside successful or statusless responses keeps its classification`, () => {
    for (const status of [undefined, null, 200, 201, 299]) {
      const error = classifyFailure(status, { error: { type, message: 'fixture refusal' } }, 4321);
      assert.equal(error.code, code);
      if (code === CODE.quota) assert.equal(error.providerRetryAfterMs, 4321);
    }
  });
}

test('explicit failure statuses keep priority over generic envelope types', () => {
  for (const type of ['authentication_error', 'rate_limit_error', 'invalid_request_error']) {
    for (const [status, code] of [[401, CODE.credential], [403, CODE.credential],
      [429, CODE.quota], [400, CODE.client], [408, CODE.server], [425, CODE.server], [500, CODE.server]]) {
      assert.equal(classifyFailure(status, { error: { type, message: 'fixture refusal' } }).code, code);
    }
  }
});

test('specific authorization, region and unavailable-model meanings are preserved', () => {
  assert.equal(classifyFailure(200, { type: 'authentication_error', message: 'GitHub 授权无效' }).code, CODE.authorization);
  assert.equal(classifyFailure(200, { type: 'invalid_request_error', message: 'not available in your country' }).code, CODE.region);
  const unavailable = classifyFailure(200, { type: 'invalid_request_error', message: 'model is unavailable' });
  assert.equal(unavailable.code, CODE.server);
  assert.equal(unavailable.unavailable, true);
  assert.equal(classifyFailure(200, { type: 'unrecognized', message: 'fixture refusal' }).code, CODE.server);
});

test('embedded TRAE body limits and 4xx do not enter server retry paths', () => {
  for (const status of [undefined, null, 200, 201]) {
    for (const message of ['Error code: 413', 'EntryTooBig', 'Request Entity Too Large', 'Payload Too Large']) {
      const error = classifyFailure(status, { error: { code: 3003, message } });
      assert.equal(error.code, CODE.client);
      assert.equal(error.status, 413);
    }
    const invalid = classifyFailure(status, { error: { code: 3003, message: 'Error code: 422 invalid body' } });
    assert.equal(invalid.code, CODE.client);
    assert.equal(invalid.status, 422);
    for (const message of ['Error code: 408', 'Error code: 425', 'Error code: 503', 'code=3003 temporary failure']) {
      assert.equal(classifyFailure(status, { message }).code, CODE.server);
    }
  }
  assert.equal(classifyFailure(503, { message: 'EntryTooBig' }).code, CODE.server);
  assert.equal(classifyFailure(200, { type: 'RegionError', message: 'EntryTooBig' }).code, CODE.region);
  assert.equal(classifyFailure(200, { type: 'AuthorizationRequired', message: 'EntryTooBig' }).code, CODE.authorization);
});
