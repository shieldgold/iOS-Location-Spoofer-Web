#!/usr/bin/env node
// Keep a connected developer-mode iPad in sync with the private web panel.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export function validateLocation(data) {
  if (!data || !Number.isFinite(data.latitude) || Math.abs(data.latitude) > 90 ||
      !Number.isFinite(data.longitude) || Math.abs(data.longitude) > 180) {
    throw new Error('Location API returned invalid coordinates');
  }
  return { latitude: data.latitude, longitude: data.longitude };
}

export async function syncLocation(config, {
  fetchFn = fetch,
  execFileFn = promisify(execFile)
} = {}) {
  if (!config.url || !config.token || !config.udid) {
    throw new Error('Configuration requires url, token and udid');
  }
  const url = new URL('/loc.json', config.url);
  if (url.protocol !== 'https:') throw new Error('Panel URL must use HTTPS');
  url.searchParams.set('token', config.token);
  const response = await fetchFn(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: { 'User-Agent': 'iOS-Location-Spoofer-Web/1.0 (personal iPad bridge)' }
  });
  if (!response.ok) throw new Error(`Location API returned HTTP ${response.status}`);
  const location = validateLocation(await response.json());
  await execFileFn('/usr/bin/xcrun', [
    'devicectl', 'device', 'simulate', 'location', 'coordinate',
    '--device', config.udid,
    '--latitude', String(location.latitude),
    `--longitude=${location.longitude}`
  ], { timeout: 20000 });
  return location;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let config;
  try {
    const configPath = process.argv[2];
    if (!configPath) throw new Error('Usage: node scripts/ipad-sync.mjs /absolute/path/to/access.json');
    config = JSON.parse(await readFile(configPath, 'utf8'));
    const location = await syncLocation(config);
    console.log(`${new Date().toISOString()} Applied ${location.latitude}, ${location.longitude}`);
  } catch (error) {
    const message = config?.token ? error.message.replaceAll(config.token, '[redacted]') : error.message;
    console.error(`${new Date().toISOString()} ${message}`);
    process.exitCode = 1;
  }
}
