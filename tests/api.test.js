import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet as verify } from '../functions/verify.js';
import { onRequestGet as getLocation } from '../functions/loc.json.js';
import { onRequestPost as setLocation } from '../functions/set.js';
import { onRequestGet as getModule } from '../functions/ios-location-spoofer.sgmodule.js';
import { readFile } from 'node:fs/promises';

const token = 'test-private-token';
const request = (path, options) => new Request(`https://example.workers.dev${path}`, options);

test('location endpoints reject missing and incorrect tokens', async () => {
  for (const query of ['', '?token=incorrect']) {
    const env = { TOKEN: token };
    assert.equal((await verify({ request: request(`/verify${query}`), env })).status, 401);
    assert.equal((await getLocation({ request: request(`/loc.json${query}`), env })).status, 401);
    assert.equal((await setLocation({ request: request(`/set${query}`, { method: 'POST' }), env })).status, 401);
  }
});

test('authorized writes persist the California coordinates for later reads', async () => {
  const values = new Map();
  const env = {
    TOKEN: token,
    SPOOFER_DATA: {
      async get(key) { return JSON.parse(values.get(key) || 'null'); },
      async put(key, value) { values.set(key, value); }
    }
  };
  const coords = { latitude: 37.7749, longitude: -122.4194, altitude: 16 };
  const response = await setLocation({
    request: request(`/set?token=${token}`, { method: 'POST', body: JSON.stringify(coords) }), env
  });
  assert.equal(response.status, 200);
  const stored = await (await getLocation({ request: request(`/loc.json?token=${token}`), env })).json();
  assert.equal(stored.latitude, coords.latitude);
  assert.equal(stored.longitude, coords.longitude);
  assert.equal(stored.altitude, coords.altitude);
  assert.equal(stored.horizontalAccuracy, 39);
  assert.equal((await verify({ request: request(`/verify?token=${token}`), env })).status, 200);
});

test('generated Shadowrocket module uses this deployment and supplied token', async () => {
  const asset = await readFile(new URL('../public/ios-location-spoofer.sgmodule', import.meta.url), 'utf8');
  const response = await getModule({
    request: request(`/ios-location-spoofer.sgmodule?token=${token}`),
    env: { ASSETS: { async fetch() { return new Response(asset); } } }
  });
  const body = await response.text();
  assert.ok(body.includes('script-path=https://example.workers.dev/location-spoofer.js'));
  assert.ok(body.includes(`configUrl=https://example.workers.dev/loc.json?token=${token}`));
  assert.ok(!body.includes('你的域名'));
  assert.ok(!body.includes('你的Token'));
});
