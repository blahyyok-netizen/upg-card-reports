import { validatePeriod, isValidISODate } from './dates';
import { parseAmount, formatAmount, safeCellText, safeFileName } from './export-utils';
import type { CardHistoryRow } from './upg/types';

export type ExportKind = 'text' | 'number' | 'date';

export interface ExportColumn {
  key: string;
  label: string;
  kind?: ExportKind;
}

export interface ExportPayload {
  format: 'csv' | 'xlsx' | 'json';
  title: string;
  columns: ExportColumn[];
  rows: Record<string, unknown>[];
  fileName: string;
}

export type ExportPayloadResult =
  | { ok: true; payload: ExportPayload }
  | { ok: false; error: string };

const MAX_COLUMNS = 100;
const MAX_ROWS = 20_000;

export function parseExportPayload(input: unknown): ExportPayloadResult {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Bad payload' };
  const body = input as Record<string, unknown>;
  if (body.format !== 'csv' && body.format !== 'xlsx' && body.format !== 'json') {
    return { ok: false, error: 'Unknown format' };
  }
  if (!Array.isArray(body.columns) || !Array.isArray(body.rows)) return { ok: false, error: 'Bad payload' };
  if (body.columns.length > MAX_COLUMNS || body.rows.length > MAX_ROWS) return { ok: false, error: 'Payload too large' };

  const columns: ExportColumn[] = [];
  for (const raw of body.columns) {
    if (!raw || typeof raw !== 'object') return { ok: false, error: 'Bad column' };
    const column = raw as Record<string, unknown>;
    if (typeof column.key !== 'string' || typeof column.label !== 'string') return { ok: false, error: 'Bad column' };
    const kind = column.kind ?? 'text';
    if (kind !== 'text' && kind !== 'number' && kind !== 'date') return { ok: false, error: 'Bad column kind' };
    columns.push({ key: column.key, label: column.label, kind });
  }
  for (const row of body.rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return { ok: false, error: 'Bad row' };
  }

  return {
    ok: true,
    payload: {
      format: body.format,
      title: typeof body.title === 'string' ? body.title.slice(0, 200) : '',
      columns,
      rows: body.rows as Record<string, unknown>[],
      fileName: safeFileName(typeof body.fileName === 'string' ? body.fileName : 'report'),
    },
  };
}

