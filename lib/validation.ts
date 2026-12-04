export type SettingsValidation =
  | { ok: true; updates: Record<string, string> }
  | { ok: false; error: string };

const OFFICIAL_BASE_URL = 'https://paycontainer.upg.ua/api';
const MAX_VALUE_LENGTH = 512;

export function resolveBaseUrl(value: string): string {
  const normalized = value.replace(/\/+$/, '');
  if (normalized !== OFFICIAL_BASE_URL) {
    throw new Error('Only the official UPG API base URL is allowed.');
  }
  return normalized;
}

function dangerous(value: string): boolean {
  return /[\r\n\0'`]/.test(value) || value.length > MAX_VALUE_LENGTH;
}

export function validateSettings(input: unknown): SettingsValidation {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Invalid settings payload.' };
  const body = input as Record<string, unknown>;
  const updates: Record<string, string> = {};

  for (const [key, value] of Object.entries(body)) {
    if (value === undefined) continue;
    if (key === 'password' && value === '') continue;
    if (!['baseUrl', 'login', 'password'].includes(key)) {
      return { ok: false, error: `Unsupported setting: ${key}` };
    }
    if (typeof value !== 'string' || dangerous(value)) {
      return { ok: false, error: `Invalid value for ${key}.` };
    }
    if (key === 'baseUrl') {
      try {
        updates.UPG_BASE_URL = resolveBaseUrl(value);
      } catch {
        return { ok: false, error: 'Only the official UPG API base URL is allowed.' };
      }
    }
    if (key === 'login') updates.UPG_LOGIN = value;
    if (key === 'password') updates.UPG_PASSWORD = value;
  }
  return { ok: true, updates };
}

export function serializeEnv(updates: Record<string, string>, existing: string): string {
  let lines = existing.split(/\r?\n/);
  for (const key of Object.keys(updates)) {
    lines = lines.filter((line) => !new RegExp(`^${key}=`).test(line));
  }
  for (const [key, value] of Object.entries(updates)) {
    lines.push(`${key}='${value.replaceAll('$', '\\$')}'`);
  }
  return `${lines.filter((line, index) => line !== '' || index < lines.length - 1).join('\n')}\n`;
}
