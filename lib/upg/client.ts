import type { ApiResponse, Resource } from './types';
import { resolveBaseUrl } from '../validation';
import { validatePeriod } from '../dates';
import { cacheClear, cacheGet, cacheKey, cacheSet } from './cache';

const TTL = 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT = 30_000;
const TOTAL_TIMEOUT = 5 * 60_000;
const MAX_PAGES = 100;
const RETRY_DELAY = 50;

let cachedToken: string | null = null;
let cachedAt = 0;
let inFlightLogin: Promise<string> | null = null;

export class TruncatedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TruncatedError';
  }
}

function baseUrl(): string {
  return resolveBaseUrl(process.env.UPG_BASE_URL ?? 'https://paycontainer.upg.ua/api');
}

export function isConfigured(): boolean {
  return Boolean(process.env.UPG_LOGIN && process.env.UPG_PASSWORD);
}

export function resetTokenCache(): void {
  clearToken();
  cacheClear();
}

function clearToken(): void {
  cachedToken = null;
  cachedAt = 0;
  inFlightLogin = null;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function login(): Promise<string> {
  if (inFlightLogin) return inFlightLogin;
  inFlightLogin = (async () => {
    const loginValue = process.env.UPG_LOGIN ?? '';
    const password = process.env.UPG_PASSWORD ?? '';
    if (!loginValue || !password) throw new Error('UPG_LOGIN / UPG_PASSWORD not configured');
    const res = await fetch(`${baseUrl()}/login`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ login: loginValue, password }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });
    if (!res.ok) throw new Error(`UPG login failed: ${res.status}`);
    const json = (await res.json()) as { token?: unknown };
    if (typeof json.token !== 'string' || json.token.length === 0) {
      throw new Error('Invalid UPG token in login response');
    }
    cachedToken = json.token;
    cachedAt = Date.now();
    return json.token;
  })();
  try {
    return await inFlightLogin;
  } finally {
    inFlightLogin = null;
  }
}

async function token(): Promise<string> {
  if (cachedToken && Date.now() - cachedAt < TTL) return cachedToken;
  return login();
}

interface ApiResult<T> {
  data: T[];
  meta?: Record<string, unknown>;
  links?: { next?: string | null };
}

function parseResponse<T>(json: unknown, path: string): ApiResult<T> {
  if (!json || typeof json !== 'object' || !Array.isArray((json as ApiResponse<T>).data)) {
    throw new Error(`Invalid UPG response from ${path}`);
  }
  const response = json as ApiResult<T>;
  return response;
}

async function apiFetch<T>(path: string, method: string, body?: URLSearchParams, startedAt = Date.now()): Promise<ApiResult<T>> {
  let t = await token();
  let refreshed = false;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (Date.now() - startedAt > TOTAL_TIMEOUT) throw new Error('UPG request deadline exceeded');
    const res = await fetch(`${baseUrl()}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${t}`,
        ...(method === 'POST' ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
      },
      body,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });
    if (res.status === 401 && !refreshed) {
      clearToken();
      t = await login();
      refreshed = true;
      continue;
    }
    if ((res.status === 429 || res.status >= 500) && attempt < 2) {
      await delay(RETRY_DELAY * (attempt + 1));
      continue;
    }
    if (!res.ok) throw new Error(`UPG ${path} failed: ${res.status}`);
    return parseResponse<T>(await res.json(), path);
  }
  throw new Error(`UPG ${path} failed after retries`);
}

async function fetchAllPages<T>(path: string, body: URLSearchParams, startedAt: number): Promise<T[]> {
  const out: T[] = [];
  let page = 1;
  let lastPage = Number.POSITIVE_INFINITY;
  while (page <= lastPage) {
    if (page > MAX_PAGES) {
      throw new TruncatedError(`UPG history has more than ${MAX_PAGES} pages; maximum supported is ${MAX_PAGES}. Narrow the period.`);
    }
    const p = new URLSearchParams(body.toString());
    p.set('page', String(page));
    const res = await apiFetch<T>(path, 'POST', p, startedAt);
    out.push(...res.data);
    const metaLastPage = res.meta?.last_page;
    if (typeof metaLastPage === 'number') {
      if (metaLastPage > MAX_PAGES) {
        throw new TruncatedError(`UPG history has ${metaLastPage} pages; maximum supported is ${MAX_PAGES}. Narrow the period.`);
      }
      lastPage = metaLastPage;
    } else if (!res.links?.next) {
      break;
    }
    page += 1;
  }
  return out;
}

export async function getResource<T>(
  resource: Resource,
  dateFrom?: string,
  dateTo?: string,
  opts?: { force?: boolean },
): Promise<{ data: T[]; cached: boolean }> {
  const startedAt = Date.now();
  if (resource === 'card-history' || resource === 'coupons-history') {
    const period = validatePeriod(dateFrom ?? '', dateTo ?? '');
    if (!period.ok) throw new Error(period.error);
    const key = cacheKey([resource, period.from, period.to]);
    if (!opts?.force) {
      const hit = cacheGet(key);
      if (hit) return { data: hit as T[], cached: true };
    }
    const body = new URLSearchParams({ date_from: period.from, date_to: period.to });
    const path = resource === 'card-history' ? '/fuel-card-history' : '/coupons-history';
    const data = await fetchAllPages<T>(path, body, startedAt);
    cacheSet(key, data as unknown[]);
    return { data, cached: false };
  }
  const key = cacheKey([resource]);
  if (!opts?.force) {
    const hit = cacheGet(key);
    if (hit) return { data: hit as T[], cached: true };
  }
  let data: T[];
  switch (resource) {
    case 'balance':
      data = (await apiFetch<T>('/fuel-card-balance', 'GET', undefined, startedAt)).data;
      break;
    case 'cards':
      data = (await apiFetch<T>('/fuel-cards', 'GET', undefined, startedAt)).data;
      break;
    case 'coupons':
      data = (await apiFetch<T>('/coupons-info', 'GET', undefined, startedAt)).data;
      break;
    default:
      throw new Error(`Unknown resource: ${resource}`);
  }
  cacheSet(key, data as unknown[]);
  return { data, cached: false };
}
