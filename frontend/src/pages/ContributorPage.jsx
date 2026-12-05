import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Tabs } from "radix-ui";
import { useResource } from "../lib/useResource";
import { api } from "../lib/api";
import { useAuth } from "../components/AuthContext";
import { ResourceState, Empty, ErrorMessage } from "../components/Feedback";
import UserAvatar from "../components/UserAvatar";
import { useI18n } from "../components/I18nContext";

function dedupeById(list) {
  const seen = new Set();
  return list.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export default function ContributorPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { locale, t, tCategory, tPlatform, localizeProfile, localizeSeries, localizeError } =
    useI18n();
  const resource = useResource(`/contributors/${id}`);
  const [tab, setTab] = useState("versions");
  const [share, setShare] = useState("");
  const [moreError, setMoreError] = useState("");
  const [loadingTab, setLoadingTab] = useState("");
  const [extra, setExtra] = useState({
    base: null,
    versions: { items: [], page: 0 },
    series: { items: [], page: 0 },
    comments: { items: [], page: 0 },
  });

  const raw = resource.data;
  const p = raw ? localizeProfile(raw) : null;
  const currentExtra =
    extra.base === raw
      ? extra
      : {
          base: raw,
          versions: { items: [], page: 0 },
          series: { items: [], page: 0 },
          comments: { items: [], page: 0 },
        };

  const entries = p ? dedupeById([...(p.entries || []), ...currentExtra.versions.items]) : [];
  const series = p ? dedupeById([...(p.series || []), ...currentExtra.series.items]) : [];
  const comments = p ? dedupeById([...(p.comments || []), ...currentExtra.comments.items]) : [];

  const versionsCount = p?.stats?.publishedVersions ?? p?.entriesTotal ?? entries.length;
  const editsCount = p?.stats?.edits ?? entries.length;
  const seriesCount = p?.stats?.createdSeries ?? p?.seriesTotal ?? series.length;
  const commentsCount = p?.stats?.comments ?? p?.commentsTotal ?? comments.length;
  const isSelf = !!(user && p && user.id === p.id);

  async function copyLink() {
    const url = `${window.location.origin}/contributors/${p.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setShare(t("profile.copied"));
    } catch {
      setShare(t("profile.copyFallback", { url }));
    }
  }

  async function loadMore(kind) {
    const typeParam = kind === "versions" ? "VERSION" : kind === "series" ? "SERIES" : "COMMENT";
    const totalPages =
      kind === "versions"
        ? (p?.entriesTotalPages ?? 1)
        : kind === "series"
          ? (p?.seriesTotalPages ?? 1)
          : (p?.commentsTotalPages ?? 1);
    const nextPage = currentExtra[kind].page + 1;
    if (loadingTab || nextPage >= totalPages) return;
    setLoadingTab(kind);
    setMoreError("");
    try {
      const data = await api(
        `/contributors/${id}/contributions?type=${typeParam}&page=${nextPage}&size=20`,
      );
      setExtra((prev) => {
        const baseState =
          prev.base === raw
            ? prev
            : {
                base: raw,
                versions: { items: [], page: 0 },
                series: { items: [], page: 0 },
                comments: { items: [], page: 0 },
              };
        return {
          ...baseState,
          [kind]: {
            page: nextPage,
            items: dedupeById([...baseState[kind].items, ...(data.items || [])]),
          },
        };
      });
    } catch (e) {
      setMoreError(localizeError(e.message));
    } finally {
      setLoadingTab("");
    }
  }

  return (
    <div className="page">
      <ResourceState resource={resource}>
        {p && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="eyebrow">{t("contributor.eyebrow")}</p>
              <div className="flex flex-wrap items-center gap-3">
                {isSelf && (
                  <Link to="/profile" className="text-link text-sm">
                    {t("contributor.backToMyProfile")}
                  </Link>
                )}
                <button type="button" className="button border-ink" onClick={copyLink}>
                  {t("contributor.copyLink")}
                </button>
              </div>
            </div>
            {share && (
              <p role="status" className="mt-3 text-right text-vermilion">
                {share}
              </p>
            )}

            <div className="my-8 flex flex-wrap items-center gap-7">
              <UserAvatar name={p.displayName} avatarUrl={p.avatarUrl} size="lg" />
              <div className="min-w-0 flex-1">
                <h1 className="break-words text-5xl font-bold">{p.displayName}</h1>
                <p className="muted mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs">
                  <span>@{p.handle}</span>
                  {p.joinedAt && (
                    <>
                      <span>·</span>
                      <span>{t("profile.joinedOn", { date: p.joinedAt })}</span>
                    </>
                  )}
                  {p.location && (
                    <>
                      <span>·</span>
                      <span>{p.location}</span>
                    </>
                  )}
                  {p.website && (
                    <>
                      <span>·</span>
                      <a
                        href={/^https?:\/\//.test(p.website) ? p.website : undefined}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:text-vermilion"
                      >
                        {p.website.replace(/^https?:\/\//, "")} ↗
                      </a>
                    </>
                  )}
                </p>
              </div>
            </div>

            {p.bio && (
              <p className="mb-8 max-w-3xl whitespace-pre-wrap break-words text-lg">{p.bio}</p>
            )}

            <div className="my-8 grid grid-cols-2 gap-y-5 border-y border-ink py-6 md:grid-cols-4">
              {[
                [versionsCount, t("contributor.tabVersions"), "VERSIONS"],
                [editsCount, t("profile.statContributions"), "EDITS"],
                [seriesCount, t("contributor.tabSeries"), "SERIES"],
                [commentsCount, t("profile.statComments"), "COMMENTS"],
              ].map(([n, label, enTag]) => (
                <div className="border-r border-line px-5 last:border-0" key={enTag}>
                  <p className="font-serif text-4xl font-bold">{String(n).padStart(2, "0")}</p>
                  <p className="mt-2 flex flex-wrap items-baseline gap-x-2 font-mono text-sm leading-6 text-muted">
                    <span>{label}</span>
                    {locale === "zh" && <span className="text-xs tracking-wide">/ {enTag}</span>}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid gap-10 lg:grid-cols-[2.4fr_1fr]">
              <section>
                <h2 className="mb-4 text-3xl font-bold">{t("contributor.publicContributions")}</h2>
                <Tabs.Root value={tab} onValueChange={setTab}>
                  <Tabs.List className="mb-5 flex flex-wrap gap-4 border-b border-ink pb-3 text-sm">
                    {[
                      ["versions", t("contributor.tabVersions"), versionsCount],
                      ["series", t("contributor.tabSeries"), seriesCount],
                      ["comments", t("contributor.tabComments"), commentsCount],
                    ].map(([value, label, count]) => (
                      <Tabs.Trigger
                        key={value}
                        value={value}
                        className="font-mono text-muted transition-colors data-[state=active]:font-bold data-[state=active]:text-vermilion"
                      >
                        {label} {String(count).padStart(2, "0")}
                      </Tabs.Trigger>
                    ))}
                  </Tabs.List>

                  <ErrorMessage>{moreError}</ErrorMessage>

                  <Tabs.Content value="versions">
                    {entries.length ? (
                      <>
                        {entries.map((v) => (
                          <Link
                            className="flex flex-wrap items-baseline justify-between gap-3 border-b border-line py-5 hover:text-vermilion"
                            key={v.id}
                            to={`/versions/${v.id}`}
                          >
                            <div>
                              <span className="font-serif text-xl">
                                {v.seriesName} {v.number} ↗
                              </span>
                              <p className="muted mt-1 text-xs">
                                {v.platform && tPlatform(v.platform)}
                                {v.role &&
                                  ` · ${
                                    v.role === "EDITOR"
                                      ? t("profile.roleEditor")
                                      : t("profile.roleCreator")
                                  }`}
                              </p>
                            </div>
                            <span className="font-mono text-xs text-muted">{v.date}</span>
                          </Link>
                        ))}
                        {currentExtra.versions.page + 1 < (p.entriesTotalPages ?? 1) && (
                          <button
                            type="button"
                            disabled={loadingTab === "versions"}
                            onClick={() => loadMore("versions")}
                            className="button mt-5"
                          >
                            {loadingTab === "versions"
                              ? t("profile.loadingMore")
                              : t("profile.loadMore")}
                          </button>
                        )}
                      </>
                    ) : (
                      <Empty>{t("contributor.emptyEntries")}</Empty>
                    )}
                  </Tabs.Content>

                  <Tabs.Content value="series">
                    {series.length ? (
                      <>
                        <div className="grid gap-5 sm:grid-cols-2">
                          {series.map(localizeSeries).map((s) => (
                            <Link
                              key={s.id}
                              to={`/series/${s.id}`}
                              className="border border-line bg-card p-6 transition-colors hover:border-ink"
                            >
                              <h3 className="text-2xl">{s.name}</h3>
                              <p className="muted mt-3">
                                {tCategory(s.category)} ·{" "}
                                {t("home.versionsCount", { count: s.count })} ↗
                              </p>
                            </Link>
                          ))}
                        </div>
                        {currentExtra.series.page + 1 < (p.seriesTotalPages ?? 1) && (
                          <button
                            type="button"
                            disabled={loadingTab === "series"}
                            onClick={() => loadMore("series")}
                            className="button mt-5"
                          >
                            {loadingTab === "series"
                              ? t("profile.loadingMore")
                              : t("profile.loadMore")}
                          </button>
                        )}
                      </>
                    ) : (
                      <Empty>{t("contributor.emptySeries")}</Empty>
                    )}
                  </Tabs.Content>

                  <Tabs.Content value="comments">
                    {comments.length ? (
                      <>
                        {comments.map((c) => (
                          <Link
                            key={c.id}
                            to={`/versions/${c.versionId}`}
                            className="block border-b border-line py-5 hover:text-vermilion"
                          >
                            <p className="mb-2 flex flex-wrap justify-between gap-2 text-xs text-muted">
                              <span>
                                {c.seriesName} {c.versionNumber}
                                {c.platform ? ` · ${tPlatform(c.platform)}` : ""}
                              </span>
                              <time>{c.date}</time>
                            </p>
                            <p className="whitespace-pre-wrap break-words text-ink">{c.body}</p>
                          </Link>
                        ))}
                        {currentExtra.comments.page + 1 < (p.commentsTotalPages ?? 1) && (
                          <button
                            type="button"
                            disabled={loadingTab === "comments"}
                            onClick={() => loadMore("comments")}
                            className="button mt-5"
                          >
                            {loadingTab === "comments"
                              ? t("profile.loadingMore")
                              : t("profile.loadMore")}
                          </button>
                        )}
                      </>
                    ) : (
                      <Empty>{t("contributor.emptyComments")}</Empty>
                    )}
                  </Tabs.Content>
                </Tabs.Root>
              </section>

              <aside>
                <div className="border border-line bg-wash p-6">
                  <h3 className="mb-3 text-xl font-bold">{t("contributor.noticeTitle")}</h3>
                  <p className="muted mb-5 text-sm leading-6">{t("contributor.noticeLead")}</p>
                  <p className="mb-2 text-sm font-bold">{t("contributor.noticeSubheading")}</p>
                  <p className="muted mb-6 text-sm leading-6">{t("contributor.noticePrivacy")}</p>
                  <p className="border-t border-line pt-5 font-serif text-xl leading-relaxed">
                    {t("contributor.noticeQuote")}
                  </p>
                </div>
              </aside>
            </div>
          </>
        )}
      </ResourceState>
    </div>
  );
}
