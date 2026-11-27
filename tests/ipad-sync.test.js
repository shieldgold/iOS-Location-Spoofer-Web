import test from 'node:test';
import assert from 'node:assert/strict';
import { validateLocation, syncLocation } from '../scripts/ipad-sync.mjs';

test('rejects invalid coordinates before running device commands', async () => {
  for (const location of [null, {}, { latitude: 91, longitude: 0 },
    { latitude: 0, longitude: -181 }, { latitude: '37.7', longitude: 0 },
    { latitude: NaN, longitude: 0 }]) {
    assert.throws(() => validateLocation(location));
  }
  assert.deepEqual(validateLocation({ latitude: 0, longitude: 0 }), { latitude: 0, longitude: 0 });
});

test('fetches the protected panel coordinates and targets only the configured iPad', async () => {
  const calls = [];
  const config = { url: 'https://example.workers.dev', token: 'private-test-token', udid: 'test-ipad' };
  await syncLocation(config, {
    fetchFn: async (url, options) => {
      assert.equal(url.pathname, '/loc.json');
      assert.equal(url.searchParams.get('token'), config.token);
      assert.equal(options.redirect, 'error');
      return new Response(JSON.stringify({ latitude: 37.7749, longitude: -122.4194 }));
    },
    execFileFn: async (...args) => { calls.push(args); }
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], '/usr/bin/xcrun');
  assert.deepEqual(calls[0][1], ['devicectl', 'device', 'simulate', 'location', 'coordinate',
    '--device', 'test-ipad', '--latitude', '37.7749', '--longitude=-122.4194']);
});

test('an authentication failure cannot change the device location or leak the token', async () => {
  let invoked = false;
  await assert.rejects(syncLocation({ url: 'https://example.workers.dev', token: 'secret', udid: 'ipad' }, {
    fetchFn: async () => new Response('unauthorized', { status: 401 }),
    execFileFn: async () => { invoked = true; }
  }), { message: 'Location API returned HTTP 401' });
  assert.equal(invoked, false);
});

test('rejects unencrypted panel URLs and missing configuration', async () => {
  for (const config of [{}, { url: 'http://example.com', token: 'secret', udid: 'ipad' },
    { url: 'https://example.com', token: '', udid: 'ipad' }]) {
    await assert.rejects(syncLocation(config));
  }
});
