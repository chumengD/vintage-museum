import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { server } from "../test/setup";
import I18nProvider from "./I18nProvider";
import { AuthContext } from "./AuthContext";

vi.mock("../lib/features", () => ({
  demoMode: false,
}));

const { default: FavoriteButton } = await import("./FavoriteButton");
const { default: FavoritesPage } = await import("../pages/FavoritesPage");

function renderReal(ui, { user = { id: "u-1", displayName: "林行舟" }, locale = "zh" } = {}) {
  return render(
    <I18nProvider initialLocale={locale}>
      <MemoryRouter>
        <AuthContext.Provider
          value={{
            user,
            setUser: vi.fn(),
            loading: false,
            openLogin: vi.fn(),
            requireAuth: vi.fn(() => Boolean(user)),
            logout: vi.fn(),
          }}
        >
          {ui}
        </AuthContext.Provider>
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe("Real-mode FavoriteButton and FavoritesPage", () => {
  it("renders FavoriteButton in real mode and sends PUT/DELETE /api/series/:id/favorite", async () => {
    const user = userEvent.setup();
    const calls = [];
    server.use(
      http.put("/api/series/s-1/favorite", ({ request }) => {
        expect(request.headers.get("X-App-Request")).toBe("museum-web");
        calls.push("PUT");
        return new HttpResponse(null, { status: 204 });
      }),
      http.delete("/api/series/s-1/favorite", ({ request }) => {
        expect(request.headers.get("X-App-Request")).toBe("museum-web");
        calls.push("DELETE");
        return new HttpResponse(null, { status: 204 });
      }),
    );

    renderReal(<FavoriteButton itemKey="series:s-1" initialSaved={false} />);
    const btn = screen.getByRole("button", { name: "☆ 收藏系列" });
    await user.click(btn);
    expect(await screen.findByRole("button", { name: "★ 已收藏" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "★ 已收藏" }));
    expect(await screen.findByRole("button", { name: "☆ 收藏系列" })).toBeInTheDocument();
    expect(calls).toEqual(["PUT", "DELETE"]);
  });

  it("loads real /api/me/favorites for SERIES and VERSION tabs, handles unknown date, and supports unfavoriting", async () => {
    const user = userEvent.setup();
    let seriesSaved = true;
    let versionSaved = true;

    server.use(
      http.get("/api/me/favorites", ({ request }) => {
        const target = new URL(request.url).searchParams.get("target");
        if (target === "SERIES") {
          return HttpResponse.json({
            items: seriesSaved
              ? [
                  {
                    targetType: "SERIES",
                    favoritedAt: "2026-12-07T08:00:00Z",
                    series: {
                      id: "s-1",
                      name: "千千静听",
                      description: "经典本地播放器",
                      category: "MEDIA",
                      platforms: ["WINDOWS"],
                      iconUrl: null,
                      versionCount: 3,
                      updatedAt: "2026-12-07T08:00:00Z",
                    },
                  },
                ]
              : [],
            totalPages: 1,
          });
        }
        return HttpResponse.json({
          items: versionSaved
            ? [
                {
                  targetType: "VERSION",
                  favoritedAt: "2026-12-07T09:00:00Z",
                  version: {
                    id: "v-1",
                    seriesId: "s-1",
                    versionNumber: "5.0",
                    platform: "WINDOWS",
                    releaseDate: null,
                    description: "",
                    updatedAt: "2026-12-07T09:00:00Z",
                  },
                  series: { id: "s-1", name: "千千静听", iconUrl: null },
                },
              ]
            : [],
          totalPages: 1,
        });
      }),
      http.delete("/api/versions/v-1/favorite", () => {
        versionSaved = false;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    renderReal(<FavoritesPage />);
    expect(await screen.findByRole("link", { name: /千千静听/ })).toBeInTheDocument();
    expect(screen.getByText("已收藏 1 个系列")).toBeInTheDocument();

    // Switch to version favorites tab and verify unknown date fallback renders cleanly.
    await user.click(screen.getByRole("tab", { name: /内容收藏/ }));
    expect(screen.getByRole("link", { name: /千千静听 5\.0/ })).toBeInTheDocument();
    expect(screen.getByText("Windows · 发布日期未知")).toBeInTheDocument();

    // Unfavorite the version -> calls DELETE /api/versions/v-1/favorite and refreshes empty state.
    await user.click(screen.getByRole("button", { name: "★ 已收藏" }));
    await waitFor(() => expect(versionSaved).toBe(false));
    expect(await screen.findByText(/没有匹配的收藏/)).toBeInTheDocument();
  });
});
