import { parseAmount, formatAmount } from './export-utils';

export function priceWithoutVat(value: unknown): string {
  const cents = parseAmount(value);
  if (cents === null) return '';
  return formatAmount((cents * 5n + 3n) / 6n);
}

export function totalWithoutVat(value: unknown): string {
  const cents = parseAmount(value);
  if (cents === null) return '';
  return formatAmount((cents * 5n + 3n) / 6n);
}

export function filterDemoRows<T extends Record<string, unknown>>(
  rows: T[],
  from: string,
  to: string,
  field = 'transaction_date',
): T[] {
  return rows.filter((row) => {
    const value = String(row[field] ?? '').slice(0, 10);
    return value >= from && value <= to;
  });
}

export function pageForSearch(page: number, filteredCount: number, pageSize: number): number {
  const pages = Math.max(1, Math.ceil(filteredCount / pageSize));
  return Math.min(Math.max(1, page), pages);
}

function stringify(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function searchRows<T extends Record<string, unknown>>(rows: T[], query: string): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((row) => Object.values(row).map(stringify).join(' ').toLowerCase().includes(needle));
}
