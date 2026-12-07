import { http, HttpResponse, delay } from "msw";
import { freshDatabase, demoUser } from "./data";
import { readArchive, writeArchive } from "./storage";

let db = (await readArchive().catch(() => null)) || freshDatabase();
const accounts = new Map([["museum@example.com", "museum-passphrase-2026"]]);

async function passwordDigest(password) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join(
    "",
  );
}

async function persist() {
  await writeArchive(db);
}

export async function resetDatabase() {
  db = freshDatabase();
  accounts.clear();
  accounts.set("museum@example.com", "museum-passphrase-2026");
  await persist();
}

const fail = (message, status = 400) => HttpResponse.json({ message }, { status });
const uid = () => crypto.randomUUID();
const today = () => new Date().toISOString().slice(0, 10);
const guard = () =>
  !db.session || db.session.expiresAt < Date.now() ? fail("请先登录后再操作。", 401) : null;

function buildContributors(versionId) {
  const version = db.versions.find((v) => v.id === versionId);
  const map = new Map();
  const add = (key, entry) => {
    const existing = map.get(key);
    if (existing) {
      existing.editCount += entry.editCount;
      if (entry.lastEditedAt > existing.lastEditedAt) existing.lastEditedAt = entry.lastEditedAt;
    } else {
      map.set(key, { ...entry });
    }
  };
  if (version?.owner === db.profile.id) {
    add(db.profile.id, {
      id: db.profile.id,
      displayName: db.profile.displayName,
      avatarUrl: db.profile.avatarUrl || null,
      editCount: 1,
      lastEditedAt: version.updatedAt || today(),
    });
  }
  for (const r of db.revisions.filter((rev) => rev.versionId === versionId)) {
    const isSelf = r.authorId === db.profile.id || r.author === db.profile.displayName;
    add(isSelf ? db.profile.id : r.author, {
      id: isSelf ? db.profile.id : null,
      displayName: isSelf ? db.profile.displayName : r.author,
      avatarUrl: isSelf ? db.profile.avatarUrl || null : null,
      editCount: 1,
      lastEditedAt: r.date || today(),
    });
  }
  if (version?.owner !== db.profile.id) {
    add(db.profile.id, {
      id: db.profile.id,
      displayName: db.profile.displayName,
      avatarUrl: db.profile.avatarUrl || null,
      editCount: 1,
      lastEditedAt: version?.updatedAt || "2025-02-18",
    });
    for (const [name, edits, editedAt] of [
      ["林间", 3, "2025-02-18"],
      ["陈默", 2, "2025-02-16"],
      ["旧电脑收藏家", 1, "2025-02-15"],
    ]) {
      add(name, {
        id: null,
        displayName: name,
        avatarUrl: null,
        editCount: edits,
        lastEditedAt: editedAt,
      });
    }
  }
  const items = [...map.values()].sort(
    (a, b) => b.editCount - a.editCount || b.lastEditedAt.localeCompare(a.lastEditedAt),
  );
  return { items, totalContributors: items.length };
}

function enrichComment(comment) {
  const isSelf = comment.authorId === db.profile.id;
  return {
    ...comment,
    author: isSelf ? db.profile.displayName : comment.author,
    authorId: comment.authorId || null,
    authorAvatarUrl: isSelf ? db.profile.avatarUrl || null : comment.authorAvatarUrl || null,
    parentId: comment.parentId || null,
  };
}

function buildCommentListing(versionId, sort = "OLDEST", page = 0, size = 20) {
  const all = db.comments.filter((c) => c.versionId === versionId).map(enrichComment);
  const roots = all.filter((c) => !c.parentId);
  const orderedRoots = sort === "NEWEST" ? [...roots].reverse() : roots;
  const start = page * size;
  const sliced = orderedRoots.slice(start, start + size).map((root) => {
    const replies = all.filter((r) => r.parentId === root.id);
    return {
      ...root,
      replyCount: replies.length,
      replies: replies.slice(0, 20),
    };
  });
  return {
    items: sliced,
    page,
    size,
    totalElements: roots.length,
    totalPages: Math.ceil(roots.length / size),
    totalComments: all.length,
  };
}

