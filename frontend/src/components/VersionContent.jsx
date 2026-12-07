import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertDialog } from "radix-ui";
import Markdown from "react-markdown";
import { api } from "../lib/api";
import { normalizeContributors } from "../lib/backend-api";
import SeriesIcon from "./SeriesIcon";
import FavoriteButton from "./FavoriteButton";
import Modal from "./Modal";
import BrowserExhibit from "./BrowserExhibit";
import Comments from "./Comments";
import UserAvatar from "./UserAvatar";
import { ErrorMessage } from "./Feedback";
import { demoMode } from "../lib/features";
import { useAuth } from "./AuthContext";
import { useI18n } from "./I18nContext";

function formatRevisionChange(t, change) {
  const fieldKey = `versionDetail.revisionField.${change.field}`;
  const translated = t(fieldKey);
  const fieldLabel = translated === fieldKey ? change.field : translated;
  const oldVal = change.oldValue;
  const newVal = change.newValue;
  let detail;
  if (oldVal == null && newVal != null) {
    detail = t("versionDetail.revisionAdded", { value: newVal });
  } else if (oldVal != null && newVal == null) {
    detail = t("versionDetail.revisionCleared", { value: oldVal });
  } else {
    detail = t("versionDetail.revisionChanged", {
      oldValue: oldVal ?? "—",
      newValue: newVal ?? "—",
    });
  }
  return { fieldLabel, detail };
}

