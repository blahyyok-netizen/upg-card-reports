import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cacheClear, cacheGet, cacheSet } from '../lib/upg/cache';

beforeEach(() => cacheClear());

test('evicts the least recently used entry, not the oldest inserted', () => {
  for (let i = 0; i < 50; i += 1) cacheSet(`k${i}`, [{ i }]);
  assert.notEqual(cacheGet('k0'), null);
  cacheSet('k50', [{ i: 50 }]);
  assert.notEqual(cacheGet('k0'), null);
  assert.equal(cacheGet('k1'), null);
});