function userStats() {
  const entries = db.versions.filter((v) => v.owner === demoUser.id);
  const series = db.series.filter((s) => s.owner === demoUser.id);
  const favoriteSeries = db.favorites.filter((k) => k.startsWith("series:")).length;
  const favoriteVersions = db.favorites.filter((k) => k.startsWith("version:")).length;
  const comments = db.comments.filter((c) => c.authorId === db.profile.id).length;
  return {
    publishedVersions: entries.length,
    createdSeries: series.length,
    favoriteSeries,
    favoriteVersions,
    comments,
    edits: entries.length + db.revisions.filter((r) => r.authorId === db.profile.id).length,
  };
}

export const authHandlers = [
  http.get("/api/auth/me", () => guard() || HttpResponse.json({ user: db.profile })),
  http.post("/api/auth/login", async ({ request }) => {
    await delay(100);
    const { email, password } = await request.json();
    if (
      accounts.get(email) !== password &&
      db.accounts?.[email] !== (await passwordDigest(password || ""))
    )
      return fail("邮箱或密码错误。", 401);
    db.profile = { ...db.profile, email };
    db.session = { expiresAt: Date.now() + 7200000 };
    await persist();
    return HttpResponse.json({ user: db.profile, expiresIn: 7200 });
  }),
  http.post("/api/auth/email-verification/request", async ({ request }) => {
    const { email } = await request.json();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return fail("邮箱格式不正确", 400);
    }
    return HttpResponse.json(
      { expiresInSeconds: 600, resendAfterSeconds: 60, devCode: "123456" },
      { status: 202 },
    );
  }),
  http.post("/api/auth/register", async ({ request }) => {
    const { email, password } = await request.json();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password?.length < 8)
      return fail("请输入有效邮箱及至少 8 位密码。");
    if (accounts.has(email) || db.accounts?.[email]) return fail("邮箱已注册。", 409);
    accounts.set(email, password);
    db.accounts = { ...db.accounts, [email]: await passwordDigest(password) };
    await persist();
    return HttpResponse.json({ id: uid(), email }, { status: 201 });
  }),
  http.post("/api/auth/logout", async () => {
    db.session = null;
    await persist();
    return new HttpResponse(null, { status: 204 });
  }),
];

