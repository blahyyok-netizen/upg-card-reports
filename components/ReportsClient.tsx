'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DatePicker from './DatePicker';
import { priceWithoutVat, totalWithoutVat, searchRows } from '@/lib/report-view';
import { parseAmount } from '@/lib/export-utils';
import type { Resource } from '@/lib/upg/types';

type Row = Record<string, unknown>;
type ColumnKind = 'text' | 'number' | 'date';

interface ReportDef {
  key: Resource;
  nav: string;
  title: string;
  path: string;
  desc: string;
  columns: { key: string; label: string; kind: ColumnKind }[];
}

const REPORTS: ReportDef[] = [
  { key: 'balance', nav: '1. Залишки', title: 'Залишки на рахунку', path: 'GET /fuel-card-balance', desc: 'Стан рахунку й ліміти.', columns: [
    { key: 'client_name', label: 'Клієнт', kind: 'text' }, { key: 'code_edroup', label: 'ЄДРПОУ', kind: 'text' },
    { key: 'account_number', label: 'Рахунок', kind: 'text' }, { key: 'title', label: 'Тип', kind: 'text' },
    { key: 'balance', label: 'Баланс', kind: 'number' }, { key: 'overdraft', label: 'Овердрафт', kind: 'number' },
    { key: 'day_limit', label: 'Денний ліміт', kind: 'number' }, { key: 'month_limit', label: 'Місячний ліміт', kind: 'number' },
  ] },
  { key: 'cards', nav: '2. Картки', title: 'Паливні картки', path: 'GET /fuel-cards', desc: 'Список карток і лімітів.', columns: [
    { key: 'card_id', label: 'ID', kind: 'number' }, { key: 'card_number', label: 'Номер', kind: 'text' },
    { key: 'card_name', label: 'Назва', kind: 'text' }, { key: 'card_status', label: 'Статус', kind: 'text' },
    { key: 'begin_date', label: 'Початок', kind: 'date' }, { key: 'end_date', label: 'Кінець', kind: 'date' },
    { key: 'limits', label: 'Ліміти', kind: 'text' },
  ] },
  { key: 'card-history', nav: '3. Історія карток', title: 'Історія заправок по картках', path: 'POST /fuel-card-history', desc: 'Кожен рядок — заправка. тут же формується PDF.', columns: [
    { key: 'transaction_date', label: 'Дата', kind: 'date' }, { key: 'transaction_time', label: 'Час', kind: 'text' },
    { key: 'fuel', label: 'Паливо', kind: 'text' },
    { key: 'price', label: 'Ціна', kind: 'number' }, { key: 'priceWithoutVat', label: 'Ціна за літр без ПДВ', kind: 'number' }, { key: 'amount', label: 'Літри', kind: 'number' },
    { key: 'total', label: 'Сума', kind: 'number' }, { key: 'totalWithoutVat', label: 'Сума без ПДВ', kind: 'number' },
    { key: 'service_station', label: 'АЗС', kind: 'text' },
  ] },
  { key: 'coupons', nav: '4. Купони', title: 'Купони клієнта', path: 'GET /coupons-info', desc: 'Видані купони та статуси.', columns: [
    { key: 'client_name', label: 'Клієнт', kind: 'text' }, { key: 'coupon_number', label: 'Номер', kind: 'text' },
    { key: 'coupon_nominal', label: 'Номінал', kind: 'text' }, { key: 'coupon_goods', label: 'Товар', kind: 'text' },
    { key: 'end_date', label: 'Закінчення', kind: 'date' }, { key: 'coupon_status', label: 'Статус', kind: 'text' },
  ] },
  { key: 'coupons-history', nav: '5. Історія купонів', title: 'Де використали купони', path: 'POST /coupons-history', desc: 'Використання купонів за період.', columns: [
    { key: 'client_name', label: 'Клієнт', kind: 'text' }, { key: 'coupon_number', label: 'Номер', kind: 'text' },
    { key: 'coupon_goods', label: 'Товар', kind: 'text' }, { key: 'volume', label: 'Обʼєм', kind: 'number' },
    { key: 'service_station', label: 'АЗС', kind: 'text' }, { key: 'date', label: 'Дата', kind: 'date' },
  ] },
];

