export type ExportCellKind = 'text' | 'number' | 'date';

export function parseAmount(value: unknown): bigint | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? BigInt(Math.round(value * 100)) : null;
  }
  if (typeof value !== 'string') return null;
  const normalized = value.trim().replace(/[\s\u00a0]/g, '').replace(',', '.');
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(normalized);
  if (!match) return null;
  const sign = match[1] === '-' ? -1n : 1n;
  const whole = BigInt(match[2]) * 100n;
  const fraction = match[3] ?? '';
  const firstTwo = (fraction + '00').slice(0, 2);
  const cents = whole + BigInt(firstTwo);
  if (fraction.length > 2 && Number(fraction[2]) >= 5) return sign * (cents + 1n);
  return sign * cents;
}

export function formatAmount(cents: bigint): string {
  const sign = cents < 0n ? '-' : '';
  const abs = cents < 0n ? -cents : cents;
  return `${sign}${abs / 100n}.${String(abs % 100n).padStart(2, '0')}`;
}

function needsFormulaGuard(value: string): boolean {
  return /^[=+\-@\t\r]/.test(value);
}

export function safeCellText(value: unknown, kind: ExportCellKind = 'text'): string | number {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  const text = String(value);
  if (kind === 'number' && text.trim() !== '' && Number.isFinite(Number(text))) {
    return Number(text);
  }
  if (needsFormulaGuard(text)) return `'${text}`;
  return text;
}

export function safeFileName(name: string): string {
  const cleaned = name.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
  return cleaned || 'report';
}
