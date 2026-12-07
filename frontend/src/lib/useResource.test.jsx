import { describe, it, expect } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "../test/setup";
import { useResource } from "./useResource";
import { api } from "./api";

function Probe({ path, options }) {
  const resource = useResource(path, options);
  if (resource.loading) return <div role="status">loading</div>;
  if (resource.error) return <div role="alert">{resource.error}</div>;
  return (
    <div>
      <span data-testid="items">{resource.data.map((s) => s.name).join(",")}</span>
      <button type="button" onClick={resource.reload}>
        reload
      </button>
    </div>
  );
}

describe("useResource caching and SWR behavior", () => {
  it("serves fresh L1 memory cache on remount without extra network requests and refreshes after mutations", async () => {
    let calls = 0;
    server.use(
      http.get("/api/series", () => {
        calls += 1;
        return HttpResponse.json([
          { id: `s-${calls}`, name: `Series v${calls}`, updatedAt: "2026-12-07" },
        ]);
      }),
      http.post("/api/series", () => HttpResponse.json({ id: "s-new" }, { status: 201 })),
    );

    const first = render(<Probe path="/series?limit=6" />);
    expect(screen.getByRole("status")).toHaveTextContent("loading");
    expect(await screen.findByTestId("items")).toHaveTextContent("Series v1");
    expect(calls).toBe(1);
    first.unmount();

    // Remounting within freshMs renders immediately with 0 loading flash and 0 network calls.
    const second = render(<Probe path="/series?limit=6" />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByTestId("items")).toHaveTextContent("Series v1");
    expect(calls).toBe(1);
    second.unmount();

    // After a mutating POST /series, cache is invalidated and next mount fetches fresh data.
    await api("/series", { method: "POST", body: { name: "New" } });
    render(<Probe path="/series?limit=6" />);
    expect(await screen.findByTestId("items")).toHaveTextContent("Series v2");
    expect(calls).toBe(2);
  });

  it("renders immediately from sessionStorage after reload and silently revalidates in background", async () => {
    window.sessionStorage.setItem(
      "museum:cache:v1:/series?limit=6",
      JSON.stringify({
        data: [{ id: "cached", name: "Cached Home", updatedAt: "2026-12-01" }],
        updatedAt: Date.now() - 2000,
      }),
    );

    let resolveFresh;
    server.use(
      http.get(
        "/api/series",
        () =>
          new Promise((resolve) => {
            resolveFresh = () =>
              resolve(
                HttpResponse.json([{ id: "fresh", name: "Fresh Home", updatedAt: "2026-12-07" }]),
              );
          }),
      ),
    );

    render(<Probe path="/series?limit=6" />);
    // Instant first paint from sessionStorage — no loading indicator!
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByTestId("items")).toHaveTextContent("Cached Home");

    await waitFor(() => expect(resolveFresh).toBeDefined());
    resolveFresh();
    expect(await screen.findByTestId("items")).toHaveTextContent("Fresh Home");
  });

  it("bypasses cache when cache: false is passed", async () => {
    let calls = 0;
    server.use(
      http.get("/api/series", () => {
        calls += 1;
        return HttpResponse.json([{ id: "s1", name: `Uncached ${calls}` }]);
      }),
    );

    const first = render(<Probe path="/series?limit=6" options={{ cache: false }} />);
    expect(await screen.findByTestId("items")).toHaveTextContent("Uncached 1");
    first.unmount();

    render(<Probe path="/series?limit=6" options={{ cache: false }} />);
    expect(await screen.findByTestId("items")).toHaveTextContent("Uncached 2");
    expect(calls).toBe(2);
  });
});
