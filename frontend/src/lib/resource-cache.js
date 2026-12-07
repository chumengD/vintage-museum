const STORAGE_PREFIX = "museum:cache:v1:";
export const DEFAULT_FRESH_MS = 30 * 1000;
export const DEFAULT_STALE_MS = 10 * 60 * 1000;
const MAX_STORAGE_ENTRIES = 30;

const memoryCache = new Map();
const inflight = new Map();
let cacheEpoch = 0;

export function getCacheEpoch() {
  return cacheEpoch;
}

function getSessionStorage() {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

export function isPersistablePath(path) {
  return typeof path === "string" && /^\/(series|versions|contributors)(\/|\?|$)/.test(path);
}

function pruneStorage(storage) {
  try {
    const entries = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key || !key.startsWith(STORAGE_PREFIX)) continue;
      let updatedAt = 0;
      try {
        updatedAt = JSON.parse(storage.getItem(key) || "{}").updatedAt || 0;
      } catch {
        updatedAt = 0;
      }
      entries.push({ key, updatedAt });
    }
    if (entries.length <= MAX_STORAGE_ENTRIES) return;
    entries.sort((a, b) => a.updatedAt - b.updatedAt);
    for (const item of entries.slice(0, entries.length - MAX_STORAGE_ENTRIES)) {
      storage.removeItem(item.key);
    }
  } catch {
    // Ignore storage cleanup errors in restricted browsing modes.
  }
}

export function readResourceCache(path, { staleMs = DEFAULT_STALE_MS } = {}) {
  if (!path) return null;
  const now = Date.now();
  const memEntry = memoryCache.get(path);
  if (memEntry) {
    if (now - memEntry.updatedAt <= staleMs) {
      return { data: memEntry.data, updatedAt: memEntry.updatedAt, source: "memory" };
    }
    memoryCache.delete(path);
  }

  if (!isPersistablePath(path)) return null;
  const storage = getSessionStorage();
  if (!storage) return null;
  const storageKey = STORAGE_PREFIX + path;
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.updatedAt !== "number" || !("data" in parsed)) {
      storage.removeItem(storageKey);
      return null;
    }
    if (now - parsed.updatedAt > staleMs) {
      storage.removeItem(storageKey);
      return null;
    }
    return { data: parsed.data, updatedAt: parsed.updatedAt, source: "storage" };
  } catch {
    try {
      storage.removeItem(storageKey);
    } catch {
      // Ignore storage access errors.
    }
    return null;
  }
}

export function writeResourceCache(path, data) {
  if (!path) return;
  const entry = { data, updatedAt: Date.now() };
  memoryCache.set(path, entry);
  if (!isPersistablePath(path)) return;
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    storage.setItem(STORAGE_PREFIX + path, JSON.stringify(entry));
    pruneStorage(storage);
  } catch {
    // QuotaExceededError or disabled storage: keep memory cache only.
  }
}

export function subscribeResourceFetch(path, fetcher, { force = false } = {}) {
  const startEpoch = cacheEpoch;
  let entry = !force ? inflight.get(path) : null;
  if (!entry) {
    const controller = new AbortController();
    let rawPromise;
    try {
      rawPromise = Promise.resolve(fetcher(controller.signal));
    } catch (error) {
      return { promise: Promise.reject(error), unsubscribe: () => {} };
    }
    const promise = rawPromise
      .then((data) => {
        if (cacheEpoch === startEpoch) {
          writeResourceCache(path, data);
        }
        return data;
      })
      .finally(() => {
        if (inflight.get(path)?.promise === promise) {
          inflight.delete(path);
        }
      });
    entry = { promise, epoch: startEpoch, controller, subscribers: 0 };
    inflight.set(path, entry);
  }
  entry.subscribers += 1;
  let active = true;
  const unsubscribe = () => {
    if (!active) return;
    active = false;
    entry.subscribers -= 1;
    if (entry.subscribers <= 0) {
      if (inflight.get(path) === entry) {
        inflight.delete(path);
      }
      entry.controller.abort();
    }
  };
  return { promise: entry.promise, unsubscribe };
}

export function fetchResourceWithDedup(path, fetcher, { force = false } = {}) {
  return subscribeResourceFetch(path, fetcher, { force }).promise;
}

export function clearResourceCache() {
  cacheEpoch += 1;
  memoryCache.clear();
  for (const entry of inflight.values()) {
    entry.controller?.abort();
  }
  inflight.clear();
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    const keys = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key && key.startsWith(STORAGE_PREFIX)) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
  } catch {
    // Ignore storage access errors.
  }
}

function invalidationPrefixes(mutationPath) {
  if (!mutationPath || /^\/auth\//.test(mutationPath)) return null;
  if (/^\/series(\/|\?|$)/.test(mutationPath)) {
    return ["/series", "/versions", "/profile", "/drafts", "/contributors", "/favorites"];
  }
  if (/^\/versions(\/|\?|$)/.test(mutationPath)) {
    return ["/versions", "/series", "/profile", "/drafts", "/contributors", "/favorites"];
  }
  if (/^\/drafts(\/|\?|$)/.test(mutationPath)) {
    return ["/drafts", "/profile", "/series"];
  }
  if (/^\/(profile|me)(\/|\?|$)/.test(mutationPath)) {
    return ["/profile", "/contributors", "/versions"];
  }
  if (/^\/favorites(\/|\?|$)/.test(mutationPath)) {
    return ["/favorites", "/series", "/versions", "/profile"];
  }
  if (/^\/comments(\/|\?|$)/.test(mutationPath)) {
    return ["/versions", "/profile", "/contributors"];
  }
  return null;
}

function matchesPrefix(key, prefix) {
  return key === prefix || key.startsWith(`${prefix}/`) || key.startsWith(`${prefix}?`);
}

export function invalidateResourceCache(mutationPath) {
  const prefixes = invalidationPrefixes(mutationPath);
  if (!prefixes) {
    clearResourceCache();
    return;
  }
  cacheEpoch += 1;
  for (const key of [...memoryCache.keys()]) {
    if (prefixes.some((p) => matchesPrefix(key, p))) memoryCache.delete(key);
  }
  for (const key of [...inflight.keys()]) {
    if (prefixes.some((p) => matchesPrefix(key, p))) inflight.delete(key);
  }
  const storage = getSessionStorage();
  if (!storage) return;
  try {
    const keys = [];
    for (let i = 0; i < storage.length; i++) {
      const fullKey = storage.key(i);
      if (!fullKey || !fullKey.startsWith(STORAGE_PREFIX)) continue;
      const key = fullKey.slice(STORAGE_PREFIX.length);
      if (prefixes.some((p) => matchesPrefix(key, p))) keys.push(fullKey);
    }
    for (const fullKey of keys) storage.removeItem(fullKey);
  } catch {
    // Ignore storage access errors.
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("museum:unauthorized", clearResourceCache);
}
