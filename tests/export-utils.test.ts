import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAmount, formatAmount, safeCellText, safeFileName } from '../lib/export-utils';

test('parseAmount reads decimal strings with spaces and comma', () => {
  assert.equal(parseAmount('1 234,56'), 123456n);
  assert.equal(parseAmount('6395.40'), 639540n);
  assert.equal(parseAmount(6395.4), 639540n);
});

test('parseAmount rejects malformed money instead of coercing to zero', () => {
  assert.equal(parseAmount('oops'), null);
  assert.equal(parseAmount(Infinity), null);
  assert.equal(parseAmount(null), null);
});

test('formatAmount renders integer cents', () => {
  assert.equal(formatAmount(123456n), '1234.56');
  assert.equal(formatAmount(-242791112n), '-2427911.12');
});

test('safeCellText neutralizes CSV formula prefixes for text', () => {
  assert.ok(String(safeCellText('=1+1', 'text')).startsWith("'"));
  assert.ok(String(safeCellText('+cmd', 'text')).startsWith("'"));
});

test('safeCellText preserves numeric values for Excel', () => {
  assert.equal(safeCellText('-2427911.12', 'number'), -2427911.12);
  assert.equal(safeCellText('not-a-number', 'number'), 'not-a-number');
});

test('safeFileName strips path separators and control characters', () => {
  const name = safeFileName('a/b\r\nX:evil');
  assert.match(name, /^[A-Za-z0-9._-]+$/);
});