export const contentHandlers = [
  http.get("/api/contributors/:id", ({ params }) => {
    if (params.id !== db.profile.id) return fail("未找到该用户主页。", 404);
    const { id, displayName, handle, bio, location, website, joinedAt, avatarUrl } = db.profile;
    const entries = db.versions
      .filter((v) => v.owner === demoUser.id)
      .map((v) => ({
        ...v,
        role: "CREATOR",
        draft: false,
        seriesName: db.series.find((s) => s.id === v.seriesId)?.name,
      }));
    const series = db.series
      .filter((s) => s.owner === demoUser.id)
      .map((s) => ({ ...s, role: "CREATOR", draft: false }));
    const comments = db.comments
      .filter((c) => c.authorId === db.profile.id)
      .map((c) => {
        const version = db.versions.find((v) => v.id === c.versionId);
        const parent = version ? db.series.find((s) => s.id === version.seriesId) : null;
        return {
          ...enrichComment(c),
          seriesName: parent?.name || "",
          versionNumber: version?.number || "",
          platform: version?.platform || "",
        };
      });
    return HttpResponse.json({
      id,
      displayName,
      handle,
      bio,
      location,
      website,
      joinedAt,
      avatarUrl: avatarUrl || null,
      stats: userStats(),
      series,
      entries,
      entriesTotal: entries.length,
      entriesTotalPages: 1,
      seriesTotal: series.length,
      seriesTotalPages: 1,
      comments,
      commentsTotal: comments.length,
      commentsTotalPages: 1,
    });
  }),
  http.post("/api/auth/password-reset", async ({ request }) => {
    const { email } = await request.json();
    return /.+@.+\..+/.test(email)
      ? HttpResponse.json({
          message: "演示模式：找回申请已接收，不会发送真实邮件。",
        })
      : fail("请输入有效邮箱。");
  }),
  http.get("/api/series", ({ request }) => {
    const rawLimit = new URL(request.url).searchParams.get("limit");
    const limit = rawLimit ? Number.parseInt(rawLimit, 10) : null;
    let items = db.series.map((s) => ({
      ...s,
      searchText: db.versions
        .filter((v) => v.seriesId === s.id)
        .map((v) => v.number + " " + v.platform)
        .join(" "),
    }));
    if (Number.isInteger(limit) && limit > 0) {
      items = [...items]
        .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
        .slice(0, limit);
    }
    return HttpResponse.json(items);
  }),
  http.get("/api/series/:id", ({ params }) => {
    const s = db.series.find((x) => x.id === params.id);
    if (!s) return fail("未找到该系列。", 404);
    const revs = (db.seriesRevisions || []).filter((r) => r.seriesId === s.id);
    const contributors = [
      {
        id: s.owner === demoUser.id ? db.profile.id : null,
        displayName: s.owner === demoUser.id ? db.profile.displayName : "馆藏整理组",
        avatarUrl: s.owner === demoUser.id ? db.profile.avatarUrl || null : null,
        editCount: 1 + revs.filter((r) => r.authorId === db.profile.id).length,
        lastEditedAt: s.updatedAt,
      },
    ];
    return HttpResponse.json({
      ...s,
      versions: db.versions.filter((v) => v.seriesId === s.id),
      contributors,
      totalContributors: contributors.length,
      favoritedByMe: Boolean(db.session && db.favorites.includes(`series:${s.id}`)),
      favoriteCount: db.favorites.includes(`series:${s.id}`) ? 1 : 0,
    });
  }),
  http.patch("/api/series/:id", async ({ params, request }) => {
    const denied = guard();
    if (denied) return denied;
    const index = db.series.findIndex((s) => s.id === params.id);
    if (index < 0) return fail("未找到该系列。", 404);
    const body = await request.json();
    const name = body.name?.trim();
    if (!name || !body.category || !body.platforms?.length) {
      return fail("请填写名称、分类和适用平台。");
    }
    const dup = db.series.find(
      (s) => s.id !== params.id && s.name.toLowerCase() === name.toLowerCase(),
    );
    if (dup) {
      return HttpResponse.json(
        {
          code: "SERIES_ALREADY_EXISTS",
          message: "该系列已存在，请搜索后添加版本。",
          details: { existingSeriesId: dup.id, existingSeriesName: dup.name },
        },
        { status: 409 },
      );
    }
    const prev = db.series[index];
    const changes = [];
    if (name !== prev.name) changes.push({ field: "name", oldValue: prev.name, newValue: name });
    if ((body.description ?? "") !== (prev.description ?? "")) {
      changes.push({
        field: "description",
        oldValue: prev.description || null,
        newValue: body.description || null,
      });
    }
    if (body.category !== prev.category) {
      changes.push({ field: "category", oldValue: prev.category, newValue: body.category });
    }
    if (JSON.stringify(body.platforms) !== JSON.stringify(prev.platforms)) {
      changes.push({
        field: "platforms",
        oldValue: (prev.platforms || []).join("、"),
        newValue: body.platforms.join("、"),
      });
    }
    db.seriesRevisions = db.seriesRevisions || [];
    if (changes.length) {
      const nextNo = db.seriesRevisions.filter((r) => r.seriesId === params.id).length + 2;
      db.seriesRevisions.unshift({
        id: uid(),
        seriesId: params.id,
        revisionNo: nextNo,
        editorId: db.profile.id,
        authorId: db.profile.id,
        author: db.profile.displayName,
        date: today(),
        note: body.note?.trim() || null,
        changes,
      });
    }
    db.series[index] = {
      ...prev,
      name,
      description: body.description ?? prev.description,
      category: body.category,
      platforms: body.platforms,
      ...(body.iconImage !== undefined ? { iconImage: body.iconImage } : {}),
      icon: name.slice(0, 2),
      updatedAt: today(),
    };
    await persist();
    return HttpResponse.json(db.series[index]);
  }),
  http.get("/api/series/:id/revisions", ({ params }) =>
    HttpResponse.json((db.seriesRevisions || []).filter((r) => r.seriesId === params.id)),
  ),
  http.get("/api/series/:id/contributors", ({ params }) => {
    const s = db.series.find((x) => x.id === params.id);
    if (!s) return fail("未找到该系列。", 404);
    const revs = (db.seriesRevisions || []).filter((r) => r.seriesId === s.id);
    const items = [
      {
        id: s.owner === demoUser.id ? db.profile.id : null,
        displayName: s.owner === demoUser.id ? db.profile.displayName : "馆藏整理组",
        avatarUrl: s.owner === demoUser.id ? db.profile.avatarUrl || null : null,
        editCount: 1 + revs.filter((r) => r.authorId === db.profile.id).length,
        lastEditedAt: s.updatedAt,
      },
    ];
    return HttpResponse.json({ items, totalContributors: items.length });
  }),
  http.post("/api/series", async ({ request }) => {
    const denied = guard();
    if (denied) return denied;
    const body = await request.json();
    if (!body.name?.trim() || !body.category || !body.platforms?.length)
      return fail("请填写名称、分类和适用平台。");
    if (db.series.some((s) => s.name.toLowerCase() === body.name.trim().toLowerCase()))
      return fail("该系列已存在，请搜索后添加版本。", 409);
    const item = {
      ...body,
      id: uid(),
      name: body.name.trim(),
      count: 0,
      years: "新入藏",
      icon: body.name.slice(0, 2),
      owner: demoUser.id,
      updatedAt: today(),
    };
    db.series.unshift(item);
    await persist();
    return HttpResponse.json(item, { status: 201 });
  }),
  http.delete("/api/series/:id", async ({ params }) => {
    const denied = guard();
    if (denied) return denied;
    const exists = db.series.find((s) => s.id === params.id);
    if (!exists) return fail("未找到该系列。", 404);
    if (db.versions.some((v) => v.seriesId === params.id))
      return fail("请先删除该系列下的所有版本。", 409);
    db.series = db.series.filter((s) => s.id !== params.id);
    db.favorites = db.favorites.filter((k) => k !== `series:${params.id}`);
    await persist();
    return new HttpResponse(null, { status: 204 });
  }),
  http.get("/api/versions/:id", ({ params }) => {
    const item = db.versions.find((x) => x.id === params.id);
    if (!item) return fail("未找到该版本。", 404);
    const contributors = buildContributors(item.id);
    return HttpResponse.json({
      ...item,
      series: db.series.find((s) => s.id === item.seriesId),
      siblings: db.versions.filter(
        (v) => v.seriesId === item.seriesId && v.platform === item.platform,
      ),
      contributors: contributors.items,
      totalContributors: contributors.totalContributors,
      commentCount: db.comments.filter((c) => c.versionId === item.id).length,
      favoritedByMe: Boolean(db.session && db.favorites.includes(`version:${item.id}`)),
      favoriteCount: db.favorites.includes(`version:${item.id}`) ? 1 : 0,
    });
  }),
  http.post("/api/versions", async ({ request }) => {
    const denied = guard();
    if (denied) return denied;
    const body = await request.json();
    const series = db.series.find((s) => s.id === body.seriesId);
    if (!series || !body.number?.trim() || !body.date || !body.platform)
      return fail("请完整填写版本资料。");
    if (
      db.versions.some(
        (v) =>
          v.seriesId === body.seriesId &&
          v.number === body.number.trim() &&
          v.platform === body.platform,
      )
    )
      return fail("该平台下的版本已存在。", 409);
    const item = {
      ...body,
      number: body.number.trim(),
      id: uid(),
      owner: demoUser.id,
      updatedAt: today(),
    };
    db.versions.push(item);
    series.count++;
    series.updatedAt = today();
    await persist();
    return HttpResponse.json(item, { status: 201 });
  }),
  http.put("/api/versions/:id", async ({ params, request }) => {
    const denied = guard();
    if (denied) return denied;
    const index = db.versions.findIndex((v) => v.id === params.id);
    if (index < 0) return fail("版本不存在。", 404);
    const body = await request.json();
    if (!body.number?.trim() || !body.date || !body.platform) return fail("请完整填写版本资料。");
    db.revisions.unshift({
      id: uid(),
      versionId: params.id,
      authorId: db.profile.id,
      author: db.profile.displayName,
      date: today(),
      body: db.versions[index].body,
    });
    db.versions[index] = {
      ...db.versions[index],
      ...body,
      id: params.id,
      updatedAt: today(),
    };
    await persist();
    return HttpResponse.json(db.versions[index]);
  }),
  http.delete("/api/versions/:id", async ({ params }) => {
    const denied = guard();
    if (denied) return denied;
    const version = db.versions.find((v) => v.id === params.id);
    if (!version) return fail("版本不存在。", 404);
    db.versions = db.versions.filter((v) => v.id !== params.id);
    db.comments = db.comments.filter((c) => c.versionId !== params.id);
    db.favorites = db.favorites.filter((k) => k !== `version:${params.id}`);
    const series = db.series.find((s) => s.id === version.seriesId);
    if (series && series.count > 0) series.count--;
    await persist();
    return new HttpResponse(null, { status: 204 });
  }),
  http.get("/api/versions/:id/revisions", ({ params }) =>
    HttpResponse.json(db.revisions.filter((r) => r.versionId === params.id)),
  ),
  http.get("/api/versions/:id/contributors", ({ params }) =>
    HttpResponse.json(buildContributors(params.id)),
  ),
  http.get(
    "/api/favorites",
    () =>
      guard() ||
      HttpResponse.json(
        db.favorites
          .map((key) => {
            const [type, id] = key.split(":");
            const item = (type === "series" ? db.series : db.versions).find((s) => s.id === id);
            return item
              ? {
                  ...item,
                  key,
                  type,
                  ...(type === "version"
                    ? {
                        name: `${db.series.find((s) => s.id === item.seriesId)?.name} ${item.number}`,
                      }
                    : {}),
                }
              : null;
          })
          .filter(Boolean),
      ),
  ),
  http.post("/api/favorites", async ({ request }) => {
    const denied = guard();
    if (denied) return denied;
    const { key, saved } = await request.json();
    const shouldSave = typeof saved === "boolean" ? saved : !db.favorites.includes(key);
    if (shouldSave) {
      if (!db.favorites.includes(key)) db.favorites.unshift(key);
    } else {
      db.favorites = db.favorites.filter((k) => k !== key);
    }
    await persist();
    return HttpResponse.json({ saved: db.favorites.includes(key) });
  }),
  http.get("/api/profile", () => {
    const denied = guard();
    if (denied) return denied;
    const entries = db.versions
      .filter((v) => v.owner === demoUser.id)
      .map((v) => ({
        ...v,
        role: "CREATOR",
        draft: false,
        seriesName: db.series.find((s) => s.id === v.seriesId)?.name,
      }));
    const series = db.series
      .filter((s) => s.owner === demoUser.id)
      .map((s) => ({ ...s, role: "CREATOR", draft: false }));
    return HttpResponse.json({
      ...db.profile,
      stats: userStats(),
      entries,
      entriesTotal: entries.length,
      entriesTotalPages: 1,
      series,
      seriesTotal: series.length,
      seriesTotalPages: 1,
      drafts: db.drafts,
      draftsTotal: db.drafts.length,
      savedCount: db.favorites.length,
    });
  }),
  http.patch("/api/profile", async ({ request }) => {
    const denied = guard();
    if (denied) return denied;
    const { displayName, bio, location, website } = await request.json();
    if (!displayName?.trim()) return fail("请填写姓名。");
    db.profile = { ...db.profile, displayName: displayName.trim(), bio, location, website };
    await persist();
    return HttpResponse.json(db.profile);
  }),
  http.post("/api/profile/avatar", async ({ request }) => {
    const denied = guard();
    if (denied) return denied;
    const body = await request.json().catch(() => ({}));
    db.profile = { ...db.profile, avatarUrl: body.url || db.profile.avatarUrl || null };
    await persist();
    return HttpResponse.json(db.profile);
  }),
  http.delete("/api/profile/avatar", async () => {
    const denied = guard();
    if (denied) return denied;
    db.profile = { ...db.profile, avatarUrl: null };
    await persist();
    return new HttpResponse(null, { status: 204 });
  }),
  http.get("/api/drafts", ({ request }) => {
    const denied = guard();
    if (denied) return denied;
    const url = new URL(request.url);
    const target = (url.searchParams.get("target") || "ALL").toUpperCase();
    const filtered = db.drafts
      .filter((d) =>
        target === "SERIES"
          ? d.type === "series"
          : target === "VERSION"
            ? d.type === "version"
            : true,
      )
      .map((d) => {
        const series =
          d.type === "version" ? db.series.find((s) => s.id === d.data?.seriesId) : null;
        return {
          ...d,
          seriesId: series?.id || d.data?.seriesId || null,
          seriesName: series?.name || "",
          category: d.type === "series" ? d.data?.category || "" : series?.category || "",
          missingFields: d.missingFields || [],
        };
      });
    return HttpResponse.json({
      items: filtered,
      page: 0,
      size: 20,
      totalElements: filtered.length,
      totalPages: filtered.length ? 1 : 0,
    });
  }),
  http.get("/api/drafts/:type/:id", ({ params }) => {
    const denied = guard();
    if (denied) return denied;
    const found = db.drafts.find((d) => d.id === params.id && d.type === params.type);
    return found ? HttpResponse.json(found) : fail("草稿不存在。", 404);
  }),
  http.get(
    "/api/drafts/:id",
    ({ params }) =>
      guard() ||
      (db.drafts.find((d) => d.id === params.id)
        ? HttpResponse.json(db.drafts.find((d) => d.id === params.id))
        : fail("草稿不存在。", 404)),
  ),
  http.post("/api/drafts", async ({ request }) => {
    const denied = guard();
    if (denied) return denied;
    const body = await request.json();
    const item = { ...body, id: body.id || uid(), updatedAt: today() };
    db.drafts = [item, ...db.drafts.filter((d) => d.id !== item.id)];
    await persist();
    return HttpResponse.json(item, { status: 201 });
  }),
  http.delete("/api/drafts/:type/:id", async ({ params }) => {
    const denied = guard();
    if (denied) return denied;
    db.drafts = db.drafts.filter((d) => d.id !== params.id);
    await persist();
    return new HttpResponse(null, { status: 204 });
  }),
  http.delete("/api/drafts/:id", async ({ params }) => {
    const denied = guard();
    if (denied) return denied;
    db.drafts = db.drafts.filter((d) => d.id !== params.id);
    await persist();
    return new HttpResponse(null, { status: 204 });
  }),
  http.get("/api/versions/:id/comments", ({ params, request }) => {
    const url = new URL(request.url);
    const sort = url.searchParams.get("sort") || "OLDEST";
    const page = Number(url.searchParams.get("page") || "0");
    const size = Number(url.searchParams.get("size") || "20");
    return HttpResponse.json(buildCommentListing(params.id, sort, page, size));
  }),
  http.post("/api/versions/:id/comments", async ({ params, request }) => {
    const denied = guard();
    if (denied) return denied;
    const { body, content, parentId } = await request.json();
    const text = (content ?? body ?? "").trim();
    if (!text) return fail("请输入评论内容。");
    const item = {
      id: uid(),
      versionId: params.id,
      authorId: db.profile.id,
      author: db.profile.displayName,
      authorAvatarUrl: db.profile.avatarUrl || null,
      body: text,
      parentId: parentId || null,
      date: today(),
    };
    db.comments.push(item);
    await persist();
    return HttpResponse.json(item, { status: 201 });
  }),
  http.get("/api/comments/:id/replies", ({ params, request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get("page") || "0");
    const size = Number(url.searchParams.get("size") || "20");
    const replies = db.comments.filter((c) => c.parentId === params.id).map(enrichComment);
    const start = page * size;
    return HttpResponse.json({
      items: replies.slice(start, start + size),
      page,
      size,
      totalElements: replies.length,
      totalPages: Math.ceil(replies.length / size),
      totalComments: replies.length,
    });
  }),
  http.delete("/api/comments/:id", async ({ params }) => {
    const denied = guard();
    if (denied) return denied;
    const target = db.comments.find((c) => c.id === params.id);
    if (!target) return fail("评论不存在。", 404);
    if (target.authorId && target.authorId !== db.profile.id)
      return fail("只能删除自己的评论。", 403);
    db.comments = db.comments.filter((c) => c.id !== params.id && c.parentId !== params.id);
    await persist();
    return new HttpResponse(null, { status: 204 });
  }),
];
