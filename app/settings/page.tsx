'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function SettingsPage() {
  const [baseUrl, setBaseUrl] = useState('https://paycontainer.upg.ua/api');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [configured, setConfigured] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/settings', { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<{ baseUrl?: string; login?: string; upgConfigured?: boolean; hasPassword?: boolean }>;
      })
      .then((j) => {
        setBaseUrl(j.baseUrl ?? 'https://paycontainer.upg.ua/api');
        setLogin(j.login ?? '');
        setConfigured(Boolean(j.upgConfigured));
        setStatus(j.hasPassword ? 'Пароль UPG уже збережено' : 'Пароль UPG ще не збережено');
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === 'AbortError') return;
        setError('Помилка завантаження налаштувань');
      });
    return () => controller.abort();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setStatus('Збереження…');
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseUrl, login, password }),
      });
      const j = (await res.json()) as { ok?: boolean; upgConfigured?: boolean; error?: string };
      if (!res.ok || !j.ok) throw new Error(j.error ?? `HTTP ${res.status}`);
      setConfigured(Boolean(j.upgConfigured));
      setPassword('');
      setStatus('Збережено в .env. Тепер звіти працюють із реальним акаунтом.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Помилка збереження');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ maxWidth: 640, margin: '20px auto', padding: 16 }}>
      <h1 style={{ fontSize: 28, margin: '0 0 8px' }}>Налаштування</h1>
      <p style={{ color: '#999' }}>Логін і пароль реального акаунта UPG зберігаються в `.env` на сервері. Доступ захищено паролем адмінки.</p>
      <form onSubmit={save} style={{ display: 'grid', gap: 14, border: '1px solid #262628', borderRadius: 18, padding: 20, marginTop: 16, background: '#161618' }}>
        <label className="field">Base URL<input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} /></label>
        <label className="field">Логін UPG<input value={login} onChange={(e) => setLogin(e.target.value)} placeholder="Логін від UPG" /></label>
        <label className="field">Пароль UPG<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Залиште порожнім, щоб не змінювати" /></label>
        <div>Status: {configured ? 'реальний акаунт підключено' : 'демо-режим'} • {status}</div>
        {error && <p className="error-text" role="alert">{error}</p>}
        <button className="btn primary" disabled={saving} type="submit">{saving ? 'Збереження…' : 'Зберегти в .env'}</button>
      </form>
      <p style={{ marginTop: 16 }}><Link href="/reports">← Повернутися до звітів</Link></p>
    </div>
  );
}
