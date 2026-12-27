import { isMemoryConstrainedDevice } from './deviceBudget';

/** Сжатые файлы доски. Декодированные растры живут отдельно и ограничены сильнее. */
export const BLOB_CACHE_BUDGET_BYTES = 128 * 1024 * 1024;

/** На iPad и слабых устройствах держим вдвое меньше: blob в памяти + декодированная копия. */
export const BLOB_CACHE_BUDGET_CONSTRAINED_BYTES = 48 * 1024 * 1024;

export function defaultBlobBudgetBytes(): number {
  return isMemoryConstrainedDevice()
    ? BLOB_CACHE_BUDGET_CONSTRAINED_BYTES
    : BLOB_CACHE_BUDGET_BYTES;
}

/** Свежий blob не выкидываем: его могут читать вставка, экспорт или только что открытый файл. */
export const BLOB_CACHE_MIN_AGE_MS = 3 * 60 * 1000;

export const HEAVY_IMAGE_BLOB_BYTES = 2 * 1024 * 1024;
export const HEAVY_IMAGE_IDLE_MS = 25_000;
// A resolver can hand a URL to its consumer in the next microtask.
export const HEAVY_IMAGE_HANDOFF_MS = 1_000;

export type BlobCacheEntry = {
  key: string;
  url: string;
  bytes: number;
  touched: number;
  releasedAt?: number;
};

/**
 * Какие несжатые копии можно отпустить.
 * Закреплённый URL (его прямо сейчас показывает фигура) не трогаем.
 */
export function pickBlobKeysToEvict(
  entries: BlobCacheEntry[],
  pinnedUrls: ReadonlySet<string>,
  now: number,
  budgetBytes = defaultBlobBudgetBytes(),
  minAgeMs = BLOB_CACHE_MIN_AGE_MS,
): string[] {
  let total = 0;
  for (const entry of entries) total += entry.bytes;
  const idleSince = (entry: BlobCacheEntry) => Math.max(entry.touched, entry.releasedAt ?? 0);
  const unpinned = entries.filter((entry) => !pinnedUrls.has(entry.url));
  const expired = unpinned.filter(
    (entry) => entry.releasedAt !== undefined && now - idleSince(entry) >= HEAVY_IMAGE_IDLE_MS,
  );
  const evict = expired.map((entry) => entry.key);
  const expiredKeys = new Set(evict);
  for (const entry of expired) total -= entry.bytes;
  if (total <= budgetBytes) return evict;

  const candidates = unpinned
    .filter((entry) => !expiredKeys.has(entry.key))
    .filter(
      (entry) =>
        now - idleSince(entry) >=
        (entry.releasedAt === undefined ? minAgeMs : HEAVY_IMAGE_HANDOFF_MS),
    )
    .sort(
      (a, b) =>
        Number(b.releasedAt !== undefined) - Number(a.releasedAt !== undefined) ||
        idleSince(a) - idleSince(b),
    );
  for (const entry of candidates) {
    if (total <= budgetBytes) break;
    evict.push(entry.key);
    total -= entry.bytes;
  }
  return evict;
}
