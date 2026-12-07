import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { getResource, resetTokenCache, TruncatedError } from '../lib/upg/client';

const originalFetch = globalThis.fetch;
let calls: string[] = [];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function mockFetch(handler: (url: string, init?: RequestInit) => Response) {
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push(url);
    return Promise.resolve(handler(url, init));
  }) as typeof fetch;
}

beforeEach(() => {
  resetTokenCache();
  calls = [];
  (process.env as unknown as Record<string, string | undefined>).NODE_ENV = 'test';
  process.env.UPG_LOGIN = 'u';
  process.env.UPG_PASSWORD = 'p';
  process.env.UPG_BASE_URL = 'https://paycontainer.upg.ua/api';
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function defaultLoginHandler(data: unknown = []) {
  return (url: string) => url.endsWith('/login')
    ? jsonResponse({ token: 'test-token' })
    : jsonResponse({ data });
}

test('concurrent requests share one login call', async () => {
  mockFetch(defaultLoginHandler([{ id: 1 }]));
  const results = await Promise.all([getResource('balance'), getResource('balance'), getResource('balance')]);
  assert.equal(results.length, 3);
  assert.deepEqual(results[0].data, [{ id: 1 }]);
  assert.equal(calls.filter((url) => url.endsWith('/login')).length, 1);
});

test('rejects malformed data instead of returning it as rows', async () => {
  mockFetch(defaultLoginHandler({ unexpected: true }));
  await assert.rejects(() => getResource('balance'), /Invalid UPG response/);
});

test('rejects a login response without a token', async () => {
  mockFetch(() => jsonResponse({}));
  await assert.rejects(() => getResource('balance'), /Invalid UPG token/);
});

test('retries a 429 response and returns data', async () => {
  let balanceCalls = 0;
  mockFetch((url) => {
    if (url.endsWith('/login')) return jsonResponse({ token: 'test-token' });
    balanceCalls += 1;
    return balanceCalls === 1 ? jsonResponse({}, 429) : jsonResponse({ data: [{ id: 2 }] });
  });
  const { data: rows, cached } = await getResource('balance');
  assert.deepEqual(rows, [{ id: 2 }]);
  assert.equal(cached, false);
  assert.equal(balanceCalls, 2);
});

test('serves repeated requests from cache without refetching', async () => {
  let balanceCalls = 0;
  mockFetch((url) => {
    if (url.endsWith('/login')) return jsonResponse({ token: 'test-token' });
    balanceCalls += 1;
    return jsonResponse({ data: [{ id: 3 }] });
  });
  const first = await getResource('balance');
  assert.equal(first.cached, false);
  const second = await getResource('balance');
  assert.equal(second.cached, true);
  assert.deepEqual(second.data, [{ id: 3 }]);
  assert.equal(balanceCalls, 1);
});

test('force option bypasses the cache', async () => {
  let balanceCalls = 0;
  mockFetch((url) => {
    if (url.endsWith('/login')) return jsonResponse({ token: 'test-token' });
    balanceCalls += 1;
    return jsonResponse({ data: [{ id: balanceCalls }] });
  });
  await getResource('balance');
  const { data, cached } = await getResource('balance', undefined, undefined, { force: true });
  assert.equal(cached, false);
  assert.deepEqual(data, [{ id: 2 }]);
  assert.equal(balanceCalls, 2);
});

test('reports truncation when history has more than the supported page cap', async () => {
  mockFetch((url) => {
    if (url.endsWith('/login')) return jsonResponse({ token: 'test-token' });
    return jsonResponse({ data: [{ id: 1 }], meta: { last_page: 101 } });
  });
  await assert.rejects(() => getResource('card-history', '2026-11-01', '2026-11-30'), TruncatedError);
});

test('keeps the only page of data when the response has no meta or next link', async () => {
  mockFetch((url) => url.endsWith('/login')
    ? jsonResponse({ token: 'test-token' })
    : jsonResponse({ data: [{ id: 1 }, { id: 2 }] }));
  const { data } = await getResource('card-history', '2026-11-01', '2026-11-30');
  assert.deepEqual(data, [{ id: 1 }, { id: 2 }]);
});

test('stops with TruncatedError when next links never end and meta is missing', async () => {
  mockFetch((url) => {
    if (url.endsWith('/login')) return jsonResponse({ token: 'test-token' });
    return jsonResponse({ data: [{ id: 1 }], links: { next: 'https://example/next' } });
  });
  await assert.rejects(() => getResource('card-history', '2026-11-01', '2026-11-30'), TruncatedError);
});

test('re-login after 401 keeps previously cached data', async () => {
  let balanceCalls = 0;
  let cardsCalls = 0;
  mockFetch((url) => {
    if (url.endsWith('/login')) return jsonResponse({ token: 'test-token' });
    if (url.includes('/fuel-card-balance')) {
      balanceCalls += 1;
      return jsonResponse({ data: [{ id: 1 }] });
    }
    cardsCalls += 1;
    return cardsCalls === 1 ? jsonResponse({}, 401) : jsonResponse({ data: [{ id: 2 }] });
  });
  await getResource('balance');
  await getResource('cards');
  const again = await getResource('balance');
  assert.equal(again.cached, true);
  assert.equal(balanceCalls, 1);
});

test('rejects invalid history dates before making a request', async () => {
  mockFetch(() => { throw new Error('fetch should not be called'); });
  await assert.rejects(() => getResource('card-history', 'bad', '2026-11-30'), /date/);
  assert.equal(calls.length, 0);
});
