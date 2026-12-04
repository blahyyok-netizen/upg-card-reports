export interface Period {
  from: string;
  to: string;
}

export interface CalendarCell {
  iso: string;
  day: number;
  dim: boolean;
}

const KYIV = 'Europe/Kyiv';
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function kyivParts(value: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: KYIV,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: get('year'), month: get('month'), day: get('day') };
}

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function isValidISODate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1) return false;
  return new Date(Date.UTC(year, month - 1, day)).getUTCDate() === day;
}

export function currentPeriod(now: Date = new Date()): Period {
  const { year, month } = kyivParts(now);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: iso(year, month, 1), to: iso(year, month, lastDay) };
}

export type PeriodValidation =
  | { ok: true; from: string; to: string }
  | { ok: false; error: string };

export function validatePeriod(from: string, to: string): PeriodValidation {
  if (!isValidISODate(from) || !isValidISODate(to)) {
    return { ok: false, error: 'Invalid date format. Expected YYYY-MM-DD.' };
  }
  if (from > to) return { ok: false, error: 'date_from must not be after date_to.' };
  return { ok: true, from, to };
}

export function buildCalendarCells(year: number, monthIndex: number): CalendarCell[] {
  const cells: CalendarCell[] = [];
  const firstOffset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, monthIndex, 0).getDate();

  for (let i = firstOffset - 1; i >= 0; i -= 1) {
    const date = new Date(year, monthIndex - 1, daysInPrevMonth - i);
    cells.push({ iso: iso(date.getFullYear(), date.getMonth() + 1, date.getDate()), day: date.getDate(), dim: true });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ iso: iso(year, monthIndex + 1, day), day, dim: false });
  }
  for (let day = 1; cells.length % 7 !== 0; day += 1) {
    const date = new Date(year, monthIndex + 1, day);
    cells.push({ iso: iso(date.getFullYear(), date.getMonth() + 1, date.getDate()), day: date.getDate(), dim: true });
  }
  return cells;
}
