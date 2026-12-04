import test from 'node:test';
import assert from 'node:assert/strict';
import { filterDemoRows, pageForSearch, searchRows, priceWithoutVat } from '../lib/report-view';
import { generateDemoHistory } from '../lib/mock';

const rows = [
  { id: 1, transaction_date: '2026-10-30' },
  { id: 2, transaction_date: '2026-11-05' },
  { id: 3, transaction_date: '2026-11-30' },
];

test('priceWithoutVat removes 20% VAT per liter', () => {
  assert.equal(priceWithoutVat('102.9000'), '85.75');
  assert.equal(priceWithoutVat('99.9000'), '83.25');
  assert.equal(priceWithoutVat('28.6000'), '23.83');
  assert.equal(priceWithoutVat(''), '');
});

test('filterDemoRows returns only the requested month', () => {
  assert.deepEqual(filterDemoRows(rows, '2026-11-01', '2026-11-30'), [rows[1], rows[2]]);
});

test('generateDemoHistory uses the server current month, not October', () => {
  const generated = generateDemoHistory(new Date('2026-11-24T12:00:00Z'));
  assert.equal(generated.length > 0, true);
  assert.equal(generated.every((row) => String(row.transaction_date).startsWith('2026-11-')), true);
  assert.equal(generated.some((row) => String(row.transaction_date).startsWith('2026-10-')), false);
});

test('pageForSearch resets page when the result set shrinks', () => {
  assert.equal(pageForSearch(20, 5, 50), 1);
  assert.equal(pageForSearch(3, 120, 50), 3);
});

test('searchRows finds nested values', () => {
  const nested = [{ limits: [{ limit_title: 'Дизельне пальне' }] }];
  assert.equal(searchRows(nested, 'дизель').length, 1);
});
