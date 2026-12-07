import { describe, it, expect, vi } from "vitest";
import {
  clearResourceCache,
  fetchResourceWithDedup,
  invalidateResourceCache,
  isPersistablePath,
  readResourceCache,
  writeResourceCache,
} from "./resource-cache";

describe("resource-cache", () => {
  it("persists public catalog paths to sessionStorage but keeps private paths in memory only", () => {
    expect(isPersistablePath("/series?limit=6")).toBe(true);
    expect(isPersistablePath("/series?includeVersions=false")).toBe(true);
    expect(isPersistablePath("/versions/v-1")).toBe(true);
    expect(isPersistablePath("/contributors/u-1")).toBe(true);
    expect(isPersistablePath("/profile")).toBe(false);
    expect(isPersistablePath("/drafts?target=ALL&page=0&size=20")).toBe(false);
    expect(isPersistablePath("/favorites")).toBe(false);

    writeResourceCache("/series?limit=6", [{ id: "s1" }]);
    writeResourceCache("/profile", { id: "u1", email: "private@example.com" });

    expect(readResourceCache("/series?limit=6")).toMatchObject({
      data: [{ id: "s1" }],
      source: "memory",
    });
    expect(window.sessionStorage.getItem("museum:cache:v1:/series?limit=6")).toContain("s1");
    expect(window.sessionStorage.getItem("museum:cache:v1:/profile")).toBeNull();
  });

  it("reads from sessionStorage after memory is cleared and drops expired entries", () => {
    window.sessionStorage.setItem(
      "museum:cache:v1:/series?limit=6",
      JSON.stringify({ data: [{ id: "from-storage" }], updatedAt: Date.now() - 5000 }),
    );
    expect(readResourceCache("/series?limit=6")).toMatchObject({
      data: [{ id: "from-storage" }],
      source: "storage",
    });

    window.sessionStorage.setItem(
      "museum:cache:v1:/series?limit=6",
      JSON.stringify({ data: [{ id: "expired" }], updatedAt: Date.now() - 20 * 60 * 1000 }),
    );
    expect(readResourceCache("/series?limit=6")).toBeNull();
    expect(window.sessionStorage.getItem("museum:cache:v1:/series?limit=6")).toBeNull();
  });

  it("deduplicates concurrent fetches and prevents stale in-flight responses from poisoning cache", async () => {
    let resolveFetch;
    const fetcher = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );

    const p1 = fetchResourceWithDedup("/series?limit=6", fetcher);
    const p2 = fetchResourceWithDedup("/series?limit=6", fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(p1).toBe(p2);

    // Mutating /series mid-flight invalidates the epoch before the old GET resolves.
    invalidateResourceCache("/series");
    resolveFetch([{ id: "stale-series" }]);
    await expect(p1).resolves.toEqual([{ id: "stale-series" }]);
    expect(readResourceCache("/series?limit=6")).toBeNull();
  });

  it("selectively invalidates affected prefixes and clears everything on auth changes", () => {
    writeResourceCache("/series?limit=6", [{ id: "s1" }]);
    writeResourceCache("/series?includeVersions=false", [{ id: "s1" }]);
    writeResourceCache("/versions/v1", { id: "v1" });
    writeResourceCache("/contributors/u1", { id: "u1" });
    writeResourceCache("/profile", { id: "u1" });

    // Mutating a draft invalidates drafts/profile/series while preserving unrelated version details.
    invalidateResourceCache("/drafts/d1");
    expect(readResourceCache("/series?limit=6")).toBeNull();
    expect(readResourceCache("/profile")).toBeNull();
    expect(readResourceCache("/versions/v1")).toMatchObject({ data: { id: "v1" } });

    // Mutating a series invalidates series, version details (for updated series title), and contributors.
    writeResourceCache("/series?limit=6", [{ id: "s1" }]);
    invalidateResourceCache("/series/s1");
    expect(readResourceCache("/series?limit=6")).toBeNull();
    expect(readResourceCache("/versions/v1")).toBeNull();
    expect(readResourceCache("/contributors/u1")).toBeNull();

    writeResourceCache("/series?limit=6", [{ id: "s2" }]);
    writeResourceCache("/versions/v1", { id: "v1" });
    invalidateResourceCache("/auth/logout");
    expect(readResourceCache("/series?limit=6")).toBeNull();
    expect(readResourceCache("/versions/v1")).toBeNull();

    writeResourceCache("/series?limit=6", [{ id: "s3" }]);
    window.dispatchEvent(new Event("museum:unauthorized"));
    expect(readResourceCache("/series?limit=6")).toBeNull();

    clearResourceCache();
  });
});
