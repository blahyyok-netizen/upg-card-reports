import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import packageJson from '../package.json';

function read(file: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), file), 'utf8');
}

test('gitignore keeps all env variants out except the example', () => {
  const gitignore = read('.gitignore');
  assert.match(gitignore, /\.env\*/);
  assert.match(gitignore, /!\.env\.example/);
});

test('systemd service binds all interfaces for LAN access', () => {
  const service = read('upgadminka.service');
  assert.match(service, /HOSTNAME=0\.0\.0\.0/);
  assert.match(service, /EnvironmentFile=/);
});

test('deploy script is idempotent, restarts explicitly and does not require admin secrets', () => {
  const script = read('deploy.ps1');
  assert.match(script, /rsync/);
  assert.match(script, /systemctl restart|pm2 reload/);
  assert.match(script, /curl --fail|curl -f/);
  assert.doesNotMatch(script, /StrictHostKeyChecking=no/);
  assert.doesNotMatch(script, /ADMIN_PASSWORD/);
});

test('package start uses the standalone server', () => {
  assert.equal(packageJson.scripts.start, 'node .next/standalone/server.js');
});

test('pm2 config points at the standalone server that exists', () => {
  const config = read('ecosystem.config.js');
  assert.match(config, /script:\s*'\.next\/standalone\/server\.js'/);
});

test('reports page computes the default period per request', () => {
  const page = read('app/reports/page.tsx');
  assert.match(page, /export const dynamic = 'force-dynamic'/);
});

test('install.sh is a self-contained all-in-one setup without hardcoded hosts', () => {
  const script = read('install.sh');
  assert.match(script, /set -euo pipefail/);
  assert.match(script, /nodesource|nodejs/);
  assert.match(script, /git clone/);
  assert.match(script, /npm.*ci/);
  assert.match(script, /npm.*run build/);
  assert.match(script, /daemon-reload/);
  assert.match(script, /systemctl enable/);
  assert.match(script, /curl --fail.*api\/health/);
  assert.match(script, /\/settings/);
  assert.doesNotMatch(script, /192\.168\.\d+\.\d+/);
  assert.doesNotMatch(script, /raspberrypi\.local/i);
  assert.doesNotMatch(script, /\/home\/oleh|\/home\/pi\b/);
  assert.doesNotMatch(script, /\bUser='?oleh'?/i);
});

test('security headers are configured without blocking inline print script', () => {
  const config = read('next.config.mjs');
  assert.match(config, /X-Content-Type-Options/);
  assert.match(config, /Referrer-Policy/);
  assert.match(config, /X-Frame-Options/);
  assert.doesNotMatch(config, /Content-Security-Policy/);
});