function esc(value: unknown): string {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function fmtUkDate(iso: string): string {
  if (!isValidISODate(iso)) return esc(iso);
  const [year, month, day] = iso.split('-');
  return `${day}.${month}.${year}`;
}

function parseMoney(value: unknown): bigint {
  const cents = parseAmount(value);
  if (cents === null) throw new Error(`Invalid money value in UPG row: ${String(value)}`);
  return cents;
}

export function buildPdfHtml(rows: CardHistoryRow[], from: string, to: string): string {
  const period = validatePeriod(from, to);
  if (!period.ok) throw new Error(period.error);

  const byCard = new Map<string, CardHistoryRow[]>();
  for (const row of rows) {
    const card = String(row.card_number ?? '');
    const list = byCard.get(card) ?? [];
    list.push(row);
    byCard.set(card, list);
  }
  const clientName = rows.find((row) => typeof row.card_owner === 'string' && row.card_owner.trim() !== '')?.card_owner ?? '';

  let body = '';
  let totalLiters = 0n;
  let totalSum = 0n;
  let totalSumNoVat = 0n;
  for (const [card, items] of byCard) {
    let liters = 0n;
    let sum = 0n;
    let sumNoVat = 0n;
    body += `<tr class="card-row"><td colspan="11">Картка ${esc(card)}</td></tr>`;
    for (const row of items) {
      const rowLiters = parseMoney(row.amount);
      const rowSum = parseMoney(row.total);
      const rowSumNoVat = (rowSum * 5n + 3n) / 6n;
      liters += rowLiters;
      sum += rowSum;
      sumNoVat += rowSumNoVat;
      body += `<tr class="data-row"><td>${fmtUkDate(String(row.transaction_date ?? ''))}</td><td>${esc(row.transaction_time)}</td><td>${esc(row.fuel)}</td><td class="num">${esc(row.price)}</td><td class="num">${esc(row.price)}</td><td class="num">${esc(row.amount)}</td><td class="num">${esc(row.total)}</td><td class="num">${formatAmount(rowSumNoVat)}</td><td>дебет</td><td>${esc(row.service_station)}</td><td>${esc(row.address)}</td></tr>`;
    }
    totalLiters += liters;
    totalSum += sum;
    totalSumNoVat += sumNoVat;
    if (byCard.size > 1) {
      body += `<tr class="subtotal"><td colspan="5">Всього по картці</td><td class="num">${formatAmount(liters)}</td><td class="num">${formatAmount(sum)}</td><td class="num">${formatAmount(sumNoVat)}</td><td colspan="3"></td></tr>`;
    }
  }
  body += `<tr class="grand"><td colspan="5">Всього по рахунку</td><td class="num">${formatAmount(totalLiters)}</td><td class="num">${formatAmount(totalSum)}</td><td class="num">${formatAmount(totalSumNoVat)}</td><td colspan="3"></td></tr>`;

  return `<!doctype html><html lang="uk"><head><meta charset="utf-8"><title>Обіг по обслуговуванню</title><style>
@page { size: A4 landscape; margin: 0; }
* { box-sizing: border-box }
body { padding: 10mm 12mm; font-family: Arial, Helvetica, sans-serif; font-size: 10pt; line-height: 1.35; color: #1c2330; background: #fff }
.sheet { width: 100% }
.masthead { display: grid; grid-template-columns: 1fr auto 1fr; align-items: end; gap: 12px; padding-bottom: 12px; border-bottom: 2px solid #2f5d8a; margin-bottom: 16px }
h1 { grid-column: 2; margin: 0; font-size: 17pt; font-weight: 600; text-align: center }
.wordmark { justify-self: end; font-size: 20pt; font-weight: 700; letter-spacing: -0.5px; color: #1c2330 }
.meta { display: grid; grid-template-columns: 1fr 1.4fr; gap: 16px; margin-bottom: 16px; font-size: 9.5pt }
.meta .row { display: flex; align-items: baseline; gap: 8px }
.meta .label { color: #64748b; min-width: 56px }
.fill { display: inline-block; min-width: 180px; border-bottom: 1px solid #94a3b8 }
.value { font-variant-numeric: tabular-nums }
.client-name { font-weight: 600; color: #1c2330 }
table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 8.7pt; font-variant-numeric: tabular-nums }
th { background: #eef2f6; color: #475569; font-weight: 600; text-align: left; padding: 6px; border-top: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1 }
th.num, td.num { text-align: right }
td { padding: 5px 6px; border-bottom: 1px solid #e2e8f0; vertical-align: top; overflow-wrap: anywhere }
.card-row td { background: #f1f5f9; font-weight: 600; color: #1e293b; padding-top: 7px; padding-bottom: 7px }
.subtotal td { background: #f8fafc; font-weight: 600; border-top: 1px solid #cbd5e1 }
.grand td { background: #e8f0f8; font-weight: 700; border-top: 2px solid #2f5d8a }
@media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact } thead { display: table-header-group } tr { break-inside: avoid } .masthead { break-after: avoid } }
</style></head><body>
<div class="sheet">
  <header class="masthead">
    <h1>Обіг по обслуговуванню</h1>
    <div class="wordmark">upg</div>
  </header>
  <section class="meta">
    <div class="row"><span class="label">Клієнт</span>${clientName ? `<span class="value client-name">${esc(clientName)}</span>` : '<span class="fill"></span>'}</div>
    <div class="row"><span class="label">Період</span><span class="value">з ${fmtUkDate(period.from)} до ${fmtUkDate(period.to)}, 23:59:59</span></div>
  </section>
  <table>
    <colgroup><col style="width:8%"><col style="width:6%"><col style="width:15%"><col style="width:7%"><col style="width:8%"><col style="width:7%"><col style="width:8%"><col style="width:8%"><col style="width:7%"><col style="width:13%"><col style="width:13%"></colgroup>
    <thead><tr><th>Дата</th><th>Час</th><th>Товар, Послуга</th><th class="num">Ціна АЗС, грн.</th><th class="num">Ціна клієнта, грн.</th><th class="num">Кіл-сть</th><th class="num">Сума, грн.</th><th class="num">Сума без ПДВ, грн.</th><th>Операція</th><th>№ АЗС</th><th>Адреса АЗС</th></tr></thead>
    <tbody>${body}</tbody>
  </table>
</div>
</body></html>`;
}

export function buildCsv(payload: ExportPayload): string {
  const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const lines = [
    payload.columns.map((column) => quote(column.label)).join(','),
    ...payload.rows.map((row) => payload.columns.map((column) => quote(String(safeCellText(row[column.key], column.kind ?? 'text')))).join(',')),
  ];
  return `\uFEFF${lines.join('\n')}`;
}
