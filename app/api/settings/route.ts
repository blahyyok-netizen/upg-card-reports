import { NextRequest, NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import { resetTokenCache, isConfigured } from '@/lib/upg/client';
import { requireApiSession } from '@/lib/api-auth';
import { validateSettings, serializeEnv, resolveBaseUrl } from '@/lib/validation';

function envPath() {
  return path.join(process.cwd(), '.env');
}

function writeEnv(updates: Record<string, string>) {
  const p = envPath();
  const existing = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  const content = serializeEnv(updates, existing);
  if (process.platform === 'win32') {
    fs.writeFileSync(p, content, { encoding: 'utf8', mode: 0o600 });
  } else {
    const tmp = `${p}.tmp`;
    fs.writeFileSync(tmp, content, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, p);
  }
  for (const [key, value] of Object.entries(updates)) process.env[key] = value;
  resetTokenCache();
}

export async function GET(req: NextRequest) {
  const unauthorized = requireApiSession(req);
  if (unauthorized) return unauthorized;
  let baseUrl = 'https://paycontainer.upg.ua/api';
  try {
    baseUrl = resolveBaseUrl(process.env.UPG_BASE_URL ?? baseUrl);
  } catch {
    // An invalid stored value must not break the settings page; it can be corrected via POST.
  }
  return NextResponse.json({
    upgConfigured: isConfigured(),
    baseUrl,
    login: process.env.UPG_LOGIN ?? '',
    hasPassword: Boolean(process.env.UPG_PASSWORD),
  });
}

export async function POST(req: NextRequest) {
  const unauthorized = requireApiSession(req);
  if (unauthorized) return unauthorized;
  const body = await req.json().catch(() => ({}));
  const validation = validateSettings(body);
  if (!validation.ok) return NextResponse.json({ error: validation.error }, { status: 400 });
  if (Object.keys(validation.updates).length > 0) writeEnv(validation.updates);
  return NextResponse.json({ ok: true, upgConfigured: isConfigured() });
}
