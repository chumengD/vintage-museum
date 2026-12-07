import { describe, it, expect, vi } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { server } from "../test/setup";
import I18nProvider from "./I18nProvider";
import { AuthContext } from "./AuthContext";
import SeriesContent from "./SeriesContent";
import VersionContent from "./VersionContent";
import CreateSeriesPage from "../pages/CreateSeriesPage";

function renderApp(ui, { route = "/", user = null, locale = "zh" } = {}) {
  return render(
    <I18nProvider initialLocale={locale}>
      <MemoryRouter initialEntries={[route]}>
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

describe("Series edit, detail-page delete, and series contributors/revisions", () => {
  it("loads /series/:id/edit, surfaces 409 conflict hint, submits PATCH with revision note, and navigates back", async () => {
    const user = userEvent.setup();
    const patchBodies = [];

    server.use(
      http.get("/api/series/ser-edit", () =>
        HttpResponse.json({
          id: "ser-edit",
          name: "千千静听",
          description: "旧介绍",
          category: "影音播放",
          platforms: ["Windows"],
          iconImage: null,
          expectedUpdatedAt: "2026-12-07T08:00:00Z",
          updatedAt: "2026-12-07",
          versions: [],
        }),
      ),
      http.patch("/api/series/ser-edit", async ({ request }) => {
        const body = await request.json();
        patchBodies.push(body);
        if (body.name === "Winamp") {
          return HttpResponse.json(
            {
              code: "SERIES_ALREADY_EXISTS",
              message: "该系列已存在，请搜索后添加版本。",
              details: { existingSeriesId: "winamp", existingSeriesName: "Winamp" },
            },
            { status: 409 },
          );
        }
        return HttpResponse.json({ id: "ser-edit", ...body });
      }),
    );

    renderApp(
      <Routes>
        <Route path="/series/:id/edit" element={<CreateSeriesPage />} />
        <Route path="/series/:id" element={<div>Series Detail Landed</div>} />
      </Routes>,
      { route: "/series/ser-edit/edit", user: { id: "u-1", displayName: "林行舟" } },
    );

    expect(await screen.findByRole("heading", { name: "编辑软件系列" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "保存草稿" })).not.toBeInTheDocument();

    const nameInput = screen.getByLabelText("系列名称 *");
    expect(nameInput).toHaveValue("千千静听");

    // Trigger 409 duplicate-series conflict banner.
    await user.clear(nameInput);
    await user.type(nameInput, "Winamp");
    await user.click(screen.getByRole("button", { name: "保存修改 →" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("该系列已存在");
    expect(screen.getByRole("link", { name: "前往该系列补充版本 →" })).toHaveAttribute(
      "href",
      "/series/winamp",
    );

    // Fix name, add revision note, and save successfully.
    await user.clear(nameInput);
    await user.type(nameInput, "千千静听（TTPlayer）");
    await user.type(screen.getByLabelText("修订说明（可选）"), "补充英文别名");
    await user.click(screen.getByRole("button", { name: "保存修改 →" }));

    expect(await screen.findByText("Series Detail Landed")).toBeInTheDocument();
    expect(patchBodies[1]).toMatchObject({
      name: "千千静听（TTPlayer）",
      note: "补充英文别名",
      expectedUpdatedAt: "2026-12-07T08:00:00Z",
    });
  });

  it("displays series contributors & revision history and restricts series deletion to the creator", async () => {
    const user = userEvent.setup();
    let deleteAttempts = 0;

    const sampleSeries = {
      id: "ser-1",
      name: "复古浏览器",
      icon: "复古",
      category: "网络浏览",
      description: "测试系列说明",
      count: 1,
      years: "2005–2010",
      platforms: ["Windows"],
      updatedAt: "2026-12-07",
      createdBy: "u-owner",
      versions: [{ id: "v-1", number: "1.0", platform: "Windows", date: "2005-01-01" }],
      contributors: [
        {
          id: "u-owner",
          displayName: "林行舟",
          avatarUrl: null,
          editCount: 2,
          lastEditedAt: "2026-12-07",
        },
      ],
      totalContributors: 1,
      favoritedByMe: false,
    };

    server.use(
      http.get("/api/series/ser-1/contributors", () =>
        HttpResponse.json({ items: sampleSeries.contributors, totalContributors: 1 }),
      ),
      http.get("/api/series/ser-1/revisions", () =>
        HttpResponse.json([
          {
            id: "srev-2",
            revisionNo: 2,
            editorId: "u-owner",
            author: "林行舟",
            date: "2026-12-07",
            note: "补充平台",
            changes: [{ field: "platforms", oldValue: "Windows", newValue: "Windows、Linux" }],
          },
        ]),
      ),
      http.delete("/api/series/ser-1", () => {
        deleteAttempts += 1;
        if (deleteAttempts === 1) {
          return HttpResponse.json(
            { code: "SERIES_NOT_EMPTY", message: "请先删除该系列下的所有版本" },
            { status: 409 },
          );
        }
        return new HttpResponse(null, { status: 204 });
      }),
    );

    // Non-creator does NOT see the Delete Series button.
    const nonOwner = renderApp(
      <Routes>
        <Route path="/series/:id" element={<SeriesContent series={sampleSeries} />} />
      </Routes>,
      { route: "/series/ser-1", user: { id: "u-other", displayName: "访客" } },
    );
    expect(screen.getByRole("link", { name: "编辑系列资料" })).toHaveAttribute(
      "href",
      "/series/ser-1/edit",
    );
    expect(screen.queryByRole("button", { name: "删除系列" })).not.toBeInTheDocument();
    nonOwner.unmount();

    // Creator sees contributors, opens revision modal, handles 409 error, and succeeds when empty.
    renderApp(
      <Routes>
        <Route path="/series/:id" element={<SeriesContent series={sampleSeries} />} />
        <Route path="/series" element={<div>Series Catalog Target</div>} />
      </Routes>,
      { route: "/series/ser-1", user: { id: "u-owner", displayName: "林行舟" } },
    );

    expect(screen.getByRole("heading", { name: "共同贡献者 · 1 人" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /查看修改历史/ }));
    const revDialog = await screen.findByRole("dialog", { name: "修改历史" });
    await user.click(within(revDialog).getByText(/第 2 次修订 .* 林行舟 · 补充平台/));
    expect(within(revDialog).getByText("适用平台")).toBeInTheDocument();
    expect(within(revDialog).getByText("Windows → Windows、Linux")).toBeInTheDocument();
    await user.keyboard("{Escape}");

    // First delete attempt returns 409 SERIES_NOT_EMPTY.
    await user.click(screen.getByRole("button", { name: "删除系列" }));
    const alertDialog1 = await screen.findByRole("alertdialog");
    await user.click(within(alertDialog1).getByRole("button", { name: "确认删除" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("请先删除该系列下的所有版本");

    // Second delete attempt returns 204 and navigates to /series.
    await user.click(screen.getByRole("button", { name: "删除系列" }));
    const alertDialog2 = await screen.findByRole("alertdialog");
    await user.click(within(alertDialog2).getByRole("button", { name: "确认删除" }));
    expect(await screen.findByText("Series Catalog Target")).toBeInTheDocument();
  });

  it("shows delete button on VersionContent only to the creator and navigates back to series after deletion", async () => {
    const user = userEvent.setup();
    let deleted = false;

    const sampleVersion = {
      id: "ver-1",
      seriesId: "ser-1",
      number: "2.0",
      platform: "Windows",
      date: "2008-05-01",
      updatedAt: "2026-12-07",
      createdBy: "u-owner",
      body: "## 版本记录",
      series: { id: "ser-1", name: "复古浏览器", icon: "复古" },
      siblings: [{ id: "ver-1", number: "2.0", platform: "Windows", date: "2008-05-01" }],
      screenshots: [],
      contributors: [],
      totalContributors: 0,
      favoritedByMe: false,
    };

    server.use(
      http.get("/api/versions/ver-1/comments", () =>
        HttpResponse.json({
          items: [],
          page: 0,
          size: 20,
          totalElements: 0,
          totalPages: 0,
          totalComments: 0,
        }),
      ),
      http.delete("/api/versions/ver-1", () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const nonOwner = renderApp(
      <Routes>
        <Route path="/versions/:id" element={<VersionContent version={sampleVersion} />} />
      </Routes>,
      { route: "/versions/ver-1", user: { id: "u-other", displayName: "访客" } },
    );
    expect(screen.queryByRole("button", { name: "删除版本" })).not.toBeInTheDocument();
    nonOwner.unmount();

    renderApp(
      <Routes>
        <Route path="/versions/:id" element={<VersionContent version={sampleVersion} />} />
        <Route path="/series/:id" element={<div>Back To Series Target</div>} />
      </Routes>,
      { route: "/versions/ver-1", user: { id: "u-owner", displayName: "林行舟" } },
    );

    await user.click(screen.getByRole("button", { name: "删除版本" }));
    const confirm = await screen.findByRole("alertdialog");
    await user.click(within(confirm).getByRole("button", { name: "确认删除" }));
    await waitFor(() => expect(deleted).toBe(true));
    expect(await screen.findByText("Back To Series Target")).toBeInTheDocument();
  });
});
