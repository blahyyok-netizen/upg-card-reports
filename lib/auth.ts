import crypto from 'node:crypto';

export const COOKIE = 'upg_session';

let fallbackSecret: string | null = null;
let fallbackPassword: string | null = null;
let warned = false;

function isProduction(): boolean {
  return process.env.NODE_ENV === 'production';
}

function warnOnce(): void {
  if (warned) return;
  warned = true;
  console.warn(`[auth] ADMIN_PASSWORD/SESSION_SECRET not set; generated random dev values. Admin password: ${fallbackPassword}`);
}

function secret(): string {
  const configured = process.env.SESSION_SECRET;
  if (configured && configured.length >= 16) return configured;
  if (isProduction()) throw new Error('SESSION_SECRET must be set to a value of at least 16 characters in production');
  if (!fallbackSecret) {
    fallbackSecret = crypto.randomBytes(32).toString('base64url');
    warnOnce();
  }
  return fallbackSecret;
}

function expectedPassword(): string {
  const configured = process.env.ADMIN_PASSWORD;
  if (configured && configured.length > 0 && configured !== 'change-me') return configured;
  if (isProduction()) throw new Error('ADMIN_PASSWORD must be set in production');
  if (!fallbackPassword) {
    fallbackPassword = crypto.randomBytes(12).toString('base64url');
    warnOnce();
  }
  return fallbackPassword;
}

function sign(payload: string): string {
  return crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
}

export function createSession(): string {
  const exp = Date.now() + 8 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ exp })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function constantTimeEqual(a: string, b: string): boolean {
  const left = crypto.createHash('sha256').update(a).digest();
  const right = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(left, right);
}

export function verifySession(token: string | undefined | null): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  if (!payload || !signature) return false;
  if (!constantTimeEqual(signature, sign(payload))) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { exp?: unknown };
    return typeof parsed.exp === 'number' && Number.isFinite(parsed.exp) && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function checkPassword(input: unknown): boolean {
  if (typeof input !== 'string' || input.length === 0) return false;
  return constantTimeEqual(input, expectedPassword());
}