function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

type SortState = { key: string; dir: 'asc' | 'desc' } | null;

function compareValues(a: unknown, b: unknown, kind: ColumnKind): number {
  if (kind === 'number') {
    const ac = parseAmount(a);
    const bc = parseAmount(b);
    if (ac !== null && bc !== null) return ac < bc ? -1 : ac > bc ? 1 : 0;
    const an = typeof a === 'number' ? a : Number(String(a ?? '').replace(',', '.'));
    const bn = typeof b === 'number' ? b : Number(String(b ?? '').replace(',', '.'));
    if (Number.isFinite(an) && Number.isFinite(bn)) return an - bn;
  }
  if (kind === 'date') {
    const as = String(a ?? '');
    const bs = String(b ?? '');
    return as < bs ? -1 : as > bs ? 1 : 0;
  }
  return String(a ?? '').localeCompare(String(b ?? ''), 'uk');
}

export default function ReportsClient({ from: initialFrom, to: initialTo }: { from: string; to: string }) {
  const [cur, setCur] = useState<Resource>('card-history');
  const [rows, setRows] = useState<Row[]>([]);
  const [demo, setDemo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [sort, setSort] = useState<SortState>(null);
  const [cached, setCached] = useState(false);
  const requestId = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const def = REPORTS.find((item) => item.key === cur) ?? REPORTS[2];
  const isHistory = cur === 'card-history' || cur === 'coupons-history';

  const load = useCallback(async (force = false) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    setRows([]);
    setCached(false);
    try {
      const qs = new URLSearchParams({ resource: cur });
      if (isHistory) { qs.set('date_from', from); qs.set('date_to', to); }
      if (force) qs.set('refresh', '1');
      const res = await fetch(`/api/upg?${qs.toString()}`, { signal: controller.signal, cache: 'no-store' });
      const json = (await res.json()) as { data?: Row[]; error?: string; demo?: boolean; cached?: boolean };
      if (id !== requestId.current) return;
      if (!res.ok || !Array.isArray(json.data)) throw new Error(json.error ?? `HTTP ${res.status}`);
      setRows(cur === 'card-history'
        ? json.data.map((row) => ({ ...row, priceWithoutVat: priceWithoutVat(row.price), totalWithoutVat: totalWithoutVat(row.total) }))
        : json.data);
      setDemo(Boolean(json.demo));
      setCached(Boolean(json.cached));
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      if (id === requestId.current) {
        setError(e instanceof Error ? e.message : 'Помилка завантаження');
        setRows([]);
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [cur, from, to, isHistory]);

  useEffect(() => {
    load();
    return () => abortRef.current?.abort();
  }, [load]);

  const filtered = useMemo(() => searchRows(rows, q), [rows, q]);
  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const column = def.columns.find((c) => c.key === sort.key);
    const kind = column?.kind ?? 'text';
    const mul = sort.dir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => compareValues(a[sort.key], b[sort.key], kind) * mul);
  }, [filtered, sort, def]);
  const pageRows = sorted;
  const busy = loading || exporting;

  async function exportServer(format: 'csv' | 'xlsx' | 'json') {
    setExporting(true);
    setError('');
    try {
      const res = await fetch('/api/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ format, title: def.title, columns: def.columns, rows: sorted, fileName: cur }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${cur}-export.${format}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 500);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Помилка експорту');
    } finally {
      setExporting(false);
    }
  }

  function openPdf() {
    const qs = new URLSearchParams({ date_from: from, date_to: to });
    window.open(`/api/export/pdf?${qs.toString()}`, '_blank');
  }

  function toggleSort(key: string) {
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: 'asc' };
      if (prev.dir === 'asc') return { key, dir: 'desc' };
      return null;
    });
  }

  return (
    <div className="app-layout">
      <aside className="side">
        <div style={{ fontSize: 24, fontWeight: 900 }}>UPG ADMIN<small style={{ display: 'block', fontSize: 12, color: '#999', fontWeight: 400 }}>Звіти паливних карток</small></div>
        <nav className="nav" style={{ display: 'grid', gap: 7, marginTop: 24 }}>
          {REPORTS.map((item) => (
            <button key={item.key} disabled={busy} onClick={() => setCur(item.key)} style={{ textAlign: 'left', padding: 12, borderRadius: 12, border: item.key === cur ? '1px solid #555' : '1px solid transparent', background: item.key === cur ? '#2a2a2e' : 'transparent', color: '#e8e8e8', cursor: 'pointer', fontWeight: item.key === cur ? 700 : 400 }}>{item.nav}</button>
          ))}
        </nav>
        <div style={{ marginTop: 22, border: '1px solid #262628', borderRadius: 14, padding: 14, background: '#1c1c1e' }}>
          <b>Адміністратор</b>
          <div className="status-text" style={{ fontSize: 13, marginTop: 6 }}>{demo ? 'Демо-дані (UPG не підключено)' : 'Реальні дані UPG'}<br />Сервер: локальний</div>
          <a href="/settings" className="btn" style={{ display: 'inline-block', marginTop: 10, textDecoration: 'none' }}>Налаштування</a>
        </div>
      </aside>
      <main className="main">
        <h1 style={{ fontSize: 30, margin: '0 0 6px' }}>{def.title}</h1>
        <section className="panel">
          <div style={{ background: '#1c1c1e', border: '1px solid #262628', borderRadius: 14, padding: 13, marginBottom: 14 }}><b>{def.title}</b><br /><span style={{ color: '#999' }}>{def.desc}</span></div>
          <div className="controls">
            {isHistory && (
              <>
                <DatePicker label="З дати" value={from} onChange={setFrom} />
                <DatePicker label="До дати" value={to} onChange={setTo} />
              </>
            )}
            <label className="field">Знайти<input value={q} onChange={(e) => { setQ(e.target.value); }} placeholder="Напр. 000 001" /></label>
            <button className="btn primary" disabled={busy} onClick={() => load(true)}>Показати</button>
            {cached && !loading && <span style={{ color: '#999', fontSize: 13 }}>дані з кешу — «Показати» оновить з API</span>}
            <button className="btn" disabled={busy} onClick={() => exportServer('csv')}>CSV</button>
            <button className="btn" disabled={busy} onClick={() => exportServer('xlsx')}>XLSX</button>
            <button className="btn" disabled={busy} onClick={() => exportServer('json')}>JSON</button>
            {cur === 'card-history' && <button className="btn primary" disabled={busy} onClick={openPdf}>PDF «Обіг по обслуговуванню»</button>}
          </div>
          {loading && <p>Завантаження…</p>}
          {error && <p className="error-text" role="alert">{error}</p>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 10, marginBottom: 14 }}>
            <div style={{ border: '1px solid #262628', borderRadius: 14, padding: 14 }}>Записів<b style={{ display: 'block', fontSize: 22 }}>{sorted.length}</b></div>
            <div style={{ border: '1px solid #262628', borderRadius: 14, padding: 14 }}>Період<b style={{ display: 'block', fontSize: 14 }}>{from} → {to}</b></div>
          </div>
          <div className="tbl">
            <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 900, fontSize: 14 }}>
              <thead><tr>{def.columns.map((column) => {
                const active = sort?.key === column.key;
                return (
                  <th key={column.key} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'} style={{ padding: 0, borderBottom: '1px solid #262628' }}>
                    <button type="button" title="Сортувати" onClick={() => toggleSort(column.key)} style={{ display: 'block', width: '100%', padding: '10px 11px', background: 'transparent', border: 0, color: active ? '#fff' : '#999', fontSize: 12, textAlign: 'left', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                      {column.label}{active ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}
                    </button>
                  </th>
                );
              })}</tr></thead>
              <tbody>
                {pageRows.map((row, index) => (
                  <tr key={index}>{def.columns.map((column) => {
                    const text = cellText(row[column.key]);
                    const status = text === 'активний' || text === 'активна' ? 'status-good' : text === 'прострочений' ? 'status-bad' : undefined;
                    return <td key={column.key} className={status} style={{ padding: '10px 11px', borderBottom: '1px solid #262628', whiteSpace: 'nowrap' }}>{text}</td>;
                  })}</tr>
                ))}
                {pageRows.length === 0 && !loading && <tr><td colSpan={def.columns.length} style={{ padding: 12 }}>Нічого не знайдено</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
