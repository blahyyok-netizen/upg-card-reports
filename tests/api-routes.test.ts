import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPdfHtml, buildCsv, parseExportPayload } from '../lib/export-report';
import type { CardHistoryRow } from '../lib/upg/types';

test('buildPdfHtml rejects an XSS payload in date_from', () => {
  assert.throws(() => buildPdfHtml([], '<img src=x onerror=alert(1)>', '2026-11-30'), /Invalid date/);
});

test('PDF includes the total-without-VAT column', () => {
  const rows = [{
    id: 1, card_id: 1, card_number: '000 001', card_holder: '---', card_owner: 'ТОВ «Демо»',
    fuel_id: 5, fuel: 'Дизельне пальне', price: '28.6000', amount: '46.0000', total: '1315.6000',
    service_station: 'АЗС', address: 'м. Київ', transaction_date: '2026-11-05', transaction_time: '08:29:19',
  }];
  const html = buildPdfHtml(rows, '2026-11-01', '2026-11-30');
  assert.match(html, /Сума без ПДВ/);
  assert.match(html, /1096\.33/);
});

test('PDF omits the per-card subtotal when there is a single card', () => {
  const rows = [{
    id: 1, card_id: 1, card_number: '000 001', card_holder: '---', card_owner: 'ТОВ «Демо»',
    fuel_id: 5, fuel: 'Дизельне пальне', price: '28.6000', amount: '46.0000', total: '1315.6000',
    service_station: 'АЗС', address: 'м. Київ', transaction_date: '2026-11-05', transaction_time: '08:29:19',
  }];
  const html = buildPdfHtml(rows, '2026-11-01', '2026-11-30');
  assert.doesNotMatch(html, /Всього по картці/);
  assert.match(html, /Всього по рахунку/);
});

test('PDF keeps the per-card subtotal when there are multiple cards', () => {
  const base = {
    id: 1, card_id: 1, card_holder: '---', card_owner: 'ТОВ «Демо»',
    fuel_id: 5, fuel: 'Дизельне пальне', price: '28.6000', amount: '46.0000', total: '1315.6000',
    service_station: 'АЗС', address: 'м. Київ', transaction_date: '2026-11-05', transaction_time: '08:29:19',
  };
  const html = buildPdfHtml(
    [{ ...base, card_number: '000 001' }, { ...base, id: 2, card_id: 2, card_number: '000 002' }],
    '2026-11-01',
    '2026-11-30',
  );
  assert.match(html, /Всього по картці/);
  assert.match(html, /Всього по рахунку/);
});

test('PDF print layout has no redundant labels or browser print chrome', () => {
  const rows = [{
    id: 1, card_id: 1, card_number: '000 001', card_holder: '---', card_owner: 'ТОВ «Демо»',
    fuel_id: 5, fuel: 'Дизельне пальне', price: '28.6000', amount: '46.0000', total: '1315.6000',
    service_station: 'АЗС', address: 'м. Київ', transaction_date: '2026-11-05', transaction_time: '08:29:19',
  }];
  const html = buildPdfHtml(rows, '2026-11-01', '2026-11-30');
  assert.match(html, /@page\s*\{\s*size:\s*A4 landscape;\s*margin:\s*0/);
  assert.doesNotMatch(html, /Звіт клієнта|Рахунок за даними API|Підсумки розраховано|Утримувач/);
});

test('PDF header fills the client field with the card owner', () => {
  const rows = [{
    id: 1, card_id: 1, card_number: '000 001', card_holder: '---', card_owner: 'ТОВ «Демо»',
    fuel_id: 5, fuel: 'Дизельне пальне', price: '28.6000', amount: '46.0000', total: '1315.6000',
    service_station: 'АЗС', address: 'м. Київ', transaction_date: '2026-11-05', transaction_time: '08:29:19',
  }];
  const html = buildPdfHtml(rows, '2026-11-01', '2026-11-30');
  const meta = html.split('<section class="meta">')[1].split('</section>')[0];
  assert.ok(meta.includes('ТОВ «Демо»'));
  assert.ok(!meta.includes('class="fill"'));
});

test('PDF print stylesheet uses A4 landscape and repeats table headers', () => {
  const html = buildPdfHtml([], '2026-11-01', '2026-11-30');
  assert.match(html, /@page\s*\{\s*size:\s*A4 landscape/);
  assert.match(html, /thead\s*\{\s*display:\s*table-header-group/);
  assert.doesNotMatch(html, /#9ec8f5|#fff7b2/);
});

test('buildPdfHtml escapes row fields', () => {
  const rows = [{
    id: 1,
    card_id: 1,
    card_number: '000 003',
    card_holder: 'x',
    card_owner: '<script>alert(1)</script>',
    fuel_id: 5,
    fuel: 'Дизельне пальне',
    price: '28.6000',
    amount: '46.0000',
    total: '1315.6000',
    service_station: 'АЗС',
    address: 'м. Київ',
    transaction_date: '2026-11-05',
    transaction_time: '08:29:19',
  }] satisfies CardHistoryRow[];
  const html = buildPdfHtml(rows, '2026-11-01', '2026-11-30');
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('1315.60'));
});

test('buildCsv includes BOM and neutralizes formula injection', () => {
  const payload = parseExportPayload({
    format: 'csv',
    title: 'x',
    fileName: 'x',
    columns: [{ key: 'a', label: 'A', kind: 'text' }],
    rows: [{ a: '=1+1' }],
  });
  assert.equal(payload.ok, true);
  if (!payload.ok) return;
  const csv = buildCsv(payload.payload);
  assert.equal(csv[0], '\uFEFF');
  assert.ok(!csv.includes('"=1+1"'));
  assert.ok(csv.includes('"\'=1+1"'));
});

test('parseExportPayload rejects malformed columns and unknown format', () => {
  assert.equal(parseExportPayload({ format: 'csv', columns: {}, rows: [] }).ok, false);
  assert.equal(parseExportPayload({ format: 'CSV', columns: [], rows: [] }).ok, false);
});
