import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createSession, verifySession, checkPassword } from '../lib/auth';

const SECRET = 'a'.repeat(32);

function signedToken(payload: string, secret = SECRET): string {
  const signature = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

function setEnv(nodeEnv: string, values: Record<string, string | undefined>) {
  (process.env as unknown as Record<string, string | undefined>).NODE_ENV = nodeEnv;
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

test('accepts a valid signed session', () => {
  setEnv('test', { SESSION_SECRET: SECRET });
  const token = createSession();
  assert.equal(verifySession(token), true);
});

test('rejects a token signed with another secret', () => {
  setEnv('test', { SESSION_SECRET: SECRET });
  const token = signedToken(Buffer.from(JSON.stringify({ exp: Date.now() + 60000 })).toString('base64url'), 'b'.repeat(32));
  assert.equal(verifySession(token), false);
});

test('rejects an expired token', () => {
  setEnv('test', { SESSION_SECRET: SECRET });
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() - 1 })).toString('base64url');
  assert.equal(verifySession(signedToken(payload)), false);
});

test('rejects tokens with extra segments', () => {
  setEnv('test', { SESSION_SECRET: SECRET });
  const token = createSession();
  assert.equal(verifySession(`${token}.extra`), false);
});

test('production fails closed without SESSION_SECRET', () => {
  setEnv('production', { SESSION_SECRET: undefined });
  assert.throws(() => createSession(), /SESSION_SECRET/);
});

test('production fails closed without ADMIN_PASSWORD', () => {
  setEnv('production', { ADMIN_PASSWORD: undefined });
  assert.throws(() => checkPassword('anything'), /ADMIN_PASSWORD/);
});

test('checkPassword accepts configured password in constant time', () => {
  setEnv('test', { ADMIN_PASSWORD: 'test-admin-password' });
  assert.equal(checkPassword('test-admin-password'), true);
  assert.equal(checkPassword('wrong'), false);
});
