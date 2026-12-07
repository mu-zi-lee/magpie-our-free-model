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
