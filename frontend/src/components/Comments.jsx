import { useRef, useState } from "react";
import { useResource } from "../lib/useResource";
import { api } from "../lib/api";
import { useAuth } from "./AuthContext";
import { useI18n } from "./I18nContext";
import { ErrorMessage, ResourceState, Empty } from "./Feedback";

export default function Comments({ versionId }) {
  const { t, localizeComment, localizeError } = useI18n();
  const resource = useResource(`/versions/${versionId}/comments`);
  const { requireAuth } = useAuth();
  const inputRef = useRef(null);
  const [body, setBody] = useState("");
  const [reply, setReply] = useState(null);
  const [expanded, setExpanded] = useState([]);
  const [limit, setLimit] = useState(3);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!requireAuth()) return;
    if (!body.trim()) {
      setError(t("comments.emptyError"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api(`/versions/${versionId}/comments`, {
        method: "POST",
        body: { body, parentId: reply?.id },
      });
      if (reply) setExpanded([...expanded, reply.id]);
      setReply(null);
      setBody("");
      resource.reload();
    } catch (e) {
      setError(localizeError(e.message));
    } finally {
      setBusy(false);
    }
  }

  const items = (resource.data || []).map(localizeComment);
  const roots = items.filter((c) => !c.parentId);

  return (
    <section className="mt-10">
      <h2 className="section-title">
        <span className="eyebrow">03</span>
        {t("comments.heading", { count: items.length })}
      </h2>
      <form onSubmit={submit} className="mb-6 border border-line p-4">
        {reply && (
          <p className="mb-2 text-vermilion">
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
          maxLength={3000}
          placeholder={t("comments.placeholder")}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <ErrorMessage>{error}</ErrorMessage>
        <div className="text-right">
          <button className="button button-dark" disabled={busy}>
            {busy ? t("comments.submitting") : t("comments.submit")}
          </button>
        </div>
      </form>
      <ResourceState resource={resource}>
        {roots.length === 0 && <Empty>{t("comments.empty")}</Empty>}
        {roots.slice(0, limit).map((c) => {
          const replies = items.filter((r) => r.parentId === c.id);
          return (
            <article key={c.id} className="border-b border-line py-6">
              <p className="mb-3 text-xs text-muted">
                {c.author} · {c.date}
              </p>
              <p className="whitespace-pre-wrap break-words">{c.body}</p>
              <div className="mt-3 flex gap-4 text-xs text-vermilion">
                <button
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
                  onClick={() =>
                    setExpanded(
                      expanded.includes(c.id)
                        ? expanded.filter((x) => x !== c.id)
                        : [...expanded, c.id],
                    )
                  }
                >
                  {expanded.includes(c.id) ? t("comments.hideReplies") : t("comments.showReplies")}{" "}
                  · {replies.length}
                </button>
              </div>
              {expanded.includes(c.id) && (
                <div className="mt-4 border-l border-line pl-5">
                  {replies.length ? (
                    replies.map((r) => (
                      <div key={r.id} className="my-3">
                        <p className="text-xs text-muted">
                          {r.author} · {r.date}
                        </p>
                        <p className="whitespace-pre-wrap break-words">{r.body}</p>
                      </div>
                    ))
                  ) : (
                    <p className="muted">{t("comments.noReplies")}</p>
                  )}
                </div>
              )}
            </article>
          );
        })}
        {roots.length > limit && (
          <button className="button mt-5" onClick={() => setLimit(limit + 3)}>
            {t("comments.loadMore")}
          </button>
        )}
      </ResourceState>
    </section>
  );
}