export default function VersionContent({ version: rawVersion }) {
  const { t, tPlatform, localizeVersion, localizeAuthor, localizeError } = useI18n();
  const auth = useAuth();
  const user = auth?.user;
  const navigate = useNavigate();
  const v = localizeVersion(rawVersion);
  const [panel, setPanel] = useState(null);
  const [content, setContent] = useState(null);
  const [error, setError] = useState("");
  const [fetchedContributors, setFetchedContributors] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (rawVersion.contributors !== undefined) return;
    const controller = new AbortController();
    api(`/versions/${v.id}/contributors`, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setFetchedContributors({ versionId: v.id, ...normalizeContributors(data) });
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [v.id, rawVersion.contributors]);

  const contributorsState =
    fetchedContributors?.versionId === v.id
      ? fetchedContributors
      : rawVersion.contributors !== undefined
        ? normalizeContributors({
            items: rawVersion.contributors,
            totalContributors: rawVersion.totalContributors,
          })
        : { items: [], totalContributors: 0 };

  const screenshots = v.screenshots || [];
  const s = v.series;
  const siblings = [...(v.siblings || [])].sort((a, b) => a.date.localeCompare(b.date));
  const position = siblings.findIndex((item) => item.id === v.id);
  const previous = siblings[position - 1];
  const next = position >= 0 ? siblings[position + 1] : undefined;
  const platformLabel = tPlatform(v.platform);
  const contributors = contributorsState.items;
  const totalContributors = contributorsState.totalContributors || contributors.length;
  const isCreator = Boolean(
    user &&
      ((rawVersion.createdBy && rawVersion.createdBy === user.id) ||
        (rawVersion.owner && rawVersion.owner === user.id)),
  );
  const versionTitle = `${s.name === "Mozilla Firefox" ? "Firefox" : s.name} ${v.number}`.trim();

  async function handleDelete() {
    setDeleting(true);
    setDeleteError("");
    try {
      await api(`/versions/${v.id}`, { method: "DELETE" });
      navigate(`/series/${s.id}`);
    } catch (e) {
      setDeleteError(localizeError(e.message));
    } finally {
      setDeleting(false);
    }
  }

  async function show(type) {
    setPanel(type);
    setContent(null);
    setError("");
    try {
      const data = await api(`/versions/${v.id}/${type}`);
      if (type === "contributors") {
        const normalized = normalizeContributors(data);
        setFetchedContributors({ versionId: v.id, ...normalized });
        setContent(normalized.items);
      } else {
        setContent(data);
      }
    } catch (e) {
      setError(localizeError(e.message));
    }
  }

  return (
    <>
      <p className="muted mb-7">
        <Link to="/series">{t("seriesDetail.breadcrumbRoot")}</Link> /{" "}
        <Link to={`/series/${s.id}`}>{s.name}</Link> / {platformLabel} / {v.number}
      </p>
      <div className="flex flex-wrap items-center gap-6">
        <SeriesIcon series={v.iconImage ? { ...s, iconImage: v.iconImage } : s} large />
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{t("versionDetail.eyebrow", { id: v.id.slice(0, 12) })}</p>
          <h1 className="my-2 text-4xl md:text-5xl">
            {s.name === "Mozilla Firefox" ? "Firefox" : s.name} {v.number}
          </h1>
          <p className="muted">
            {v.date && t("versionDetail.releasedPrefix", { date: v.date })}
            {platformLabel}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <FavoriteButton
            itemKey={`version:${v.id}`}
            label={t("versionDetail.favoriteLabel")}
            initialSaved={rawVersion.favoritedByMe}
          />
          <Link className="button button-dark" to={`/versions/${v.id}/edit`}>
            {t("versionDetail.editButton")}
          </Link>
          {isCreator && (
            <AlertDialog.Root>
              <AlertDialog.Trigger
                type="button"
                disabled={deleting}
                className="button border-vermilion/60 text-vermilion hover:border-vermilion hover:bg-vermilion hover:text-card"
              >
                {t("versionDetail.deleteButton")}
              </AlertDialog.Trigger>
              <AlertDialog.Portal>
                <AlertDialog.Overlay className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-[2px]" />
                <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(460px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 border border-ink bg-card p-6 shadow-[8px_8px_0_#1e1d1825]">
                  <AlertDialog.Title className="font-serif text-2xl">
                    {t("profile.deleteVersionTitle")}
                  </AlertDialog.Title>
                  <AlertDialog.Description className="muted my-4">
                    {t("profile.deleteVersionDesc", { title: versionTitle })}
                  </AlertDialog.Description>
                  <div className="flex justify-end gap-3">
                    <AlertDialog.Cancel className="button">
                      {t("profile.keepItem")}
                    </AlertDialog.Cancel>
                    <AlertDialog.Action
                      className="button button-red"
                      disabled={deleting}
                      onClick={handleDelete}
                    >
                      {deleting ? t("profile.deleting") : t("profile.confirmDelete")}
                    </AlertDialog.Action>
                  </div>
                </AlertDialog.Content>
              </AlertDialog.Portal>
            </AlertDialog.Root>
          )}
        </div>
      </div>
      <ErrorMessage>{deleteError}</ErrorMessage>
      <div className="my-6 flex">
        <Link className="button" to={`/series/${s.id}`}>
          {t("versionDetail.backToSeries", { name: s.name })}
        </Link>
      </div>
      <div className="grid gap-8 lg:grid-cols-[2.2fr_1fr]">
        <article>
          {(screenshots.length > 0 || (demoMode && s.id === "firefox")) && (
            <section>
              <h2 className="section-title">
                <span className="eyebrow">01</span>
                {t("versionDetail.interfacesHeading")}
              </h2>
              <div className="my-8">
                {screenshots.length ? (
                  screenshots.map((img, i) => (
                    <figure key={i} className="mb-6">
                      <button
                        className="block w-full"
                        onClick={() => {
                          setPanel("image");
                          setContent(img);
                        }}
                        aria-label={t("versionDetail.zoomScreenshot", { index: i + 1 })}
                      >
                        <img
                          className="max-h-[550px] w-full border border-line object-contain"
                          src={img.url}
                          alt={img.name || v.caption}
                        />
                      </button>
                      {img.caption && <figcaption className="muted mt-2">{img.caption}</figcaption>}
                    </figure>
                  ))
                ) : (
                  <BrowserExhibit />
                )}
                {v.caption && (
                  <p className="mt-4 text-xs">
                    {t("versionDetail.figureCaption", { caption: v.caption })}
                  </p>
                )}
              </div>
            </section>
          )}
          {v.body && (
            <div className="prose border-t border-ink">
              <Markdown>{v.body}</Markdown>
            </div>
          )}
          {v.source && (
            <p className="my-5 break-all text-xs text-muted">
              {t("versionDetail.sourceLabel")}
              <a
                className="text-link"
                href={/^https?:\/\//.test(v.source) ? v.source : undefined}
                target="_blank"
                rel="noreferrer"
              >
                {v.source} ↗
              </a>
            </p>
          )}
          <Link to={`/versions/${v.id}/edit`} className="button mt-4">
            {t("versionDetail.contributeButton")}
          </Link>
          <p className="muted mt-4">{t("versionDetail.traceableNote")}</p>
        </article>
        <aside>
          <h2 className="section-title">
            <span className="eyebrow">{t("versionDetail.infoBadge")}</span>
            {t("versionDetail.infoHeading")}
          </h2>
          <div className="border-b border-line py-5">
            <p className="text-xs">{t("versionDetail.lastUpdated")}</p>
            <p>{v.updatedAt}</p>
          </div>
          <div className="border-b border-line py-5">
            <h3 className="mb-3 text-lg">
              {totalContributors > 0
                ? t("versionDetail.contributorsHeadingCount", { count: totalContributors })
                : t("versionDetail.contributorsHeading")}
            </h3>
            {contributors.length > 0 ? (
              <ul className="mb-4 flex flex-wrap gap-2" aria-label={t("versionDetail.contributorsHeading")}>
                {contributors.slice(0, 6).map((c) => {
                  const name = localizeAuthor(c.displayName);
                  return (
                    <li key={c.id || c.displayName}>
                      {c.id ? (
                        <Link
                          to={`/contributors/${c.id}`}
                          className="inline-flex items-center gap-2 border border-line bg-card px-2.5 py-1 text-sm transition-colors hover:border-ink hover:text-vermilion"
                        >
                          <UserAvatar name={name} avatarUrl={c.avatarUrl} size="xs" />
                          <span>{name}</span>
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-2 border border-line bg-card px-2.5 py-1 text-sm">
                          <UserAvatar name={name} avatarUrl={c.avatarUrl} size="xs" />
                          <span>{name}</span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="muted mb-3">{t("versionDetail.contributorsEmpty")}</p>
            )}
            <p className="muted mb-4">{t("versionDetail.contributorsDesc")}</p>
            <button className="button" onClick={() => show("contributors")}>
              {t("versionDetail.viewContributors")}
            </button>
          </div>
          <div className="border-b border-line py-5">
            <p className="muted mb-4">{t("versionDetail.revisionsNote")}</p>
            <button className="button" onClick={() => show("revisions")}>
              {t("versionDetail.viewRevisions")}
            </button>
          </div>
          {(previous || next) && (
            <div className="py-5">
              <p className="eyebrow mb-4">
                {t("versionDetail.adjacentVersions", { platform: platformLabel.toUpperCase() })}
              </p>
              {previous && (
                <Link
                  className="block font-serif text-lg hover:text-vermilion"
                  to={`/versions/${previous.id}`}
                >
                  ← {s.name} {previous.number}
                </Link>
              )}
              {next && (
                <Link
                  className="block font-serif text-lg hover:text-vermilion"
                  to={`/versions/${next.id}`}
                >
                  {s.name} {next.number} →
                </Link>
              )}
            </div>
          )}
        </aside>
      </div>
      <Comments versionId={v.id} />
      <Modal
        open={!!panel}
        onOpenChange={(open) => {
          if (!open) setPanel(null);
        }}
        title={
          panel === "image"
            ? t("versionDetail.interfacesHeading")
            : panel === "contributors"
              ? t("versionDetail.contributorsHeading")
              : t("versionDetail.modalRevisions")
        }
        wide={panel === "image"}
      >
        <div className="p-6">
          {error ? (
            <p role="alert" className="text-vermilion">
              {error}
            </p>
          ) : !content ? (
            <p role="status">{t("versionDetail.loadingRecord")}</p>
          ) : panel === "image" ? (
            <img src={content.url} alt={content.name} className="w-full" />
          ) : panel === "contributors" ? (
            content.length ? (
              <ul className="divide-y divide-line">
                {content.map((c) => {
                  const name = localizeAuthor(c.displayName);
                  return (
                    <li
                      key={c.id || c.displayName}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <UserAvatar name={name} avatarUrl={c.avatarUrl} size="sm" />
                        <div>
                          {c.id ? (
                            <Link
                              to={`/contributors/${c.id}`}
                              onClick={() => setPanel(null)}
                              className="font-serif text-base hover:text-vermilion"
                            >
                              {name} ↗
                            </Link>
                          ) : (
                            <span className="font-serif text-base">{name}</span>
                          )}
                          {c.lastEditedAt && (
                            <p className="text-xs text-muted">
                              {t("versionDetail.contributorLastEdited", { date: c.lastEditedAt })}
                            </p>
                          )}
                        </div>
                      </div>
                      {c.editCount != null && (
                        <span className="font-mono text-xs text-muted">
                          {t("versionDetail.contributorEdits", { count: c.editCount })}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-muted">{t("versionDetail.contributorsEmpty")}</p>
            )
          ) : content.length ? (
            content.map((r) => {
              const authorName = localizeAuthor(r.author);
              const hasChanges = Array.isArray(r.changes) && r.changes.length > 0;
              return (
                <details key={r.id} className="border-b border-line py-3">
                  <summary className="cursor-pointer">
                    {hasChanges
                      ? t("versionDetail.revisionNoSummary", {
                          no: r.revisionNo,
                          date: r.date,
                          author: authorName,
                        }) + (r.note ? ` · ${r.note}` : "")
                      : t("versionDetail.revisionSummary", {
                          date: r.date,
                          author: authorName,
                        })}
                  </summary>
                  {hasChanges ? (
                    <div className="mt-3 space-y-2 pl-3 text-sm">
                      {r.editorId && (
                        <p className="text-xs text-muted">
                          <Link
                            to={`/contributors/${r.editorId}`}
                            onClick={() => setPanel(null)}
                            className="text-link"
                          >
                            {authorName} ↗
                          </Link>
                        </p>
                      )}
                      {r.changes.map((change, idx) => {
                        const { fieldLabel, detail } = formatRevisionChange(t, change);
                        return (
                          <p key={`${change.field}-${idx}`} className="break-words text-xs">
                            <strong className="mr-2 font-mono">{fieldLabel}</strong>
                            <span className="text-muted">{detail}</span>
                          </p>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="prose">
                      <Markdown>{r.body}</Markdown>
                    </div>
                  )}
                </details>
              );
            })
          ) : (
            <p className="text-muted">{t("versionDetail.noRevisions")}</p>
          )}
        </div>
      </Modal>
    </>
  );
}
