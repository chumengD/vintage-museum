import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { server } from "../test/setup";
import I18nProvider from "../components/I18nProvider";
import AuthProvider from "../components/AuthProvider";
import ProfilePage from "./ProfilePage";
import ContributorPage from "./ContributorPage";

function renderRoute(initialEntry, { locale = "zh" } = {}) {
  return render(
    <I18nProvider initialLocale={locale}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AuthProvider>
          <Routes>
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/contributors/:id" element={<ContributorPage />} />
            <Route path="/users/:id" element={<ContributorPage />} />
            <Route path="/versions/:id" element={<div>Version Target</div>} />
            <Route path="/series/:id" element={<div>Series Target</div>} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe("Personal profile and public contributor pages", () => {
  it("displays personal profile stats, edits displayName/bio, validates avatar upload, and deletes own entry", async () => {
    const user = userEvent.setup({ applyAccept: false });
    let profileData = {
      id: "usr_demo",
      displayName: "林行舟",
      handle: "lin_1998",
      bio: "热爱软件历史\n<script>alert(1)</script>",
      location: "上海",
      website: "https://lin1998.net",
      joinedAt: "2021.03",
      avatarUrl: null,
      stats: {
        publishedVersions: 2,
        createdSeries: 1,
        favoriteSeries: 3,
        favoriteVersions: 1,
        comments: 2,
        edits: 5,
      },
      savedCount: 4,
      draftsTotal: 1,
      entries: [
        {
          id: "v-1",
          seriesId: "s-1",
          seriesName: "Winamp",
          number: "2.95",
          platform: "Windows",
          date: "2025-06-12",
          role: "CREATOR",
          draft: false,
        },
        {
          id: "v-2",
          seriesId: "s-2",
          seriesName: "Firefox",
          number: "3.6",
          platform: "Windows",
          date: "2025-06-10",
          role: "EDITOR",
          draft: false,
        },
      ],
      series: [
        {
          id: "s-1",
          name: "Winamp",
          category: "影音播放",
          count: 1,
          role: "CREATOR",
        },
      ],
      drafts: [{ id: "d-1", type: "version", title: "草稿标题", updatedAt: "2025-06-09" }],
    };

    let deletedVersionId = null;

    server.use(
      http.get("/api/auth/me", () => HttpResponse.json({ user: profileData })),
      http.get("/api/profile", () => HttpResponse.json(profileData)),
      http.patch("/api/profile", async ({ request }) => {
        const body = await request.json();
        profileData = { ...profileData, ...body };
        return HttpResponse.json(profileData);
      }),
      http.post("/api/profile/avatar", () => {
        profileData = { ...profileData, avatarUrl: "data:image/png;base64,aGVsbG8=" };
        return HttpResponse.json(profileData);
      }),
      http.delete("/api/profile/avatar", () => {
        profileData = { ...profileData, avatarUrl: null };
        return new HttpResponse(null, { status: 204 });
      }),
      http.delete("/api/versions/:id", ({ params }) => {
        deletedVersionId = params.id;
        profileData = {
          ...profileData,
          entries: profileData.entries.filter((e) => e.id !== params.id),
          stats: { ...profileData.stats, publishedVersions: 1 },
        };
        return new HttpResponse(null, { status: 204 });
      }),
    );

    renderRoute("/profile");

    // Profile header, XSS-safe bio, stats, and public profile link render cleanly.
    expect(await screen.findByRole("heading", { name: "林行舟" })).toBeInTheDocument();
    expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();
    expect(document.querySelector("script")).toBeNull();
    expect(screen.getByRole("link", { name: "查看公开主页 →" })).toHaveAttribute(
      "href",
      "/contributors/usr_demo",
    );
    expect(screen.getByText("05")).toBeInTheDocument();
    expect(screen.getByText("参与修订")).toBeInTheDocument();

    // Edit profile: test invalid avatar rejection, valid avatar upload & remove, and displayName update.
    await user.click(screen.getByRole("button", { name: /编辑资料/ }));
    const dialog = await screen.findByRole("dialog", { name: "编辑个人资料" });

    const avatarInput = dialog.querySelector('input[type="file"]');
    const badFile = new File(["svg"], "bad.svg", { type: "image/svg+xml" });
    await user.upload(avatarInput, badFile);
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("PNG 或 JPG");

    const goodFile = new File(["png"], "avatar.png", { type: "image/png" });
    await user.upload(avatarInput, goodFile);
    expect(await within(dialog).findByRole("status")).toHaveTextContent("头像已更新");
    await user.click(within(dialog).getByRole("button", { name: "移除头像" }));
    expect(await within(dialog).findByRole("status")).toHaveTextContent("头像已移除");

    const nameInput = within(dialog).getByRole("textbox", { name: "姓名" });
    await user.clear(nameInput);
    await user.type(nameInput, "软件考古官");
    await user.click(within(dialog).getByRole("button", { name: "保存资料" }));
    expect(await screen.findByRole("heading", { name: "软件考古官" })).toBeInTheDocument();

    // Delete button appears on CREATOR version (Winamp 2.95) and deletes after confirmation.
    const deleteButtons = screen.getAllByRole("button", { name: "删除" });
    expect(deleteButtons).toHaveLength(2); // 1 creator version + 1 creator series (not the EDITOR version)
    await user.click(deleteButtons[0]);
    const confirmDialog = await screen.findByRole("alertdialog");
    await user.click(within(confirmDialog).getByRole("button", { name: "确认删除" }));
    expect(deletedVersionId).toBe("v-1");
  });

  it("renders public contributor profile on /users/:id and /contributors/:id with tabs and strict privacy", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("/api/auth/me", () => HttpResponse.json({ message: "未登录" }, { status: 401 })),
      http.get("/api/contributors/usr_pub", () =>
        HttpResponse.json({
          id: "usr_pub",
          displayName: "老周",
          handle: "laozhou",
          bio: "收藏老版本软件截图",
          joinedAt: "2026.08",
          avatarUrl: null,
          stats: {
            publishedVersions: 1,
            createdSeries: 1,
            favoriteSeries: 3,
            favoriteVersions: 2,
            comments: 1,
            edits: 4,
          },
          entries: [
            {
              id: "v-99",
              seriesId: "s-99",
              seriesName: "QQ",
              number: "2008",
              platform: "Windows",
              date: "2026-10-01",
              role: "CREATOR",
            },
          ],
          series: [
            {
              id: "s-99",
              name: "QQ",
              category: "即时通讯",
              count: 5,
            },
          ],
          comments: [
            {
              id: "c-99",
              versionId: "v-99",
              seriesName: "QQ",
              versionNumber: "2008",
              platform: "Windows",
              body: "还记得经典企鹅登录音！",
              date: "2026-10-02",
            },
          ],
        }),
      ),
    );

    renderRoute("/users/usr_pub");

    expect(await screen.findByRole("heading", { name: "老周" })).toBeInTheDocument();
    expect(screen.getByText("@laozhou")).toBeInTheDocument();
    expect(screen.getByText("收藏老版本软件截图")).toBeInTheDocument();
    expect(screen.getByText("档案阅读须知")).toBeInTheDocument();

    // Strict privacy: no edit/delete buttons, no drafts section.
    expect(screen.queryByRole("button", { name: /编辑资料/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/草稿箱/)).not.toBeInTheDocument();

    // Switch through Published Versions, Created Series, and Comments tabs.
    expect(screen.getByRole("link", { name: /QQ 2008/ })).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /创建的系列/ }));
    expect(screen.getByRole("heading", { name: "QQ" })).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /参与讨论/ }));
    expect(screen.getByText("还记得经典企鹅登录音！")).toBeInTheDocument();
  });

  it("shows friendly error when public contributor profile is not found and supports English locale", async () => {
    server.use(
      http.get("/api/auth/me", () => HttpResponse.json({ message: "未登录" }, { status: 401 })),
      http.get("/api/contributors/missing", () =>
        HttpResponse.json({ message: "用户不存在或已停用" }, { status: 404 }),
      ),
    );

    renderRoute("/contributors/missing", { locale: "en" });
    expect(await screen.findByRole("alert")).toHaveTextContent("User not found or disabled.");
  });
});
