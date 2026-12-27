import type { SavedList, SearchHistoryItem, SearchResponse } from "../types.ts";

const KEYS = {
  LATEST_SEARCH: "maplead_latest_search_v1",
  SAVED_LISTS: "maplead_saved_lists_v1",
  HISTORY: "maplead_history_v1",
} as const;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function loadLatestSearch(): SearchResponse | null {
  return readJson<SearchResponse | null>(KEYS.LATEST_SEARCH, null);
}

export function saveLatestSearch(data: SearchResponse | null): void {
  if (!data) {
    try {
      localStorage.removeItem(KEYS.LATEST_SEARCH);
    } catch {
      // ignore
    }
    return;
  }
  writeJson(KEYS.LATEST_SEARCH, data);
}

export function loadSavedLists(): SavedList[] {
  return readJson<SavedList[]>(KEYS.SAVED_LISTS, []);
}

export function saveSavedLists(lists: SavedList[]): void {
  writeJson(KEYS.SAVED_LISTS, lists);
}

export function loadHistory(): SearchHistoryItem[] {
  return readJson<SearchHistoryItem[]>(KEYS.HISTORY, []);
}

export function saveHistory(items: SearchHistoryItem[]): void {
  writeJson(KEYS.HISTORY, items.slice(0, 30));
}
