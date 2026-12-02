import type { WatchlistItem } from './types';

const STORAGE_KEY = 'clearsol.watchlist.v2';

export function loadWatchlist(): WatchlistItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is WatchlistItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as WatchlistItem).address === 'string' &&
        ((item as WatchlistItem).kind === 'token' || (item as WatchlistItem).kind === 'wallet'),
    );
  } catch {
    return [];
  }
}

export function saveWatchlist(items: WatchlistItem[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 12)));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function toggleWatchlistItem(
  current: WatchlistItem[],
  item: Omit<WatchlistItem, 'savedAt'>,
): WatchlistItem[] {
  const exists = current.some((x) => x.address === item.address);
  const next = exists
    ? current.filter((x) => x.address !== item.address)
    : [{ ...item, savedAt: Date.now() }, ...current].slice(0, 12);
  saveWatchlist(next);
  return next;
}
