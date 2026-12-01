import { describe, it, expect, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "../test/setup";
import { backendApi, uploadScreenshot } from "./backend-api";

const series = {
  id: "s1",
  name: "测试浏览器",
  category: "BROWSER",
  platforms: ["WINDOWS", "MACOS"],
  description: "历史介绍",
  iconUrl: "/api/series/s1/icon",
  updatedAt: "2026-11-17T01:00:00Z",
};
const version = {
  id: "v1",
  seriesId: "s1",
  versionNumber: "1.0",
  platform: "WINDOWS",
  releaseDate: null,
  description: "正文",
  updatedAt: "2026-11-17T01:00:00Z",
};
const listing = (items, totalPages = 1) => HttpResponse.json({ items, totalPages });
const image = { name: "pixel.png", url: "data:image/png;base64,aGVsbG8=" };
const readBlob = (blob) =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsText(blob);
  });

describe("Spring Boot API contract", () => {
  it("sends username credentials and the required header and normalizes current user", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    server.use(
      http.post("/api/auth/login", async ({ request }) => {
        expect(request.headers.get("X-App-Request")).toBe("museum-web");
        expect(await request.json()).toEqual({ username: "reader", password: "pass" });
        return HttpResponse.json({
          user: { id: "u1", username: "reader", email: null },
          expiresAt: "2026-11-17T01:30:00Z",
        });
      }),
    );
    expect(
      (
        await backendApi("/auth/login", {
          method: "POST",
          body: { username: "reader", password: "pass" },
        })
      ).user.displayName,
    ).toBe("reader");
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/auth/login",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("collects every series and version page and maps backend enums", async () => {
    server.use(
      http.get("/api/series", ({ request }) =>
        listing(
          [{ ...series, id: new URL(request.url).searchParams.get("page") === "0" ? "s1" : "s2" }],
          2,
        ),
      ),
      http.get("/api/series/:id/versions", ({ params, request }) =>
        listing(
          [
            {
              ...version,
              seriesId: params.id,
              id: `v${new URL(request.url).searchParams.get("page")}`,
            },
          ],
          2,
        ),
      ),
    );
    const items = await backendApi("/series");
    expect(items).toHaveLength(2);
    expect(items[1]).toMatchObject({
      category: "网络浏览",
      platforms: ["Windows", "macOS"],
      iconImage: series.iconUrl,
      count: 2,
    });
    expect(items[0].versions[0]).toMatchObject({ date: "", number: "1.0", body: "正文" });
  });

  it("creates multipart metadata and icon without sending unsupported fields", async () => {
    // Inspect browser FormData directly: jsdom's Blob is not a Node fetch stream.
    vi.spyOn(globalThis, "fetch").mockImplementationOnce(async (url, options) => {
      expect(url).toBe("/api/series");
      expect(options.headers["Content-Type"]).toBeUndefined();
      expect(options.headers["X-App-Request"]).toBe("museum-web");
      const data = options.body;
      expect(data).toBeInstanceOf(FormData);
      expect(JSON.parse(await readBlob(data.get("metadata")))).toEqual({
        name: series.name,
        description: "历史介绍",
        category: "BROWSER",
        platforms: ["MACOS"],
      });
      expect(data.get("icon").name).toBe("pixel.png");
      return HttpResponse.json({ series }, { status: 201 });
    });
    expect(
      (
        await backendApi("/series", {
          method: "POST",
          body: {
            name: series.name,
            description: "历史介绍",
            category: "网络浏览",
            platforms: ["macOS"],
            tags: ["not sent"],
            images: [image],
          },
        })
      ).id,
    ).toBe("s1");
  });

  it("creates a version under its series with an optional release date", async () => {
    server.use(
      http.post("/api/series/s1/versions", async ({ request }) => {
        expect(await request.json()).toEqual({
          versionNumber: "1.0",
          platform: "WINDOWS",
          releaseDate: null,
          description: "正文",
        });
        return HttpResponse.json({ version }, { status: 201 });
      }),
    );
    expect(
      (
        await backendApi("/versions", {
          method: "POST",
          body: {
            seriesId: "s1",
            number: "1.0",
            platform: "Windows",
            date: "",
            body: "正文",
            screenshots: [],
          },
        })
      ).id,
    ).toBe("v1");
  });

  it("patches supported version fields and preserves the full concurrency timestamp", async () => {
    const updatedAt = "2026-11-17T01:02:03.123456Z";
    server.use(
      http.get("/api/versions/v1", () =>
        HttpResponse.json({ version: { ...version, updatedAt }, series }),
      ),
      http.get("/api/series/s1/versions", () => listing([version])),
      http.get("/api/versions/v1/screenshots", () => listing([])),
      http.patch("/api/versions/v1", async ({ request }) => {
        expect(await request.json()).toEqual({
          versionNumber: "1.1",
          platform: "MACOS",
          releaseDate: null,
          description: null,
          expectedUpdatedAt: updatedAt,
        });
        return HttpResponse.json({
          version: { ...version, versionNumber: "1.1", platform: "MACOS", description: null },
          revision: { revisionNo: 2 },
        });
      }),
    );
    const detail = await backendApi("/versions/v1");
    expect(detail.updatedAt).toBe("2026-11-17");
    await expect(
      backendApi("/versions/v1", {
        method: "PATCH",
        body: { ...detail, number: "1.1", platform: "macOS", date: "", body: "" },
      }),
    ).resolves.toMatchObject({ id: "v1", number: "1.1", platform: "macOS", date: "", body: "" });
  });

  it("uploads screenshots as files and loads paginated images and same-platform siblings", async () => {
    server.use(
      http.get("/api/versions/v1", () => HttpResponse.json({ version, series })),
      http.get("/api/series/s1/versions", ({ request }) => {
        expect(new URL(request.url).searchParams.get("platform")).toBe("WINDOWS");
        return listing([version]);
      }),
      http.get("/api/versions/v1/screenshots", ({ request }) =>
        listing(
          [
            {
              imageUrl: `/api/screenshots/${new URL(request.url).searchParams.get("page")}/image`,
              caption: "主界面",
            },
          ],
          2,
        ),
      ),
    );
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementationOnce(async (url, options) => {
      expect(url).toBe("/api/versions/v1/screenshots");
      expect(options.body.get("image").name).toBe("pixel.png");
      expect(options.body.get("caption")).toBe("主界面");
      expect(options.headers["Content-Type"]).toBeUndefined();
      return HttpResponse.json({ screenshot: { id: "p1" } }, { status: 201 });
    });
    await uploadScreenshot("v1", image, "主界面");
    fetchSpy.mockRestore();
    const detail = await backendApi("/versions/v1");
    expect(detail.screenshots).toHaveLength(2);
    expect(detail.screenshots[0]).toMatchObject({
      url: "/api/screenshots/0/image",
      name: "主界面",
    });
    expect(detail.siblings[0].platform).toBe("Windows");
  });

  it("preserves user displayName, bio, avatarUrl, and falls back to username when displayName is null", async () => {
    server.use(
      http.get("/api/auth/me", () =>
        HttpResponse.json({
          user: {
            id: "11111111-1111-1111-1111-111111111111",
            username: "laozhou",
            email: "laozhou@example.com",
            displayName: "老周",
            bio: "软件考古爱好者",
            avatarUrl: "/api/users/11111111-1111-1111-1111-111111111111/avatar",
            createdAt: "2026-09-01T08:00:00Z",
          },
        }),
      ),
    );
    const res = await backendApi("/auth/me");
    expect(res.user).toMatchObject({
      displayName: "老周",
      rawDisplayName: "老周",
      handle: "laozhou",
      bio: "软件考古爱好者",
      avatarUrl: "/api/users/11111111-1111-1111-1111-111111111111/avatar",
      joinedAt: "2026.09",
    });

    server.use(
      http.get("/api/auth/me", () =>
        HttpResponse.json({
          user: {
            id: "11111111-1111-1111-1111-111111111111",
            username: "laozhou",
            email: null,
            displayName: null,
            bio: null,
            avatarUrl: null,
            createdAt: "2026-09-01T08:00:00Z",
          },
        }),
      ),
    );
    const fallback = await backendApi("/auth/me");
    expect(fallback.user).toMatchObject({
      displayName: "laozhou",
      rawDisplayName: "",
      handle: "laozhou",
      bio: "",
      avatarUrl: null,
    });
  });

  it("loads version contributors and revisions with normalized fields", async () => {
    const uid = "11111111-1111-1111-1111-111111111111";
    server.use(
      http.get("/api/versions/v1", () =>
        HttpResponse.json({ version: { ...version, commentCount: 4 }, series }),
      ),
      http.get("/api/series/s1/versions", () => listing([version])),
      http.get("/api/versions/v1/screenshots", () => listing([])),
      http.get("/api/versions/v1/contributors", () =>
        HttpResponse.json({
          items: [
            {
              user: { id: uid, displayName: "老周", avatarUrl: `/api/users/${uid}/avatar` },
              editCount: 3,
              lastEditedAt: "2026-11-18T10:00:00Z",
            },
          ],
          totalContributors: 2,
        }),
      ),
      http.get("/api/versions/v1/revisions", () =>
        listing([
          {
            id: "r1",
            revisionNo: 2,
            editor: { id: uid, displayName: "老周", avatarUrl: null },
            changes: [{ field: "releaseDate", oldValue: null, newValue: "2004-11-09" }],
            note: "补充发布日期",
            createdAt: "2026-11-18T10:00:00Z",
          },
        ]),
      ),
    );

    const detail = await backendApi("/versions/v1");
    expect(detail.totalContributors).toBe(2);
    expect(detail.commentCount).toBe(4);
    expect(detail.contributors).toEqual([
      {
        id: uid,
        displayName: "老周",
        avatarUrl: `/api/users/${uid}/avatar`,
        editCount: 3,
        lastEditedAt: "2026-11-18",
      },
    ]);

    const revisions = await backendApi("/versions/v1/revisions");
    expect(revisions).toEqual([
      {
        id: "r1",
        revisionNo: 2,
        author: "老周",
        editorId: uid,
        editorAvatarUrl: null,
        date: "2026-11-18",
        createdAt: "2026-11-18T10:00:00Z",
        note: "补充发布日期",
        changes: [{ field: "releaseDate", oldValue: null, newValue: "2004-11-09" }],
      },
    ]);
  });

  it("lists, posts, paginates replies, and deletes comments using backend field names", async () => {
    const uid = "11111111-1111-1111-1111-111111111111";
    let deleted = false;
    server.use(
      http.get("/api/versions/v1/comments", ({ request }) => {
        const params = new URL(request.url).searchParams;
        expect(params.get("sort")).toBe("NEWEST");
        expect(params.get("page")).toBe("0");
        expect(params.get("size")).toBe("20");
        return HttpResponse.json({
          items: [
            {
              id: "c1",
              versionId: "v1",
              parentId: null,
              content: "经典界面",
              author: { id: uid, displayName: "老周", avatarUrl: null },
              createdAt: "2026-11-18T08:00:00Z",
              replyCount: 1,
              replies: [
                {
                  id: "c2",
                  versionId: "v1",
                  parentId: "c1",
                  content: "同感",
                  author: { id: "u2", displayName: "陈默", avatarUrl: null },
                  createdAt: "2026-11-18T09:00:00Z",
                  replyCount: 0,
                  replies: [],
                },
              ],
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
          totalComments: 2,
        });
      }),
      http.post("/api/versions/v1/comments", async ({ request }) => {
        expect(request.headers.get("X-App-Request")).toBe("museum-web");
        expect(await request.json()).toEqual({ content: "新评论", parentId: "c1" });
        return HttpResponse.json(
          {
            comment: {
              id: "c3",
              versionId: "v1",
              parentId: "c1",
              content: "新评论",
              author: { id: uid, displayName: "老周", avatarUrl: null },
              createdAt: "2026-11-18T10:00:00Z",
              replyCount: 0,
              replies: [],
            },
          },
          { status: 201 },
        );
      }),
      http.get("/api/comments/c1/replies", () =>
        HttpResponse.json({
          items: [
            {
              id: "c2",
              versionId: "v1",
              parentId: "c1",
              content: "同感",
              author: { id: "u2", displayName: "陈默", avatarUrl: null },
              createdAt: "2026-11-18T09:00:00Z",
              replyCount: 0,
              replies: [],
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
          totalComments: 1,
        }),
      ),
      http.delete("/api/comments/c3", () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );

    const list = await backendApi("/versions/v1/comments?sort=NEWEST&page=0&size=20");
    expect(list.totalComments).toBe(2);
    expect(list.items[0]).toMatchObject({
      id: "c1",
      body: "经典界面",
      author: "老周",
      authorId: uid,
      replyCount: 1,
    });
    expect(list.items[0].replies[0]).toMatchObject({ id: "c2", body: "同感", author: "陈默" });

    const created = await backendApi("/versions/v1/comments", {
      method: "POST",
      body: { body: "新评论", parentId: "c1" },
    });
    expect(created).toMatchObject({ id: "c3", body: "新评论", parentId: "c1" });

    const replies = await backendApi("/comments/c1/replies?page=0&size=20");
    expect(replies.items).toHaveLength(1);

    expect(await backendApi("/comments/c3", { method: "DELETE" })).toBeNull();
    expect(deleted).toBe(true);
  });

  it("loads and updates personal profile, avatar, and public contributor profiles", async () => {
    const uid = "22222222-2222-2222-2222-222222222222";
    const userPayload = {
      id: uid,
      username: "archivist",
      displayName: "归档员",
      bio: "记录旧软件",
      avatarUrl: `/api/users/${uid}/avatar`,
      createdAt: "2026-08-01T00:00:00Z",
    };
    server.use(
      http.get("/api/auth/me", () =>
        HttpResponse.json({ user: { ...userPayload, email: "a@example.com" } }),
      ),
      http.get(`/api/users/${uid}`, () =>
        HttpResponse.json({
          user: userPayload,
          stats: {
            publishedVersions: 3,
            createdSeries: 1,
            favoriteSeries: 2,
            favoriteVersions: 1,
            comments: 4,
            edits: 7,
          },
        }),
      ),
      http.get("/api/me/contributions", ({ request }) => {
        const type = new URL(request.url).searchParams.get("type");
        if (type === "VERSION") {
          return HttpResponse.json({
            items: [
              {
                type: "VERSION",
                version: {
                  id: "v1",
                  seriesId: "s1",
                  versionNumber: "1.0",
                  platform: "WINDOWS",
                  status: "PUBLISHED",
                  updatedAt: "2026-11-18T00:00:00Z",
                },
                series: { id: "s1", name: "测试浏览器", category: "BROWSER", iconUrl: null },
                role: "CREATOR",
                draft: false,
                lastActionAt: "2026-11-18T00:00:00Z",
              },
            ],
            page: 0,
            size: 20,
            totalElements: 1,
            totalPages: 1,
          });
        }
        return HttpResponse.json({
          items: [
            {
              type: "SERIES",
              series: { ...series, versionCount: 3 },
              role: "CREATOR",
              draft: false,
              lastActionAt: "2026-11-18T00:00:00Z",
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
        });
      }),
      http.get("/api/me/drafts", () =>
        HttpResponse.json({
          items: [
            {
              targetType: "VERSION",
              id: "d1",
              title: "2.0",
              series: { id: "s1", name: "测试浏览器" },
              category: "BROWSER",
              updatedAt: "2026-11-18T00:00:00Z",
              missingFields: ["releaseDate"],
            },
          ],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
        }),
      ),
      http.patch("/api/me/profile", async ({ request }) => {
        expect(await request.json()).toEqual({ displayName: null, bio: "新简介" });
        return HttpResponse.json({
          user: { ...userPayload, displayName: null, bio: "新简介" },
        });
      }),
      http.delete("/api/me/avatar", () => new HttpResponse(null, { status: 204 })),
      http.get(`/api/users/${uid}/contributions`, ({ request }) => {
        const type = new URL(request.url).searchParams.get("type");
        if (type === "COMMENT") {
          return HttpResponse.json({
            items: [
              {
                type: "COMMENT",
                comment: {
                  id: "c1",
                  versionId: "v1",
                  content: "很好的档案",
                  createdAt: "2026-11-18T00:00:00Z",
                },
                version: {
                  id: "v1",
                  seriesId: "s1",
                  versionNumber: "1.0",
                  platform: "WINDOWS",
                  status: "PUBLISHED",
                  updatedAt: "2026-11-18T00:00:00Z",
                },
                series: { id: "s1", name: "测试浏览器", category: "BROWSER", iconUrl: null },
                role: "CREATOR",
                lastActionAt: "2026-11-18T00:00:00Z",
              },
            ],
            page: 0,
            size: 20,
            totalElements: 1,
            totalPages: 1,
          });
        }
        return HttpResponse.json({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
      }),
    );

    const profile = await backendApi("/profile");
    expect(profile).toMatchObject({
      id: uid,
      displayName: "归档员",
      handle: "archivist",
      savedCount: 3,
      draftsTotal: 1,
    });
    expect(profile.entries[0]).toMatchObject({
      id: "v1",
      seriesName: "测试浏览器",
      number: "1.0",
      platform: "Windows",
      role: "CREATOR",
    });
    expect(profile.series[0]).toMatchObject({ id: "s1", count: 3, role: "CREATOR" });
    expect(profile.drafts[0]).toMatchObject({ id: "d1", title: "测试浏览器 2.0", type: "version" });

    // Only sends displayName and bio (never unsupported fields like location/website).
    const updated = await backendApi("/profile", {
      method: "PATCH",
      body: { displayName: "   ", bio: "新简介", location: "上海", website: "https://a.com" },
    });
    expect(updated).toMatchObject({ displayName: "archivist", rawDisplayName: "", bio: "新简介" });

    const avatarSpy = vi.spyOn(globalThis, "fetch").mockImplementationOnce(async (url, options) => {
      expect(url).toBe("/api/me/avatar");
      expect(options.method).toBe("POST");
      expect(options.body).toBeInstanceOf(FormData);
      expect(options.body.get("image").name).toBe("pixel.png");
      return HttpResponse.json({ user: userPayload });
    });
    const withAvatar = await backendApi("/profile/avatar", {
      method: "POST",
      body: { file: new File(["hello"], "pixel.png", { type: "image/png" }) },
    });
    expect(withAvatar.avatarUrl).toMatch(new RegExp(`^/api/users/${uid}/avatar\\?v=\\d+$`));
    avatarSpy.mockRestore();

    expect(await backendApi("/profile/avatar", { method: "DELETE" })).toBeNull();

    // Non-UUID contributor id fails fast with 404 without hitting backend.
    const spy = vi.spyOn(globalThis, "fetch");
    await expect(backendApi("/contributors/not-a-uuid")).rejects.toMatchObject({
      status: 404,
      code: "USER_NOT_FOUND",
    });
    expect(spy).not.toHaveBeenCalled();

    const publicProfile = await backendApi(`/contributors/${uid}`);
    expect(publicProfile).toMatchObject({ id: uid, displayName: "归档员", handle: "archivist" });
    expect(publicProfile.email).toBeUndefined();
    expect(publicProfile.comments[0]).toMatchObject({
      id: "c1",
      body: "很好的档案",
      seriesName: "测试浏览器",
      versionNumber: "1.0",
    });
  });

  it("surfaces field validation and never sends unsupported features to mock or backend", async () => {
    server.use(
      http.post("/api/auth/register", () =>
        HttpResponse.json(
          { message: "请检查输入字段", fieldErrors: { password: "密码须为 4～64 字符" } },
          { status: 400 },
        ),
      ),
    );
    await expect(backendApi("/auth/register", { method: "POST", body: {} })).rejects.toMatchObject({
      status: 400,
      message: "密码须为 4～64 字符",
    });
    const spy = vi.spyOn(globalThis, "fetch");
    await expect(backendApi("/favorites")).rejects.toMatchObject({ status: 501 });
    expect(spy).not.toHaveBeenCalled();
  });
});
