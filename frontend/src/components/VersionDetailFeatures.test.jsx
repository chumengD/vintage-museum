import { describe, it, expect } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { http, HttpResponse } from "msw";
import { server } from "../test/setup";
import I18nProvider from "./I18nProvider";
import AuthProvider from "./AuthProvider";
import VersionContent from "./VersionContent";
import Comments from "./Comments";
import UserAvatar from "./UserAvatar";

const sampleVersion = {
  id: "v-ff36",
  seriesId: "firefox",
  number: "3.6",
  platform: "Windows",
  date: "2010-01-21",
  updatedAt: "2026-11-18",
  body: "## 版本变化\n\n引入 Personas 轻量主题。",
  series: { id: "firefox", name: "Mozilla Firefox", icon: "Ff" },
  siblings: [{ id: "v-ff36", number: "3.6", platform: "Windows", date: "2010-01-21" }],
  screenshots: [],
  contributors: [
    {
      id: "usr_demo",
      displayName: "林行舟",
      avatarUrl: null,
      editCount: 4,
      lastEditedAt: "2026-11-18",
    },
    {
      id: "usr_other",
      displayName: "陈默",
      avatarUrl: null,
      editCount: 2,
      lastEditedAt: "2026-11-15",
    },
  ],
  totalContributors: 2,
};

