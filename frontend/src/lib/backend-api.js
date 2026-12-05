import { request } from "./request";
import { getLocale, translate } from "./i18n";

export const categoryCodes = {
  网络浏览: "BROWSER",
  影音播放: "MEDIA",
  即时通讯: "INSTANT_MESSAGING",
  其他: "OTHER",
};
export const platformCodes = {
  Windows: "WINDOWS",
  macOS: "MACOS",
  Linux: "LINUX",
  Android: "ANDROID",
  iOS: "IOS",
  其他: "OTHER",
};
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const label = (codes, code) => Object.keys(codes).find((key) => codes[key] === code) || code;
const day = (value) => value?.slice(0, 10) || "";
const joinedMonth = (value) => (value ? value.slice(0, 7).replace("-", ".") : "");

export function normalizeUser(u, { cacheBust = false } = {}) {
  if (!u) return null;
  const rawDisplayName = u.displayName?.trim() || "";
  const rawAvatarUrl = u.avatarUrl || null;
  const avatarUrl = rawAvatarUrl
    ? cacheBust
      ? `${rawAvatarUrl.split("?")[0]}?v=${Date.now()}`
      : rawAvatarUrl
    : null;
  return {
    ...u,
    rawDisplayName,
    displayName: rawDisplayName || u.username || "",
    handle: u.username || u.handle || "",
    bio: u.bio || "",
    avatarUrl,
    joinedAt: u.joinedAt || joinedMonth(u.createdAt),
  };
}

function versionView(v) {
  return {
    ...v,
    number: v.versionNumber,
    date: v.releaseDate || "",
    platform: label(platformCodes, v.platform),
    body: v.description || "",
    updatedAt: day(v.updatedAt),
  };
}

function seriesView(s, versions = []) {
  const years = versions
    .map((v) => v.date.slice(0, 4))
    .filter(Boolean)
    .sort();
  return {
    ...s,
    category: label(categoryCodes, s.category),
    platforms: (s.platforms || []).map((p) => label(platformCodes, p)),
    iconImage: s.iconUrl,
    icon: s.name.slice(0, 2),
    tags: [],
    versions,
    count: versions.length || s.versionCount || 0,
    searchText: versions.map((v) => `${v.number} ${v.platform}`).join(" "),
    years: years.length ? [...new Set([years[0], years.at(-1)])].join("–") : "年代待补充",
    updatedAt: day(s.updatedAt),
  };
}

export function normalizeContributors(data) {
  if (Array.isArray(data)) {
    const items = data.map((entry) =>
      typeof entry === "string"
        ? { id: null, displayName: entry, avatarUrl: null, editCount: null, lastEditedAt: "" }
        : {
            id: entry.user?.id || entry.id || null,
            displayName: entry.user?.displayName || entry.displayName || "",
            avatarUrl: entry.user?.avatarUrl || entry.avatarUrl || null,
            editCount: entry.editCount ?? null,
            lastEditedAt: day(entry.lastEditedAt),
          },
    );
    return { items, totalContributors: items.length };
  }
  const items = (data?.items || []).map((entry) => ({
    id: entry.user?.id || entry.id || null,
    displayName: entry.user?.displayName || entry.displayName || "",
    avatarUrl: entry.user?.avatarUrl || entry.avatarUrl || null,
    editCount: entry.editCount ?? 1,
    lastEditedAt: day(entry.lastEditedAt),
  }));
  return {
    items,
    totalContributors: data?.totalContributors ?? items.length,
  };
}

function normalizeRevision(item) {
  return {
    id: item.id,
    revisionNo: item.revisionNo,
    author: item.editor?.displayName || "",
    editorId: item.editor?.id || null,
    editorAvatarUrl: item.editor?.avatarUrl || null,
    date: day(item.createdAt),
    createdAt: item.createdAt || "",
    note: item.note || "",
    changes: Array.isArray(item.changes) ? item.changes : [],
  };
}

function normalizeComment(item) {
  return {
    id: item.id,
    versionId: item.versionId,
    parentId: item.parentId || null,
    body: item.content ?? item.body ?? "",
    author: item.author?.displayName || item.author || "",
    authorId: item.author?.id || item.authorId || null,
    authorAvatarUrl: item.author?.avatarUrl || item.authorAvatarUrl || null,
    date: day(item.createdAt) || item.date || "",
    createdAt: item.createdAt || "",
    replyCount: item.replyCount ?? (Array.isArray(item.replies) ? item.replies.length : 0),
    replies: Array.isArray(item.replies) ? item.replies.map(normalizeComment) : [],
  };
}

