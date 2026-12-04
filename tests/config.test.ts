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

test('security headers are configured without blocking inline print script', () => {
  const config = read('next.config.mjs');
  assert.match(config, /X-Content-Type-Options/);
  assert.match(config, /Referrer-Policy/);
  assert.match(config, /X-Frame-Options/);
  assert.doesNotMatch(config, /Content-Security-Policy/);
});