function renderWithProviders(ui, { locale = "zh" } = {}) {
  return render(
    <I18nProvider initialLocale={locale}>
      <MemoryRouter>
        <AuthProvider>{ui}</AuthProvider>
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe("VersionContent contributors, revisions, and comments", () => {
  it("displays contributors list directly in version detail and opens contributor & revision modals", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("/api/versions/v-ff36/comments", () =>
        HttpResponse.json({
          items: [],
          page: 0,
          size: 20,
          totalElements: 0,
          totalPages: 0,
          totalComments: 0,
        }),
      ),
      http.get("/api/versions/v-ff36/contributors", () =>
        HttpResponse.json({
          items: sampleVersion.contributors,
          totalContributors: 2,
        }),
      ),
      http.get("/api/versions/v-ff36/revisions", () =>
        HttpResponse.json([
          {
            id: "rev-2",
            revisionNo: 2,
            author: "林行舟",
            editorId: "usr_demo",
            date: "2026-11-18",
            note: "补充发布日期",
            changes: [
              { field: "releaseDate", oldValue: null, newValue: "2010-01-21" },
              { field: "description", oldValue: "旧说明", newValue: "新说明" },
            ],
          },
        ]),
      ),
    );

    renderWithProviders(<VersionContent version={sampleVersion} />);

    // Contributors list is immediately visible without opening any modal.
    expect(screen.getByRole("heading", { name: "共同贡献者 · 2 人" })).toBeInTheDocument();
    const contributorLinks = screen.getByRole("list", { name: "共同贡献者" });
    expect(within(contributorLinks).getByRole("link", { name: "林行舟" })).toHaveAttribute(
      "href",
      "/contributors/usr_demo",
    );
    expect(within(contributorLinks).getByRole("link", { name: "陈默" })).toHaveAttribute(
      "href",
      "/contributors/usr_other",
    );

    // Open full contributors modal.
    await user.click(screen.getByRole("button", { name: "查看全部贡献者 →" }));
    const contribDialog = await screen.findByRole("dialog", { name: "共同贡献者" });
    expect(within(contribDialog).getByText("4 次修订")).toBeInTheDocument();
    expect(within(contribDialog).getByText("最近编辑 2026-11-18")).toBeInTheDocument();
    await user.keyboard("{Escape}");

    // Open revisions modal and inspect structured field changes.
    await user.click(screen.getByRole("button", { name: "查看修改历史 ↗" }));
    const revDialog = await screen.findByRole("dialog", { name: "修改历史" });
    const summary = await within(revDialog).findByText(/第 2 次修订 · 2026-11-18 · 林行舟 · 补充发布日期/);
    await user.click(summary);
    expect(within(revDialog).getByText("发布日期")).toBeInTheDocument();
    expect(within(revDialog).getByText("设为：2010-01-21")).toBeInTheDocument();
    expect(within(revDialog).getByText("旧说明 → 新说明")).toBeInTheDocument();
  });

  it("renders comments safely, requires auth to post, supports sorting, posting, replying, pagination, and deleting own comments", async () => {
    const user = userEvent.setup();
    let loggedIn = false;
    let postedPayloads = [];
    let deletedIds = [];

    let commentStore = [
      {
        id: "c1",
        versionId: "v-ff36",
        parentId: null,
        authorId: "usr_other",
        author: "陈默",
        authorAvatarUrl: null,
        body: "原始评论 <script>alert(1)</script>",
        date: "2026-11-10",
        replyCount: 2,
        replies: [
          {
            id: "r1",
            versionId: "v-ff36",
            parentId: "c1",
            authorId: "usr_other",
            author: "陈默",
            body: "首条内联回复",
            date: "2026-11-11",
          },
        ],
      },
      {
        id: "c2",
        versionId: "v-ff36",
        parentId: null,
        authorId: "usr_demo",
        author: "林行舟",
        authorAvatarUrl: null,
        body: "我自己的旧评论",
        date: "2026-11-12",
        replyCount: 0,
        replies: [],
      },
    ];

    server.use(
      http.get("/api/auth/me", () =>
        loggedIn
          ? HttpResponse.json({
              user: { id: "usr_demo", displayName: "林行舟", handle: "lin_1998" },
            })
          : HttpResponse.json({ message: "请先登录" }, { status: 401 }),
      ),
      http.get("/api/versions/v-ff36/comments", ({ request }) => {
        const params = new URL(request.url).searchParams;
        const sort = params.get("sort") || "OLDEST";
        const page = Number(params.get("page") || "0");
        const ordered = sort === "NEWEST" ? [...commentStore].reverse() : [...commentStore];
        if (page === 1) {
          return HttpResponse.json({
            items: [
              {
                id: "c-page2",
                versionId: "v-ff36",
                parentId: null,
                authorId: "usr_other",
                author: "旧电脑收藏家",
                body: "第二页的讨论内容",
                date: "2026-11-13",
                replyCount: 0,
                replies: [],
              },
            ],
            page: 1,
            size: 20,
            totalElements: 3,
            totalPages: 2,
            totalComments: 4,
          });
        }
        return HttpResponse.json({
          items: ordered,
          page: 0,
          size: 20,
          totalElements: ordered.length + 1,
          totalPages: 2,
          totalComments: ordered.length + 2,
        });
      }),
      http.get("/api/comments/c1/replies", () =>
        HttpResponse.json({
          items: [
            {
              id: "r1",
              versionId: "v-ff36",
              parentId: "c1",
              authorId: "usr_other",
              author: "陈默",
              body: "首条内联回复",
              date: "2026-11-11",
            },
            {
              id: "r2",
              versionId: "v-ff36",
              parentId: "c1",
              authorId: "usr_other",
              author: "林间",
              body: "补充加载的第二条回复",
              date: "2026-11-12",
            },
          ],
          page: 0,
          size: 50,
          totalElements: 2,
          totalPages: 1,
          totalComments: 2,
        }),
      ),
      http.post("/api/versions/v-ff36/comments", async ({ request }) => {
        const body = await request.json();
        postedPayloads.push(body);
        const created = {
          id: `c-new-${postedPayloads.length}`,
          versionId: "v-ff36",
          parentId: body.parentId || null,
          authorId: "usr_demo",
          author: "林行舟",
          body: body.body,
          date: "2026-11-19",
          replyCount: 0,
          replies: [],
        };
        if (body.parentId) {
          commentStore = commentStore.map((c) =>
            c.id === body.parentId
              ? { ...c, replyCount: c.replyCount + 1, replies: [...c.replies, created] }
              : c,
          );
        } else {
          commentStore = [...commentStore, created];
        }
        return HttpResponse.json(created, { status: 201 });
      }),
      http.delete("/api/comments/:id", ({ params }) => {
        deletedIds.push(params.id);
        commentStore = commentStore.filter((c) => c.id !== params.id);
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const { unmount } = renderWithProviders(<Comments versionId="v-ff36" />);

    // Renders comment text safely without executing script tag.
    expect(await screen.findByText("原始评论 <script>alert(1)</script>")).toBeInTheDocument();
    expect(document.querySelector("script")).toBeNull();

    // Unauthenticated user clicking submit opens login modal.
    await user.click(screen.getByRole("button", { name: "发表评论" }));
    expect(await screen.findByRole("dialog", { name: "账号" })).toBeInTheDocument();
    unmount();

    // Re-render as logged-in user.
    loggedIn = true;
    renderWithProviders(<Comments versionId="v-ff36" />);
    expect(await screen.findByText("我自己的旧评论")).toBeInTheDocument();

    // Delete button only appears on own comment (c2), not on other user's comment (c1).
    const articles = screen.getAllByRole("article");
    expect(within(articles[0]).queryByRole("button", { name: "删除" })).not.toBeInTheDocument();
    expect(within(articles[1]).getByRole("button", { name: "删除" })).toBeInTheDocument();

    // Expand replies and load remaining replies via /comments/c1/replies.
    await user.click(within(articles[0]).getByRole("button", { name: /查看回复 · 2/ }));
    expect(screen.getByText("首条内联回复")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /查看全部回复（还有 1 条）/ }));
    expect(await screen.findByText("补充加载的第二条回复")).toBeInTheDocument();

    // Load next page of comments.
    await user.click(screen.getByRole("button", { name: "加载更多讨论 ↓" }));
    expect(await screen.findByText("第二页的讨论内容")).toBeInTheDocument();

    // Post a new top-level comment.
    const textarea = screen.getByRole("textbox", { name: "评论内容" });
    await user.type(textarea, "当年在机房天天用这个版本");
    expect(screen.getByText("12 / 1000")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "发表评论" }));
    expect(await screen.findByText("当年在机房天天用这个版本")).toBeInTheDocument();
    expect(postedPayloads[0]).toEqual({ body: "当年在机房天天用这个版本", parentId: null });

    // Switch sort order to NEWEST.
    await user.click(screen.getByRole("button", { name: "按最新优先" }));
    expect(screen.getByRole("button", { name: "按最新优先" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Delete own comment with confirmation.
    const ownArticle = screen
      .getAllByRole("article")
      .find((el) => el.textContent.includes("我自己的旧评论"));
    await user.click(within(ownArticle).getByRole("button", { name: "删除" }));
    await user.click(within(ownArticle).getByRole("button", { name: "确认删除" }));
    expect(deletedIds).toContain("c2");
  });

  it("renders VersionContent contributors and Comments in English and falls back avatar on image error", async () => {
    server.use(
      http.get("/api/versions/v-ff36/comments", () =>
        HttpResponse.json({
          items: [],
          page: 0,
          size: 20,
          totalElements: 0,
          totalPages: 0,
          totalComments: 0,
        }),
      ),
    );
    renderWithProviders(
      <>
        <VersionContent version={sampleVersion} />
        <UserAvatar name="Alice" avatarUrl="/api/users/broken/avatar" size="sm" />
      </>,
      { locale: "en" },
    );

    expect(screen.getByRole("heading", { name: "Contributors · 2" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "View all contributors →" })).toBeInTheDocument();
    expect(await screen.findByText(/Quiet here so far/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Post Comment" })).toBeInTheDocument();

    const img = screen.getByRole("img", { name: "Alice" });
    fireEvent.error(img);
    expect(screen.queryByRole("img", { name: "Alice" })).not.toBeInTheDocument();
    expect(screen.getByText("A")).toBeInTheDocument();
  });
});
