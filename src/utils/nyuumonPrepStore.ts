export interface PrepStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const STORAGE_PREFIX = 'matsui_nyuumon_prep_v1:';

function getDefaultStorage(): PrepStorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore storage restriction
  }
  return null;
}

function getStorageKey(email: string): string {
  return `${STORAGE_PREFIX}${email.trim().toLowerCase() || 'guest'}`;
}

export function getPreparedKanaIds(
  email: string,
  storage: PrepStorageLike | null = getDefaultStorage()
): string[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(getStorageKey(email));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

export function setPreparedKanaIds(
  email: string,
  ids: string[],
  storage: PrepStorageLike | null = getDefaultStorage()
): string[] {
  const unique = Array.from(new Set(ids));
  if (storage) {
    try {
      storage.setItem(getStorageKey(email), JSON.stringify(unique));
    } catch {
      // ignore storage quota
    }
  }
  return unique;
}

export function togglePreparedKanaId(
  email: string,
  kanaId: string,
  forceValue?: boolean,
  storage: PrepStorageLike | null = getDefaultStorage()
): string[] {
  const current = new Set(getPreparedKanaIds(email, storage));
  const nextState = typeof forceValue === 'boolean' ? forceValue : !current.has(kanaId);
  if (nextState) {
    current.add(kanaId);
  } else {
    current.delete(kanaId);
  }
  return setPreparedKanaIds(email, Array.from(current), storage);
}
