import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSettings, serializeEnv, resolveBaseUrl } from '../lib/validation';
import { loadEnvConfig } from '@next/env';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('validateSettings rejects CR/LF env injection', () => {
  const result = validateSettings({ password: 'pwn\nADMIN_PASSWORD=attacker' });
  assert.equal(result.ok, false);
});

test('validateSettings rejects private base URL', () => {
  const result = validateSettings({ baseUrl: 'http://127.0.0.1:8080' });
  assert.equal(result.ok, false);
});

test('validateSettings normalizes the official base URL', () => {
  const result = validateSettings({ baseUrl: 'https://paycontainer.upg.ua/api/' });
  assert.deepEqual(result, { ok: true, updates: { UPG_BASE_URL: 'https://paycontainer.upg.ua/api' } });
});

test('validateSettings keeps password unchanged when blank', () => {
  const result = validateSettings({ login: 'new-login', password: '' });
  assert.deepEqual(result, { ok: true, updates: { UPG_LOGIN: 'new-login' } });
});

test('serializeEnv preserves unrelated lines and quotes values with spaces', () => {
  const text = serializeEnv({ UPG_LOGIN: 'a b' }, 'OTHER=keep\nUPG_LOGIN=old\n');
  assert.ok(text.includes('OTHER=keep'));
  assert.ok(text.includes("UPG_LOGIN='a b'"));
});

test('resolveBaseUrl only allows the official UPG API origin', () => {
  assert.equal(resolveBaseUrl('https://paycontainer.upg.ua/api/'), 'https://paycontainer.upg.ua/api');
  assert.throws(() => resolveBaseUrl('http://127.0.0.1:8080'));
});

test('serializeEnv round-trips through the real @next/env parser', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'upgadminka-env-'));
  const value = 'a\\b"c$d';
  try {
    fs.writeFileSync(path.join(dir, '.env'), serializeEnv({ UPG_LOGIN: value }, ''), 'utf8');
    const { combinedEnv } = loadEnvConfig(dir, false, { info() {}, error() {} }, true);
    assert.equal(combinedEnv.UPG_LOGIN, value);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('validateSettings rejects quotes that the env parser cannot preserve', () => {
  assert.equal(validateSettings({ login: "a'b" }).ok, false);
});