function normalizeCommentPage(data) {
  return {
    items: (data?.items || []).map(normalizeComment),
    page: data?.page ?? 0,
    size: data?.size ?? 20,
    totalElements: data?.totalElements ?? 0,
    totalPages: data?.totalPages ?? 0,
    totalComments: data?.totalComments ?? data?.totalElements ?? 0,
  };
}

function normalizeContributionItem(item) {
  if (item.type === "VERSION") {
    return {
      type: "VERSION",
      id: item.version.id,
      seriesId: item.version.seriesId,
      seriesName: item.series?.name || "",
      seriesCategory: item.series?.category ? label(categoryCodes, item.series.category) : "",
      number: item.version.versionNumber || "",
      platform: label(platformCodes, item.version.platform),
      status: item.version.status,
      draft: !!item.draft,
      role: item.role,
      date: day(item.lastActionAt || item.version.updatedAt),
      updatedAt: day(item.version.updatedAt),
      lastActionAt: item.lastActionAt,
    };
  }
  if (item.type === "SERIES") {
    return {
      ...seriesView(item.series),
      type: "SERIES",
      count: item.series.versionCount ?? 0,
      role: item.role,
      draft: !!item.draft,
      lastActionAt: item.lastActionAt,
    };
  }
  return {
    type: "COMMENT",
    id: item.comment.id,
    versionId: item.comment.versionId,
    body: item.comment.content,
    date: day(item.comment.createdAt),
    createdAt: item.comment.createdAt,
    seriesId: item.series?.id || item.version?.seriesId || null,
    seriesName: item.series?.name || "",
    versionNumber: item.version?.versionNumber || "",
    platform: item.version?.platform ? label(platformCodes, item.version.platform) : "",
    role: item.role,
    lastActionAt: item.lastActionAt,
  };
}

function normalizeContributionPage(data) {
  return {
    items: (data?.items || []).map(normalizeContributionItem),
    page: data?.page ?? 0,
    size: data?.size ?? 20,
    totalElements: data?.totalElements ?? 0,
    totalPages: data?.totalPages ?? 0,
  };
}

function normalizeDraftItem(item) {
  const isSeries = item.targetType === "SERIES";
  const title = isSeries
    ? item.title
    : item.series?.name
      ? `${item.series.name} ${item.title}`
      : item.title;
  return {
    id: item.id,
    type: isSeries ? "series" : "version",
    title,
    seriesId: item.series?.id || null,
    category: item.category ? label(categoryCodes, item.category) : "",
    updatedAt: day(item.updatedAt),
    missingFields: item.missingFields || [],
  };
}

// Consume all pages for the existing client-side filters; never silently cap at 20/100.
export async function allPages(path, options = {}) {
  const items = [];
  for (let page = 0; ; page++) {
    const data = await request(
      `${path}${path.includes("?") ? "&" : "?"}page=${page}&size=100`,
      options,
    );
    items.push(...data.items);
    if (page + 1 >= data.totalPages) return items;
  }
}

async function versionsFor(id, platform, options) {
  return (
    await allPages(
      `/series/${id}/versions${platform ? `?platform=${encodeURIComponent(platform)}` : ""}`,
      options,
    )
  ).map(versionView);
}

async function listSeries(options) {
  const records = await allPages("/series", options);
  const result = [];
  // Bound fan-out until the backend supplies version counts and search in the listing.
  for (let i = 0; i < records.length; i += 4) {
    result.push(
      ...(await Promise.all(
        records
          .slice(i, i + 4)
          .map(async (s) => seriesView(s, await versionsFor(s.id, null, options))),
      )),
    );
  }
  return result;
}

export async function imageBlob(image) {
  if (image instanceof Blob) return image;
  if (!/^data:image\/(png|jpeg);base64,/.test(image.url))
    throw new Error(translate(getLocale(), "error.invalidImage"));
  const [header, encoded] = image.url.split(",");
  return new Blob([Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))], {
    type: header.slice(5, header.indexOf(";")),
  });
}

export async function uploadScreenshot(versionId, image, caption) {
  const body = new FormData();
  body.append("image", await imageBlob(image), image.name || "screenshot.png");
  if (caption) body.append("caption", caption);
  return request(`/versions/${versionId}/screenshots`, { method: "POST", body });
}

