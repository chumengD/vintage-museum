import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertDialog } from "radix-ui";
import { useResource } from "../lib/useResource";
import { api } from "../lib/api";
import { ResourceState, Empty, ErrorMessage } from "../components/Feedback";
import Modal from "../components/Modal";
import ProfileEditor from "../components/ProfileEditor";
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

export default function ProfilePage() {
  const { locale, t, tCategory, tPlatform, localizeProfile, localizeSeries, localizeDraft, localizeError } =
    useI18n();
  const resource = useResource("/profile");
  const [editing, setEditing] = useState(false);
  const [avatarChanged, setAvatarChanged] = useState(false);
  const [share, setShare] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [extraEntries, setExtraEntries] = useState({ baseId: null, items: [], page: 0 });
  const [loadingMoreEntries, setLoadingMoreEntries] = useState(false);
  const [extraSeries, setExtraSeries] = useState({ baseId: null, items: [], page: 0 });
  const [loadingMoreSeries, setLoadingMoreSeries] = useState(false);

  const raw = resource.data;
  const p = raw ? localizeProfile(raw) : null;

  const entries = p
    ? dedupeById([
        ...(p.entries || []),
        ...(extraEntries.baseId === raw ? extraEntries.items : []),
      ])
    : [];
  const entriesPage = extraEntries.baseId === raw ? extraEntries.page : 0;
  const entriesTotalPages = p?.entriesTotalPages ?? 1;

  const createdSeries = p
    ? dedupeById([
        ...(p.series || []),
        ...(extraSeries.baseId === raw ? extraSeries.items : []),
      ])
    : [];
  const seriesPage = extraSeries.baseId === raw ? extraSeries.page : 0;
  const seriesTotalPages = p?.seriesTotalPages ?? 1;

  async function copy() {
    const url = `${window.location.origin}/contributors/${p.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setShare(t("profile.copied"));
    } catch {
      setShare(t("profile.copyFallback", { url }));
    }
  }

  async function loadMoreEntries() {
    if (loadingMoreEntries || entriesPage + 1 >= entriesTotalPages) return;
    setLoadingMoreEntries(true);
    setActionError("");
    try {
      const nextPage = entriesPage + 1;
      const data = await api(`/me/contributions?type=VERSION&page=${nextPage}&size=20`);
      setExtraEntries((prev) => ({
        baseId: raw,
        page: nextPage,
        items: dedupeById([...(prev.baseId === raw ? prev.items : []), ...(data.items || [])]),
      }));
    } catch (e) {
      setActionError(localizeError(e.message));
    } finally {
      setLoadingMoreEntries(false);
    }
  }

  async function loadMoreSeries() {
    if (loadingMoreSeries || seriesPage + 1 >= seriesTotalPages) return;
    setLoadingMoreSeries(true);
    setActionError("");
    try {
      const nextPage = seriesPage + 1;
      const data = await api(`/me/contributions?type=SERIES&page=${nextPage}&size=20`);
      setExtraSeries((prev) => ({
        baseId: raw,
        page: nextPage,
        items: dedupeById([...(prev.baseId === raw ? prev.items : []), ...(data.items || [])]),
      }));
    } catch (e) {
      setActionError(localizeError(e.message));
    } finally {
      setLoadingMoreSeries(false);
    }
  }

  async function deleteVersion(versionId) {
    setBusyId(versionId);
    setActionError("");
    try {
      await api(`/versions/${versionId}`, { method: "DELETE" });
      resource.reload();
    } catch (e) {
      setActionError(localizeError(e.message));
    } finally {
      setBusyId(null);
    }
  }

  async function deleteSeries(seriesId) {
    setBusyId(seriesId);
    setActionError("");
    try {
      await api(`/series/${seriesId}`, { method: "DELETE" });
      resource.reload();
    } catch (e) {
      setActionError(localizeError(e.message));
    } finally {
      setBusyId(null);
    }
  }

  const statContributions = p?.stats?.edits ?? entries.length;
  const statVersions = p?.stats?.publishedVersions ?? entries.length;
  const statSeries = p?.stats?.createdSeries ?? createdSeries.length;
  const statSaved = p?.savedCount ?? 0;
  const statDrafts = p?.draftsTotal ?? p?.drafts?.length ?? 0;
  const memberCode = p?.id === "usr_demo" ? "NO. 0412" : `NO. ${(p?.id || "").slice(0, 8).toUpperCase()}`;

  return (
    <div className="page">
      <ResourceState resource={resource}>
        {p && (
          <>
            <div className="flex flex-wrap gap-8">
              <UserAvatar name={p.displayName} avatarUrl={p.avatarUrl} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="eyebrow flex flex-wrap items-center gap-3 text-muted">
                  <span>{t("profile.eyebrow")}</span>
                  <span className="text-vermilion">{memberCode}</span>
                </p>
                <div className="my-4 flex flex-wrap items-end gap-5">
                  <h1 className="break-words text-5xl font-black md:text-6xl">{p.displayName}</h1>
                  <span className="font-mono text-muted">@{p.handle}</span>
                </div>
                {p.bio && <p className="whitespace-pre-wrap break-words text-base">{p.bio}</p>}
                <p className="my-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-muted">
                  {p.joinedAt && <span>{t("profile.joinedOn", { date: p.joinedAt })}</span>}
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
                        {p.website.replace(/^https?:\/\//, "")}
                      </a>
                    </>
                  )}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-5">
                  <button className="button border-ink" onClick={() => setEditing(true)}>
                    {t("profile.editProfile")}
                  </button>
                  <button className="text-link" onClick={copy}>
                    {t("profile.shareProfile")}
                  </button>
                  <Link className="text-link" to={`/contributors/${p.id}`}>
                    {t("profile.viewPublicProfile")}
                  </Link>
                </div>
                {share && (
                  <p role="status" className="mt-3 text-vermilion">
                    {share}
                  </p>
                )}
              </div>
            </div>

            <div className="my-9 grid grid-cols-2 gap-y-5 border-y border-ink py-6 md:grid-cols-5">
              {[
                [statContributions, t("profile.statContributions"), "CONTRIBUTIONS"],
                [statVersions, t("profile.statVersions"), "VERSIONS"],
                [statSeries, t("profile.statSeries"), "SERIES"],
                [statSaved, t("profile.statSaved"), "SAVED"],
                [statDrafts, t("profile.statDrafts"), "DRAFTS"],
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

            <ErrorMessage>{actionError}</ErrorMessage>

            <div className="grid gap-10 lg:grid-cols-[3fr_1fr]">
              <section>
                <div className="mb-4 flex items-end justify-between">
                  <h2 className="text-2xl font-bold">
                    {t("profile.myEntries")}{" "}
                    {locale === "zh" && (
                      <span className="ml-3 font-mono text-xs font-normal tracking-widest text-muted">
                        MY ENTRIES
                      </span>
                    )}
                  </h2>
                  <Link className="text-link text-xs" to="/publish">
                    {t("profile.publishVersion")}
                  </Link>
                </div>
                <div className="border-t border-ink">
                  {entries.length ? (
                    entries.map((v) => {
                      const title = `${v.seriesName || v.seriesId} ${v.number}`.trim();
                      return (
                        <div
                          key={v.id}
                          className="flex flex-wrap items-center gap-3 border-b border-line py-4"
                        >
                          <span
                            className={`border px-2 text-xs ${
                              v.draft ? "border-vermilion text-vermilion" : "border-ink"
                            }`}
                          >
                            {v.draft ? t("profile.draftBadge") : t("profile.versionBadge")}
                          </span>
                          {v.role === "EDITOR" && (
                            <span className="border border-line px-2 text-xs text-muted">
                              {t("profile.roleEditor")}
                            </span>
                          )}
                          <Link
                            to={v.draft ? `/publish?draft=${v.id}` : `/versions/${v.id}`}
                            className="min-w-0 flex-1 truncate hover:text-vermilion"
                          >
                            {title} {t("profile.versionArchiveSuffix")}
                          </Link>
                          <span className="text-xs text-muted">
                            {v.platform && `${tPlatform(v.platform)} · `}
                            {v.date} · {v.draft ? t("profile.draftBadge") : t("profile.published")} ↗
                          </span>
                          <div className="flex items-center gap-3 text-xs">
                            <Link
                              to={v.draft ? `/publish?draft=${v.id}` : `/versions/${v.id}/edit`}
                              className="text-muted underline hover:text-vermilion"
                            >
                              {t("profile.editAction")}
                            </Link>
                            {v.role === "CREATOR" && (
                              <AlertDialog.Root>
                                <AlertDialog.Trigger
                                  type="button"
                                  disabled={busyId === v.id}
                                  className="text-muted underline hover:text-vermilion"
                                >
                                  {t("profile.deleteAction")}
                                </AlertDialog.Trigger>
                                <AlertDialog.Portal>
                                  <AlertDialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
                                  <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 border border-ink bg-card p-7">
                                    <AlertDialog.Title className="font-serif text-2xl">
                                      {t("profile.deleteVersionTitle")}
                                    </AlertDialog.Title>
                                    <AlertDialog.Description className="my-5 text-muted">
                                      {t("profile.deleteVersionDesc", { title })}
                                    </AlertDialog.Description>
                                    <div className="flex justify-end gap-3">
                                      <AlertDialog.Cancel className="button">
                                        {t("profile.cancelDelete")}
                                      </AlertDialog.Cancel>
                                      <AlertDialog.Action
                                        className="button button-red"
                                        onClick={() => deleteVersion(v.id)}
                                      >
                                        {t("profile.confirmDelete")}
                                      </AlertDialog.Action>
                                    </div>
                                  </AlertDialog.Content>
                                </AlertDialog.Portal>
                              </AlertDialog.Root>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <Empty>{t("profile.emptyEntries")}</Empty>
                  )}
                </div>
                {entriesPage + 1 < entriesTotalPages && (
                  <button
                    type="button"
                    disabled={loadingMoreEntries}
                    onClick={loadMoreEntries}
                    className="button mt-4"
                  >
                    {loadingMoreEntries ? t("profile.loadingMore") : t("profile.loadMore")}
                  </button>
                )}

                <div className="mb-4 mt-8 flex justify-between">
                  <h2 className="text-2xl font-bold">
                    {t("profile.draftsHeading")}{" "}
                    {locale === "zh" && (
                      <span className="ml-3 font-mono text-xs font-normal tracking-widest text-muted">
                        DRAFTS
                      </span>
                    )}
                  </h2>
                  <Link className="text-xs text-muted hover:text-vermilion" to="/drafts">
                    {t("profile.manageDrafts")}
                  </Link>
                </div>
                <div className="border-t border-ink">
                  {p.drafts?.length ? (
                    p.drafts.map(localizeDraft).map((d) => (
                      <Link
                        key={d.id}
                        to={`${d.type === "series" ? "/series/new" : "/publish"}?draft=${d.id}`}
                        className="flex flex-wrap items-center gap-4 border-b border-line py-4 hover:text-vermilion"
                      >
                        <span className="border border-vermilion px-2 text-xs text-vermilion">
                          {t("profile.draftBadge")}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{d.title}</span>
                        {d.updatedAt && <span className="text-xs text-muted">{d.updatedAt}</span>}
                        <span className="text-xs text-vermilion">{t("drafts.continueEdit")}</span>
                      </Link>
                    ))
                  ) : (
                    <Empty>{t("profile.emptyDrafts")}</Empty>
                  )}
                </div>
              </section>

              <aside className="lg:border-l lg:border-line lg:pl-7">
                <h2 className="mb-4 text-2xl font-bold">{t("profile.createdSeries")}</h2>
                {createdSeries.length ? (
                  <>
                    {createdSeries.map(localizeSeries).map((s, i) => (
                      <div key={s.id} className="mb-3 border border-line bg-card p-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <p className="eyebrow">{String(i + 1).padStart(2, "0")}</p>
                            {s.draft && (
                              <span className="border border-vermilion px-1.5 text-[11px] text-vermilion">
                                {t("profile.draftBadge")}
                              </span>
                            )}
                          </div>
                          {s.role === "CREATOR" && (
                            <AlertDialog.Root>
                              <AlertDialog.Trigger
                                type="button"
                                disabled={busyId === s.id}
                                className="text-xs text-muted underline hover:text-vermilion"
                              >
                                {t("profile.deleteAction")}
                              </AlertDialog.Trigger>
                              <AlertDialog.Portal>
                                <AlertDialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
                                <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 border border-ink bg-card p-7">
                                  <AlertDialog.Title className="font-serif text-2xl">
                                    {t("profile.deleteSeriesTitle")}
                                  </AlertDialog.Title>
                                  <AlertDialog.Description className="my-5 text-muted">
                                    {t("profile.deleteSeriesDesc", { title: s.name })}
                                  </AlertDialog.Description>
                                  <div className="flex justify-end gap-3">
                                    <AlertDialog.Cancel className="button">
                                      {t("profile.cancelDelete")}
                                    </AlertDialog.Cancel>
                                    <AlertDialog.Action
                                      className="button button-red"
                                      onClick={() => deleteSeries(s.id)}
                                    >
                                      {t("profile.confirmDelete")}
                                    </AlertDialog.Action>
                                  </div>
                                </AlertDialog.Content>
                              </AlertDialog.Portal>
                            </AlertDialog.Root>
                          )}
                        </div>
                        <Link
                          to={s.draft ? `/series/new?draft=${s.id}` : `/series/${s.id}`}
                          className="block hover:text-vermilion"
                        >
                          <h3 className="my-3 text-xl font-bold">{s.name}</h3>
                          <p className="text-xs text-muted">
                            {s.category ? `${tCategory(s.category)} · ` : ""}
                            {t("home.versionsCount", { count: s.count })}{" "}
                            <span className="float-right text-vermilion">↗</span>
                          </p>
                        </Link>
                      </div>
                    ))}
                    {seriesPage + 1 < seriesTotalPages && (
                      <button
                        type="button"
                        disabled={loadingMoreSeries}
                        onClick={loadMoreSeries}
                        className="button mt-2 w-full justify-center"
                      >
                        {loadingMoreSeries ? t("profile.loadingMore") : t("profile.loadMore")}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <p className="muted mb-4">{t("profile.emptySeries")}</p>
                    <Link className="button" to="/series/new">
                      {t("profile.createSeriesCta")}
                    </Link>
                  </>
                )}
              </aside>
            </div>

            <Modal
              open={editing}
              onOpenChange={(nextOpen) => {
                setEditing(nextOpen);
                if (!nextOpen && avatarChanged) {
                  setAvatarChanged(false);
                  resource.reload();
                }
              }}
              title={t("profile.editModalTitle")}
            >
              <ProfileEditor
                profile={raw}
                onAvatarChanged={() => setAvatarChanged(true)}
                onSaved={() => {
                  setAvatarChanged(false);
                  setEditing(false);
                  resource.reload();
                }}
              />
            </Modal>
          </>
        )}
      </ResourceState>
    </div>
  );
}
