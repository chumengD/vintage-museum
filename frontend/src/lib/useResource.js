import { useEffect, useState, useCallback } from "react";
import { api } from "./api";
import {
  DEFAULT_FRESH_MS,
  DEFAULT_STALE_MS,
  readResourceCache,
  subscribeResourceFetch,
} from "./resource-cache";

export function useResource(path, options = {}) {
  const cacheEnabled = options.cache !== false;
  const freshMs = options.freshMs ?? DEFAULT_FRESH_MS;
  const staleMs = options.staleMs ?? DEFAULT_STALE_MS;

  const [state, setState] = useState(() => {
    const cached = cacheEnabled ? readResourceCache(path, { staleMs }) : null;
    return cached
      ? { path, data: cached.data, loading: false, error: "" }
      : { path: null, data: null, loading: true, error: "" };
  });
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((v) => v + 1), []);

  useEffect(() => {
    const onAuthChanged = () => setRevision((v) => v + 1);
    window.addEventListener("museum:auth-changed", onAuthChanged);
    return () => window.removeEventListener("museum:auth-changed", onAuthChanged);
  }, []);

  const cachedOnRender =
    cacheEnabled && state.path !== path ? readResourceCache(path, { staleMs }) : null;

  useEffect(() => {
    let alive = true;
    const force = !cacheEnabled || revision > 0;
    const cached = cacheEnabled ? readResourceCache(path, { staleMs }) : null;
    const isFreshMemory =
      !force &&
      cached &&
      cached.source === "memory" &&
      Date.now() - cached.updatedAt < freshMs;

    if (isFreshMemory) {
      Promise.resolve().then(() => {
        if (alive) setState({ path, data: cached.data, loading: false, error: "" });
      });
      return () => {
        alive = false;
      };
    }

    let cleanup = () => {};
    let requestPromise;
    if (cacheEnabled) {
      const sub = subscribeResourceFetch(path, (signal) => api(path, { signal }), { force });
      requestPromise = sub.promise;
      cleanup = sub.unsubscribe;
    } else {
      const controller = new AbortController();
      requestPromise = api(path, { signal: controller.signal });
      cleanup = () => controller.abort();
    }

    requestPromise
      .then((data) => {
        if (alive) setState({ path, data, loading: false, error: "" });
      })
      .catch((error) => {
        if (!alive || error.name === "AbortError") return;
        if (cached && !force) return;
        setState({ path, data: null, loading: false, error: error.message });
      });

    return () => {
      alive = false;
      cleanup();
    };
  }, [path, revision, cacheEnabled, freshMs, staleMs]);

  if (state.path === path) {
    return { ...state, reload };
  }
  if (cachedOnRender) {
    return { path, data: cachedOnRender.data, loading: false, error: "", reload };
  }
  return { path, data: null, loading: true, error: "", reload };
}
