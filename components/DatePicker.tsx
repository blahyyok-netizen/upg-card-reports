'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { buildCalendarCells } from '@/lib/dates';

const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
const WD = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'];

export default function DatePicker({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const [open, setOpen] = useState(false);
  const [y, setY] = useState(() => (value ? Number(value.slice(0, 4)) : new Date().getFullYear()));
  const [m, setM] = useState(() => (value ? Number(value.slice(5, 7)) - 1 : new Date().getMonth()));
  const ref = useRef<HTMLDivElement>(null);
  const popupId = useId();

  useEffect(() => {
    if (!value) return;
    setY(Number(value.slice(0, 4)));
    setM(Number(value.slice(5, 7)) - 1);
  }, [value]);

  useEffect(() => {
    function onDoc(event: PointerEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', onDoc);
    return () => document.removeEventListener('pointerdown', onDoc);
  }, []);

  function shift(delta: number) {
    const date = new Date(y, m + delta, 1);
    setY(date.getFullYear());
    setM(date.getMonth());
  }

  function toggle() {
    setOpen((current) => !current);
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <label className="field">{label}
        <input
          readOnly
          role="combobox"
          value={value}
          aria-haspopup="dialog"
          aria-controls={popupId}
          aria-expanded={open}
          onClick={toggle}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              toggle();
            }
          }}
          style={{ fontSize: 16, padding: '12px 10px', cursor: 'pointer' }}
        />
      </label>
      {open && (
        <div className="datepicker-pop" id={popupId} role="dialog" aria-label={`Вибір дати: ${label}`}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#111', borderRadius: 8, padding: '9px 10px', fontWeight: 700 }}>
            <span>Вибрати дату...</span>
            <button type="button" aria-label="Закрити календар" onClick={() => setOpen(false)} style={{ background: '#444', color: '#fff', border: 0, borderRadius: '50%', width: 28, height: 28, cursor: 'pointer' }}>✕</button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '13px 2px 10px', fontSize: 19 }}>
            <button type="button" aria-label="Попередній місяць" onClick={() => shift(-1)} style={{ background: '#111', color: '#fff', border: 0, borderRadius: 6, width: 34, height: 30, cursor: 'pointer' }}>‹</button>
            <span>{MONTHS[m]} {y}</span>
            <button type="button" aria-label="Наступний місяць" onClick={() => shift(1)} style={{ background: '#111', color: '#fff', border: 0, borderRadius: 6, width: 34, height: 30, cursor: 'pointer' }}>›</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 4 }}>
            {WD.map((day) => <div key={day} style={{ textAlign: 'center', color: '#bbb', fontSize: 13, padding: 4 }}>{day}</div>)}
            {buildCalendarCells(y, m).map((cell) => (
              <button
                key={cell.iso}
                type="button"
                aria-label={cell.iso}
                disabled={cell.dim}
                onClick={() => {
                  onChange(cell.iso);
                  setOpen(false);
                }}
                style={{ background: cell.iso === value && !cell.dim ? '#1db954' : '#3a3a3a', color: cell.dim ? '#666' : '#eee', border: 0, borderRadius: 6, padding: '10px 0', cursor: cell.dim ? 'default' : 'pointer' }}
              >
                {cell.day}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
