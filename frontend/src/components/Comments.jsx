import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useResource } from "../lib/useResource";
import { api } from "../lib/api";
import { useAuth } from "./AuthContext";
import { useI18n } from "./I18nContext";
import { ErrorMessage, ResourceState, Empty } from "./Feedback";
import UserAvatar from "./UserAvatar";

const MAX_COMMENT_LENGTH = 1000;
const PAGE_SIZE = 20;

function normalizePageData(data) {
  if (Array.isArray(data)) {
    const roots = data
      .filter((c) => !c.parentId)
      .map((root) => {
        const replies = data.filter((r) => r.parentId === root.id);
        return { ...root, replyCount: replies.length, replies };
      });
    return {
      items: roots,
      page: 0,
      size: roots.length || PAGE_SIZE,
      totalElements: roots.length,
      totalPages: 1,
      totalComments: data.length,
    };
  }
  return {
    items: data?.items || [],
    page: data?.page ?? 0,
    size: data?.size ?? PAGE_SIZE,
    totalElements: data?.totalElements ?? 0,
    totalPages: data?.totalPages ?? 0,
    totalComments: data?.totalComments ?? 0,
  };
}

function dedupeById(list) {
  const seen = new Set();
  return list.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

function AuthorHeader({ author, authorId, avatarUrl, date }) {
  return (
    <div className="mb-2 flex items-center gap-2 text-xs text-muted">
      <UserAvatar name={author} avatarUrl={avatarUrl} size="xs" />
      {authorId ? (
        <Link to={`/contributors/${authorId}`} className="font-medium text-ink hover:text-vermilion">
          {author}
        </Link>
      ) : (
        <span className="font-medium text-ink">{author}</span>
      )}
      <span>·</span>
      <time>{date}</time>
    </div>
  );
}

export default function Comments({ versionId }) {
  const { t, localizeComment, localizeError } = useI18n();
  const { user, requireAuth } = useAuth();
  const inputRef = useRef(null);

  const [sort, setSort] = useState("OLDEST");
  const resource = useResource(
    `/versions/${versionId}/comments?sort=${sort}&page=0&size=${PAGE_SIZE}`,
  );
  const [extraState, setExtraState] = useState({ base: null, items: [], page: 0 });
  const [loadingMore, setLoadingMore] = useState(false);

  const [body, setBody] = useState("");
  const [reply, setReply] = useState(null);
  const [expanded, setExpanded] = useState([]);
  const [extraReplies, setExtraReplies] = useState({ base: null, byParent: {} });
  const [loadingRepliesId, setLoadingRepliesId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const firstPage = resource.data ? normalizePageData(resource.data) : null;
  const activeExtra =
    extraState.base === resource.data ? extraState : { base: resource.data, items: [], page: 0 };
  const activeReplies = extraReplies.base === resource.data ? extraReplies.byParent : {};
  const allRoots = firstPage ? dedupeById([...firstPage.items, ...activeExtra.items]) : [];
  const totalComments = firstPage?.totalComments ?? 0;
  const totalPages = firstPage?.totalPages ?? 0;
  const currentPage = activeExtra.page;

  async function loadMore() {
    if (loadingMore || currentPage + 1 >= totalPages) return;
    setLoadingMore(true);
    setError("");
    try {
      const nextPage = currentPage + 1;
      const raw = await api(
        `/versions/${versionId}/comments?sort=${sort}&page=${nextPage}&size=${PAGE_SIZE}`,
      );
      const normalized = normalizePageData(raw);
      setExtraState((prev) => ({
        base: resource.data,
        page: nextPage,
        items: dedupeById([
          ...(prev.base === resource.data ? prev.items : []),
          ...normalized.items,
        ]),
      }));
    } catch (e) {
      setError(localizeError(e.message));
    } finally {
      setLoadingMore(false);
    }
  }

  async function loadAllReplies(commentId) {
    setLoadingRepliesId(commentId);
    setError("");
    try {
      const all = [];
      for (let p = 0; ; p++) {
        const raw = await api(`/comments/${commentId}/replies?page=${p}&size=50`);
        const normalized = normalizePageData(raw);
        all.push(...normalized.items);
        if (p + 1 >= normalized.totalPages) break;
      }
      setExtraReplies((prev) => ({
        base: resource.data,
        byParent: {
          ...(prev.base === resource.data ? prev.byParent : {}),
          [commentId]: dedupeById(all),
        },
      }));
    } catch (e) {
      setError(localizeError(e.message));
    } finally {
      setLoadingRepliesId(null);
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (!requireAuth()) return;
    const trimmed = body.trim();
    if (!trimmed) {
      setError(t("comments.emptyError"));
      return;
    }
    if (trimmed.length > MAX_COMMENT_LENGTH) {
      setError(t("comments.tooLongError", { max: MAX_COMMENT_LENGTH }));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api(`/versions/${versionId}/comments`, {
        method: "POST",
        body: { body: trimmed, parentId: reply?.id || null },
      });
      if (reply) {
        setExpanded((prev) => (prev.includes(reply.id) ? prev : [...prev, reply.id]));
      }
      setReply(null);
      setBody("");
      resource.reload();
    } catch (e) {
      setError(localizeError(e.message));
    } finally {
      setBusy(false);
    }
  }

  async function removeComment(commentId) {
    setDeletingId(commentId);
    setError("");
    try {
      await api(`/comments/${commentId}`, { method: "DELETE" });
      setConfirmDeleteId(null);
      if (reply?.id === commentId) setReply(null);
      resource.reload();
    } catch (e) {
      setError(localizeError(e.message));
    } finally {
      setDeletingId(null);
    }
  }

  const roots = allRoots.map(localizeComment);
  const canDelete = (comment) => !!(user && comment.authorId && user.id === comment.authorId);

  return (
    <section className="mt-10" aria-labelledby="version-comments-heading">
      <div className="section-title justify-between">
        <h2 id="version-comments-heading" className="flex items-center gap-3 text-2xl">
          <span className="eyebrow">03</span>
          {t("comments.heading", { count: totalComments })}
        </h2>
        <div
          className="flex items-center gap-2 font-mono text-xs"
          role="group"
          aria-label={t("comments.sortAria")}
        >
          {[
            ["OLDEST", t("comments.sortOldest")],
            ["NEWEST", t("comments.sortNewest")],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={sort === value}
              onClick={() => setSort(value)}
              className={`border px-2.5 py-1 transition-colors ${
                sort === value
                  ? "border-ink bg-ink text-card"
                  : "border-line text-muted hover:border-ink hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={submit} className="mb-6 border border-line bg-card/50 p-4">
        {reply && (
          <p className="mb-2 text-sm text-vermilion">
            {t("comments.replyingTo", { author: reply.author })}
            <button type="button" className="ml-4 underline" onClick={() => setReply(null)}>
              {t("comments.cancelReply")}
            </button>
          </p>
        )}
        <textarea
          ref={inputRef}
          aria-label={t("comments.ariaLabel")}
          className="min-h-20 w-full resize-y bg-transparent p-1 placeholder:text-muted"
          maxLength={MAX_COMMENT_LENGTH}
          placeholder={t("comments.placeholder")}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <ErrorMessage>{error}</ErrorMessage>
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="font-mono text-xs text-muted">
            {t("comments.charCount", { current: body.length, max: MAX_COMMENT_LENGTH })}
          </span>
          <button className="button button-dark" disabled={busy}>
            {busy ? t("comments.submitting") : t("comments.submit")}
          </button>
        </div>
      </form>

      <ResourceState resource={resource}>
        {roots.length === 0 && <Empty>{t("comments.empty")}</Empty>}
        {roots.map((c) => {
          const loadedReplies = (activeReplies[c.id] || c.replies || []).map(localizeComment);
          const replyTotal = Math.max(c.replyCount || 0, loadedReplies.length);
          const remainingReplies = Math.max(0, replyTotal - loadedReplies.length);
          const isExpanded = expanded.includes(c.id);

          return (
            <article key={c.id} className="border-b border-line py-6">
              <AuthorHeader
                author={c.author}
                authorId={c.authorId}
                avatarUrl={c.authorAvatarUrl}
                date={c.date}
              />
              <p className="whitespace-pre-wrap break-words">{c.body}</p>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-vermilion">
                <button
                  type="button"
                  onClick={() => {
                    if (requireAuth()) {
                      setReply(c);
                      inputRef.current?.focus();
                    }
                  }}
                >
                  {t("comments.reply")}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setExpanded(
                      isExpanded ? expanded.filter((x) => x !== c.id) : [...expanded, c.id],
                    )
                  }
                >
                  {isExpanded ? t("comments.hideReplies") : t("comments.showReplies")} ·{" "}
                  {replyTotal}
                </button>
                {canDelete(c) &&
                  (confirmDeleteId === c.id ? (
                    <span className="inline-flex items-center gap-2 text-ink">
                      <button
                        type="button"
                        disabled={deletingId === c.id}
                        className="text-vermilion underline"
                        onClick={() => removeComment(c.id)}
                      >
                        {t("comments.confirmDelete")}
                      </button>
                      <button
                        type="button"
                        className="text-muted underline"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        {t("comments.cancelDelete")}
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="text-muted hover:text-vermilion"
                      onClick={() => setConfirmDeleteId(c.id)}
                    >
                      {t("comments.delete")}
                    </button>
                  ))}
              </div>
              {isExpanded && (
                <div className="mt-4 border-l border-line pl-5">
                  {loadedReplies.length ? (
                    <>
                      {loadedReplies.map((r) => (
                        <div key={r.id} className="my-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <AuthorHeader
                              author={r.author}
                              authorId={r.authorId}
                              avatarUrl={r.authorAvatarUrl}
                              date={r.date}
                            />
                            {canDelete(r) &&
                              (confirmDeleteId === r.id ? (
                                <span className="inline-flex items-center gap-2 text-xs">
                                  <button
                                    type="button"
                                    disabled={deletingId === r.id}
                                    className="text-vermilion underline"
                                    onClick={() => removeComment(r.id)}
                                  >
                                    {t("comments.confirmDelete")}
                                  </button>
                                  <button
                                    type="button"
                                    className="text-muted underline"
                                    onClick={() => setConfirmDeleteId(null)}
                                  >
                                    {t("comments.cancelDelete")}
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className="text-xs text-muted hover:text-vermilion"
                                  onClick={() => setConfirmDeleteId(r.id)}
                                >
                                  {t("comments.delete")}
                                </button>
                              ))}
                          </div>
                          <p className="whitespace-pre-wrap break-words">{r.body}</p>
                        </div>
                      ))}
                      {remainingReplies > 0 && (
                        <button
                          type="button"
                          disabled={loadingRepliesId === c.id}
                          className="mt-2 text-xs text-vermilion underline"
                          onClick={() => loadAllReplies(c.id)}
                        >
                          {loadingRepliesId === c.id
                            ? t("comments.loadingReplies")
                            : t("comments.loadMoreReplies", { remaining: remainingReplies })}
                        </button>
                      )}
                    </>
                  ) : (
                    <p className="muted">{t("comments.noReplies")}</p>
                  )}
                </div>
              )}
            </article>
          );
        })}
        {currentPage + 1 < totalPages && (
          <button
            type="button"
            disabled={loadingMore}
            className="button mt-5"
            onClick={loadMore}
          >
            {loadingMore ? t("comments.loadingMore") : t("comments.loadMore")}
          </button>
        )}
      </ResourceState>
    </section>
  );
}