export async function backendApi(path, options = {}) {
  const method = options.method || "GET";
  const parsed = new URL(path, "http://local");
  const pathname = parsed.pathname;
  const search = parsed.search;

  if (/^\/auth\/(register|login|me|logout)$/.test(pathname)) {
    const data = await request(path, options);
    return data?.user ? { ...data, user: normalizeUser(data.user) } : data;
  }

  if (pathname === "/series" && method === "GET") return listSeries(options);

  if (pathname === "/series" && method === "POST") {
    const form = options.body;
    const body = new FormData();
    body.append(
      "metadata",
      new Blob(
        [
          JSON.stringify({
            name: form.name,
            description: form.description,
            category: categoryCodes[form.category],
            platforms: form.platforms.map((p) => platformCodes[p]),
          }),
        ],
        { type: "application/json" },
      ),
    );
    if (form.images?.[0])
      body.append("icon", await imageBlob(form.images[0]), form.images[0].name || "icon.png");
    const data = await request(pathname, { method, body });
    return seriesView(data.series);
  }

  const seriesMatch = pathname.match(/^\/series\/([^/]+)$/);
  if (seriesMatch && method === "GET") {
    const [{ series }, versions] = await Promise.all([
      request(pathname, options),
      versionsFor(seriesMatch[1], null, options),
    ]);
    return seriesView(series, versions);
  }
  if (seriesMatch && method === "DELETE") {
    return request(pathname, { ...options, method: "DELETE" });
  }

  const versionMatch = pathname.match(/^\/versions\/([^/]+)$/);
  const creatingVersion = pathname === "/versions" && method === "POST";
  if (creatingVersion || (versionMatch && method === "PATCH")) {
    const form = options.body;
    const body = {
      versionNumber: form.number,
      platform: platformCodes[form.platform],
      releaseDate: form.date || null,
      description: form.body || null,
      expectedUpdatedAt: method === "PATCH" ? form.expectedUpdatedAt : undefined,
    };
    if (method === "PATCH" && form.note?.trim()) body.note = form.note.trim();
    const data = await request(creatingVersion ? `/series/${form.seriesId}/versions` : pathname, {
      ...options,
      body,
    });
    return versionView(data.version);
  }

  if (versionMatch && method === "GET") {
    const data = await request(pathname, options);
    const [siblings, screenshots, contributorsData] = await Promise.all([
      versionsFor(data.version.seriesId, data.version.platform, options),
      allPages(`${pathname}/screenshots`, options),
      request(`${pathname}/contributors`, options).catch(() => ({ items: [], totalContributors: 0 })),
    ]);
    const contributors = normalizeContributors(contributorsData);
    return {
      ...versionView(data.version),
      expectedUpdatedAt: data.version.updatedAt,
      series: {
        ...data.series,
        iconImage: data.series.iconUrl,
        icon: data.series.name.slice(0, 2),
      },
      siblings,
      screenshots: screenshots.map((s) => ({
        ...s,
        url: s.imageUrl,
        name: s.caption || translate(getLocale(), "versionDetail.defaultScreenshotName"),
      })),
      contributors: contributors.items,
      totalContributors: contributors.totalContributors,
      commentCount: data.version.commentCount ?? 0,
    };
  }
  if (versionMatch && method === "DELETE") {
    return request(pathname, { ...options, method: "DELETE" });
  }

  const contributorsMatch = pathname.match(/^\/versions\/([^/]+)\/contributors$/);
  if (contributorsMatch && method === "GET") {
    return normalizeContributors(await request(pathname, options));
  }

  const revisionsMatch = pathname.match(/^\/versions\/([^/]+)\/revisions$/);
  if (revisionsMatch && method === "GET") {
    const items = await allPages(pathname, options);
    return items.map(normalizeRevision);
  }

  const commentsMatch = pathname.match(/^\/versions\/([^/]+)\/comments$/);
  if (commentsMatch && method === "GET") {
    const sort = parsed.searchParams.get("sort") || "OLDEST";
    const page = parsed.searchParams.get("page") || "0";
    const size = parsed.searchParams.get("size") || "20";
    const data = await request(
      `${pathname}?sort=${encodeURIComponent(sort)}&page=${encodeURIComponent(page)}&size=${encodeURIComponent(size)}`,
      options,
    );
    return normalizeCommentPage(data);
  }
  if (commentsMatch && method === "POST") {
    const form = options.body || {};
    const data = await request(pathname, {
      ...options,
      method: "POST",
      body: {
        content: form.content ?? form.body ?? "",
        parentId: form.parentId || null,
      },
    });
    return normalizeComment(data.comment || data);
  }

  const repliesMatch = pathname.match(/^\/comments\/([^/]+)\/replies$/);
  if (repliesMatch && method === "GET") {
    const page = parsed.searchParams.get("page") || "0";
    const size = parsed.searchParams.get("size") || "20";
    const data = await request(
      `${pathname}?page=${encodeURIComponent(page)}&size=${encodeURIComponent(size)}`,
      options,
    );
    return normalizeCommentPage(data);
  }

  const commentDeleteMatch = pathname.match(/^\/comments\/([^/]+)$/);
  if (commentDeleteMatch && method === "DELETE") {
    return request(pathname, { ...options, method: "DELETE" });
  }

  if (pathname === "/profile" && method === "GET") {
    const { user: me } = await request("/auth/me", options);
    const [publicData, versionsRes, seriesRes, draftsRes] = await Promise.all([
      request(`/users/${me.id}`, options),
      request("/me/contributions?type=VERSION&page=0&size=20", options),
      request("/me/contributions?type=SERIES&page=0&size=20", options),
      request("/me/drafts?target=ALL&page=0&size=20", options),
    ]);
    const user = normalizeUser({ ...publicData.user, email: me.email });
    const stats = publicData.stats || {};
    const entriesPage = normalizeContributionPage(versionsRes);
    const seriesPage = normalizeContributionPage(seriesRes);
    const drafts = (draftsRes.items || []).map(normalizeDraftItem);
    return {
      ...user,
      stats,
      entries: entriesPage.items,
      entriesTotal: entriesPage.totalElements,
      entriesTotalPages: entriesPage.totalPages,
      series: seriesPage.items,
      seriesTotal: seriesPage.totalElements,
      seriesTotalPages: seriesPage.totalPages,
      drafts,
      draftsTotal: draftsRes.totalElements ?? drafts.length,
      savedCount: (stats.favoriteSeries || 0) + (stats.favoriteVersions || 0),
    };
  }

  if (pathname === "/profile" && method === "PATCH") {
    const form = options.body || {};
    const body = {};
    if (Object.hasOwn(form, "displayName")) {
      body.displayName = form.displayName?.trim() ? form.displayName.trim() : null;
    }
    if (Object.hasOwn(form, "bio")) {
      body.bio = form.bio?.trim() ? form.bio.trim() : null;
    }
    const data = await request("/me/profile", {
      ...options,
      method: "PATCH",
      body,
    });
    return normalizeUser(data.user);
  }

  if (pathname === "/profile/avatar" && method === "POST") {
    const file = options.body?.file || options.body;
    const body = new FormData();
    body.append("image", await imageBlob(file), file?.name || "avatar.png");
    const data = await request("/me/avatar", { method: "POST", body });
    return normalizeUser(data.user, { cacheBust: true });
  }

  if (pathname === "/profile/avatar" && method === "DELETE") {
    return request("/me/avatar", { ...options, method: "DELETE" });
  }

  if (pathname === "/me/contributions" && method === "GET") {
    return normalizeContributionPage(await request(`${pathname}${search}`, options));
  }

  const publicContributionsMatch = pathname.match(/^\/contributors\/([^/]+)\/contributions$/);
  if (publicContributionsMatch && method === "GET") {
    const userId = publicContributionsMatch[1];
    return normalizeContributionPage(
      await request(`/users/${encodeURIComponent(userId)}/contributions${search}`, options),
    );
  }

  const publicProfileMatch = pathname.match(/^\/contributors\/([^/]+)$/);
  if (publicProfileMatch && method === "GET") {
    const userId = publicProfileMatch[1];
    if (!UUID_PATTERN.test(userId)) {
      throw Object.assign(new Error(translate(getLocale(), "profile.userNotFound")), {
        status: 404,
        code: "USER_NOT_FOUND",
      });
    }
    const publicData = await request(`/users/${encodeURIComponent(userId)}`, options);
    const [versionsRes, seriesRes, commentsRes] = await Promise.all([
      request(`/users/${encodeURIComponent(userId)}/contributions?type=VERSION&page=0&size=20`, options),
      request(`/users/${encodeURIComponent(userId)}/contributions?type=SERIES&page=0&size=20`, options),
      request(
        `/users/${encodeURIComponent(userId)}/contributions?type=COMMENT&page=0&size=20`,
        options,
      ).catch(() => ({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })),
    ]);
    const user = normalizeUser(publicData.user);
    const entriesPage = normalizeContributionPage(versionsRes);
    const seriesPage = normalizeContributionPage(seriesRes);
    const commentsPage = normalizeContributionPage(commentsRes);
    return {
      ...user,
      stats: publicData.stats || {},
      entries: entriesPage.items,
      entriesTotal: entriesPage.totalElements,
      entriesTotalPages: entriesPage.totalPages,
      series: seriesPage.items,
      seriesTotal: seriesPage.totalElements,
      seriesTotalPages: seriesPage.totalPages,
      comments: commentsPage.items,
      commentsTotal: commentsPage.totalElements,
      commentsTotalPages: commentsPage.totalPages,
    };
  }

  // Missing endpoints are documented in docs/backend-integration.md and have no UI entry.
  throw Object.assign(new Error(translate(getLocale(), "error.unavailable")), { status: 501 });
}
