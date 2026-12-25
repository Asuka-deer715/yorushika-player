const key = 'desktop-search-history-v1';
const limit = 8;
const maxQueryLength = 200;
type HistoryStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function identity(query: string) {
  return query.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ');
}

function clean(entries: unknown): string[] {
  if (!Array.isArray(entries)) return [];
  const result: string[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    if (typeof entry !== 'string') continue;
    const query = entry.trim();
    if (!query || query.length > maxQueryLength) continue;
    const id = identity(query);
    if (seen.has(id)) continue;
    seen.add(id);
    result.push(query);
    if (result.length >= limit) break;
  }
  return result;
}

/** Only deliberate query submissions call remember; this data stays on this device. */
export function createSearchHistory(storage: () => HistoryStorage = () => localStorage) {
  function list(): string[] {
    try {
      const raw = storage().getItem(key);
      return raw && raw.length <= 16_384 ? clean(JSON.parse(raw)) : [];
    } catch {
      return [];
    }
  }

  return {
    list,
    remember(query: string) {
      const term = query.trim();
      if (!term || term.length > maxQueryLength) return;
      try {
        storage().setItem(key, JSON.stringify(clean([term, ...list()])));
      } catch { /* Storage being unavailable must not prevent search. */ }
    },
    clear(): boolean {
      try {
        storage().removeItem(key);
        return true;
      } catch {
        return false;
      }
    },
  };
}
