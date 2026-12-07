// Простий in-memory TTL-кеш відповідей UPG API.
// Живе в памʼяті процесу (Map на рівні модуля), пере-життя рестартів не потрібне:
// після рестарту перший запит просто знову піде в API.

const TTL_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 50;

const store = new Map<string, { at: number; data: unknown[] }>();

export function cacheKey(parts: (string | undefined)[]): string {
  return parts.map((part) => part ?? '').join('|');
}

export function cacheGet(key: string): unknown[] | null {
  const hit = store.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > TTL_MS) {
    store.delete(key);
    return null;
  }
  // LRU: оновлюємо позицію, щоб часто вживаний запис не витіснявся першим.
  store.delete(key);
  store.set(key, hit);
  return hit.data;
}

export function cacheSet(key: string, data: unknown[]): void {
  if (store.size >= MAX_ENTRIES) {
    const oldest = store.keys().next();
    if (!oldest.done) store.delete(oldest.value);
  }
  store.set(key, { at: Date.now(), data });
}

export function cacheClear(): void {
  store.clear();
}
