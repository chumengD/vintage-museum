import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { server } from "../test/setup";
import I18nProvider from "../components/I18nProvider";
import AuthProvider from "../components/AuthProvider";
import DraftsPage from "./DraftsPage";
import CreateSeriesPage from "./CreateSeriesPage";
import PublishVersionPage from "./PublishVersionPage";

function renderRoute(initialEntry, { locale = "zh" } = {}) {
  return render(
    <I18nProvider initialLocale={locale}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AuthProvider>
          <Routes>
            <Route path="/drafts" element={<DraftsPage />} />
            <Route path="/series/new" element={<CreateSeriesPage />} />
            <Route path="/publish" element={<PublishVersionPage />} />
            <Route path="/versions/:id/edit" element={<PublishVersionPage />} />
            <Route path="/series/:id" element={<div>Series Detail Target</div>} />
            <Route path="/versions/:id" element={<div>Version Detail Target</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe("Drafts workbench and resume/publish workflows", () => {
  it("lists drafts with missing-field badges, filters by target tab, paginates, and deletes with confirmation", async () => {
    const user = userEvent.setup();
    let deletedPath = null;
    let draftStore = [
      {
        id: "ver-1",
        type: "version",
        title: "Winamp 2.91",
        seriesId: "winamp",
        seriesName: "Winamp",
        category: "影音播放",
        updatedAt: "2026-12-04",
        missingFields: ["versionNumber", "screenshots"],
      },
      {
        id: "ser-1",
        type: "series",
        title: "ACDSee",
        seriesId: null,
        seriesName: "",
        category: "其他",
        updatedAt: "2026-12-03",
        missingFields: ["description", "platforms"],
      },
    ];

    server.use(
      http.get("/api/auth/me", () =>
        HttpResponse.json({ user: { id: "u1", displayName: "林行舟", handle: "lin" } }),
      ),
      http.get("/api/drafts", ({ request }) => {
        const params = new URL(request.url).searchParams;
        const target = params.get("target") || "ALL";
        const page = Number(params.get("page") || "0");
        if (target === "ALL" && page === 1) {
          return HttpResponse.json({
            items: [
              {
                id: "ver-page2",
                type: "version",
                title: "QQ 2008",
                seriesId: "qq",
                seriesName: "QQ",
                category: "即时通讯",
                updatedAt: "2026-12-01",
                missingFields: [],
              },
            ],
            page: 1,
            size: 20,
            totalElements: 3,
            totalPages: 2,
          });
        }
        const filtered = draftStore.filter((d) =>
          target === "VERSION" ? d.type === "version" : target === "SERIES" ? d.type === "series" : true,
        );
        return HttpResponse.json({
          items: filtered,
          page: 0,
          size: 20,
          totalElements: target === "ALL" ? filtered.length + 1 : filtered.length,
          totalPages: target === "ALL" ? 2 : 1,
        });
      }),
      http.delete("/api/drafts/:type/:id", ({ params }) => {
        deletedPath = `/drafts/${params.type}/${params.id}`;
        draftStore = draftStore.filter((d) => d.id !== params.id);
        return new HttpResponse(null, { status: 204 });
      }),
    );

    renderRoute("/drafts");

    expect(await screen.findByRole("heading", { name: "我的草稿" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Winamp 2.91" })).toBeInTheDocument();
    expect(screen.getByText("待补充：版本号、界面截图")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "ACDSee" })).toBeInTheDocument();
    expect(screen.getByText("待补充：系列简介、适用平台")).toBeInTheDocument();

    // Load page 2 of drafts.
    await user.click(screen.getByRole("button", { name: "加载更多草稿 ↓" }));
    expect(await screen.findByRole("heading", { name: "QQ 2008" })).toBeInTheDocument();

    // Switch to Series Drafts tab and verify filtering.
    await user.click(screen.getByRole("tab", { name: "系列草稿" }));
    expect(await screen.findByRole("heading", { name: "ACDSee" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Winamp 2.91" })).not.toBeInTheDocument();

    // Verify resume link points to /series/new?draft=ser-1.
    const seriesArticle = screen.getByRole("article");
    expect(within(seriesArticle).getByRole("link", { name: "继续编辑 →" })).toHaveAttribute(
      "href",
      "/series/new?draft=ser-1",
    );

    // Cancel deletion keeps draft, confirm deletion removes draft via typed endpoint.
    await user.click(within(seriesArticle).getByRole("button", { name: "删除草稿" }));
    const cancelDialog = await screen.findByRole("alertdialog");
    await user.click(within(cancelDialog).getByRole("button", { name: "保留草稿" }));
    expect(screen.getByRole("heading", { name: "ACDSee" })).toBeInTheDocument();

    await user.click(within(seriesArticle).getByRole("button", { name: "删除草稿" }));
    const confirmDialog = await screen.findByRole("alertdialog");
    await user.click(within(confirmDialog).getByRole("button", { name: "确认删除" }));
    expect(deletedPath).toBe("/drafts/series/ser-1");
    expect(await screen.findByText(/暂无草稿/)).toBeInTheDocument();
  });

  it("resumes a series draft on /series/new?draft=:id and supports saving updates", async () => {
    const user = userEvent.setup();
    let savedBody = null;
    server.use(
      http.get("/api/auth/me", () =>
        HttpResponse.json({ user: { id: "u1", displayName: "林行舟", handle: "lin" } }),
      ),
      http.get("/api/drafts/series/ser-draft-1", () =>
        HttpResponse.json({
          id: "ser-draft-1",
          type: "series",
          status: "DRAFT",
          data: {
            name: "旧时浏览器草稿",
            description: "初版草稿说明",
            category: "网络浏览",
            platforms: ["Windows"],
            tags: "",
            sources: [""],
            images: [],
          },
        }),
      ),
      http.post("/api/drafts", async ({ request }) => {
        savedBody = await request.json();
        return HttpResponse.json({ ...savedBody, id: "ser-draft-1" }, { status: 201 });
      }),
    );

    renderRoute("/series/new?draft=ser-draft-1");

    const nameInput = await screen.findByRole("textbox", { name: "系列名称 *" });
    expect(nameInput).toHaveValue("旧时浏览器草稿");
    await user.clear(nameInput);
    await user.type(nameInput, "旧时浏览器修订草稿");
    await user.click(screen.getByRole("button", { name: "保存草稿" }));

    expect(await screen.findByRole("status")).toHaveTextContent("草稿已保存");
    expect(screen.getByRole("link", { name: "查看我的草稿 →" })).toHaveAttribute("href", "/drafts");
    expect(savedBody).toMatchObject({
      id: "ser-draft-1",
      type: "series",
      data: expect.objectContaining({ name: "旧时浏览器修订草稿" }),
    });
  });

  it("resumes a version draft with existing screenshots and renders DraftsPage in English", async () => {
    server.use(
      http.get("/api/auth/me", () =>
        HttpResponse.json({ user: { id: "u1", displayName: "Lin", handle: "lin" } }),
      ),
      http.get("/api/series", () =>
        HttpResponse.json([
          {
            id: "s1",
            name: "Winamp",
            category: "影音播放",
            platforms: ["Windows"],
            count: 1,
            icon: "Wi",
          },
        ]),
      ),
      http.get("/api/drafts/version/ver-draft-1", () =>
        HttpResponse.json({
          id: "ver-draft-1",
          type: "version",
          status: "DRAFT",
          data: {
            seriesId: "s1",
            number: "2.95",
            date: "2003-06-01",
            platform: "Windows",
            body: "Draft body",
            existingScreenshots: [{ id: "shot-1", url: "data:image/png;base64,aGVsbG8=", name: "Main window" }],
            screenshots: [],
          },
        }),
      ),
    );

    const { unmount } = renderRoute("/publish?draft=ver-draft-1", { locale: "en" });
    expect(await screen.findByRole("textbox", { name: "Version Number *" })).toHaveValue("2.95");
    expect(screen.getByText("Uploaded draft screenshots (1)")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Main window" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save Draft" })).toBeInTheDocument();
    unmount();

    server.use(
      http.get("/api/drafts", () =>
        HttpResponse.json({
          items: [
            {
              id: "ver-draft-1",
              type: "version",
              title: "Winamp 2.95",
              seriesName: "Winamp",
              category: "影音播放",
              updatedAt: "2026-12-05",
              missingFields: ["screenshots"],
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
        }),
      ),
    );

    renderRoute("/drafts", { locale: "en" });
    expect(await screen.findByRole("heading", { name: "My Drafts" })).toBeInTheDocument();
    expect(await screen.findByText("Missing: Screenshots")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Version Drafts" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Series Drafts" })).toBeInTheDocument();
  });
});
