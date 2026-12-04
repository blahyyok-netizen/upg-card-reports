import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { GET as getUpg } from '../app/api/upg/route';
import { GET as getPdf } from '../app/api/export/pdf/route';
import { POST as postExport } from '../app/api/export/route';
import { GET as getSettings } from '../app/api/settings/route';
import { POST as postAuth } from '../app/api/auth/route';
import { createSession } from '../lib/auth';

const RealDate = globalThis.Date;
const originalFetch = globalThis.fetch;
const savedEnv: Record<string, string | undefined> = {};

function setFakeDate(iso: string) {
  const fixed = new RealDate(iso).getTime();
  class FixedDate extends RealDate {
    constructor(...args: unknown[]) {
      super(args.length > 0 ? (args[0] as string | number) : fixed);
    }
    static now() {
      return fixed;
    }
  }
  globalThis.Date = FixedDate as unknown as DateConstructor;
}

function authRequest(url: string, init: RequestInit = {}): NextRequest {
  const token = createSession();
  const headers = new Headers(init.headers);
  headers.set('cookie', `upg_session=${token}`);
  return new NextRequest(url, { ...init, headers } as ConstructorParameters<typeof NextRequest>[1]);
}

beforeEach(() => {
  for (const key of ['NODE_ENV', 'SESSION_SECRET', 'ADMIN_PASSWORD', 'UPG_LOGIN', 'UPG_PASSWORD', 'UPG_BASE_URL']) {
    savedEnv[key] = process.env[key];
  }
  const env = process.env as unknown as Record<string, string | undefined>;
  env.NODE_ENV = 'test';
  env.SESSION_SECRET = 's'.repeat(32);
  env.ADMIN_PASSWORD = 'test-admin-password';
  env.UPG_LOGIN = '';
  env.UPG_PASSWORD = '';
  env.UPG_BASE_URL = 'https://paycontainer.upg.ua/api';
});

afterEach(() => {
  globalThis.Date = RealDate;
  globalThis.fetch = originalFetch;
  for (const [key, value] of Object.entries(savedEnv)) {
    const env = process.env as unknown as Record<string, string | undefined>;
    if (value === undefined) delete env[key];
    else env[key] = value;
  }
});

test('protected route is now public', async () => {
  const response = await getUpg(new NextRequest('http://localhost/api/upg?resource=cards'));
  assert.equal(response.status, 200);
});

test('auth endpoint succeeds without a password', async () => {
  const response = await postAuth(new NextRequest('http://localhost/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  }));
  assert.equal(response.status, 200);
  assert.equal((await response.json() as { ok: boolean }).ok, true);
});

test('demo history route regenerates rows for the current month on every request', async () => {
  setFakeDate('2026-11-24T12:00:00Z');
  const november = await getUpg(authRequest('http://localhost/api/upg?resource=card-history'));
  const novemberJson = (await november.json()) as { data: { transaction_date: string }[] };
  assert.equal(november.status, 200);
  assert.equal(novemberJson.data[0].transaction_date.startsWith('2026-11-'), true);

  setFakeDate('2026-10-31T12:00:00Z');
  const october = await getUpg(authRequest('http://localhost/api/upg?resource=card-history'));
  const octoberJson = (await october.json()) as { data: { transaction_date: string }[] };
  assert.equal(octoberJson.data[0].transaction_date.startsWith('2026-10-'), true);
});

test('PDF route rejects XSS date query with 400', async () => {
  const payload = encodeURIComponent('<img src=x onerror=alert(1)>');
  const response = await getPdf(authRequest(`http://localhost/api/export/pdf?date_from=${payload}&date_to=2026-11-30`));
  assert.equal(response.status, 400);
});

test('PDF route returns 502 when UPG fails', async () => {
  process.env.UPG_LOGIN = 'u';
  process.env.UPG_PASSWORD = 'p';
  globalThis.fetch = (() => Promise.resolve(new Response('{}', { status: 500 }))) as typeof fetch;
  const response = await getPdf(authRequest('http://localhost/api/export/pdf?date_from=2026-11-01&date_to=2026-11-30'));
  assert.equal(response.status, 502);
});

test('export route neutralizes CSV formula injection', async () => {
  const response = await postExport(authRequest('http://localhost/api/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      format: 'csv',
      title: 'x',
      fileName: 'x',
      columns: [{ key: 'a', label: 'A', kind: 'text' }],
      rows: [{ a: '=1+1' }],
    }),
  }));
  const text = await response.text();
  assert.equal(response.status, 200);
  assert.equal(text.includes('"=1+1"'), false);
});

test('settings GET survives an invalid stored base URL', async () => {
  process.env.UPG_BASE_URL = 'bad-value';
  const response = await getSettings(authRequest('http://localhost/api/settings'));
  assert.equal(response.status, 200);
  const json = (await response.json()) as { baseUrl: string };
  assert.equal(json.baseUrl, 'https://paycontainer.upg.ua/api');
});
