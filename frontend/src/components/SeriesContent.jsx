import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertDialog } from "radix-ui";
import { Empty, ErrorMessage } from "./Feedback";
import SeriesIcon from "./SeriesIcon";
import FavoriteButton from "./FavoriteButton";
import SelectField from "./SelectField";
import Modal from "./Modal";
import UserAvatar from "./UserAvatar";
import Markdown from "react-markdown";
import { CatalogIndexCard } from "./ArchiveOrnaments";
import { api } from "../lib/api";
import { normalizeContributors } from "../lib/backend-api";
import { useAuth } from "./AuthContext";
import { useI18n } from "./I18nContext";

function formatSeriesRevisionChange(t, change) {
  const fieldKey = `seriesDetail.revisionField.${change.field}`;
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

export default function SeriesContent({ series: rawSeries }) {
  const { t, tCategory, tPlatform, localizeSeries, localizeAuthor, localizeError } = useI18n();
  const auth = useAuth();
  const user = auth?.user;
  const navigate = useNavigate();
  const s = localizeSeries(rawSeries);
  const [platform, setPlatform] = useState(s.platforms[0] || "Windows");
  const [q, setQ] = useState("");
  const [full, setFull] = useState(false);
  const [panel, setPanel] = useState(null);
  const [content, setContent] = useState(null);
  const [modalError, setModalError] = useState("");
  const [fetchedContributors, setFetchedContributors] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (rawSeries.contributors !== undefined) return;
    const controller = new AbortController();
    api(`/series/${s.id}/contributors`, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setFetchedContributors({ seriesId: s.id, ...normalizeContributors(data) });
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [s.id, rawSeries.contributors]);

  const contributorsState =
    fetchedContributors?.seriesId === s.id
      ? fetchedContributors
      : rawSeries.contributors !== undefined
        ? normalizeContributors({
            items: rawSeries.contributors,
            totalContributors: rawSeries.totalContributors,
          })
        : { items: [], totalContributors: 0 };

  const contributors = contributorsState.items;
  const totalContributors = contributorsState.totalContributors || contributors.length;

  const isCreator = Boolean(
    user &&
      ((rawSeries.createdBy && rawSeries.createdBy === user.id) ||
        (rawSeries.owner && rawSeries.owner === user.id)),
  );

  const versions = s.versions
    .filter((v) => v.platform === platform && `${v.number} ${v.date}`.includes(q))
    .sort((a, b) => a.date.localeCompare(b.date));
  const platformLabel = tPlatform(platform);

  async function show(type) {
    setPanel(type);
    setContent(null);
    setModalError("");
    try {
      const data = await api(`/series/${s.id}/${type}`);
      if (type === "contributors") {
        const normalized = normalizeContributors(data);
        setFetchedContributors({ seriesId: s.id, ...normalized });
        setContent(normalized.items);
      } else {
        setContent(data);
      }
    } catch (e) {
      setModalError(localizeError(e.message));
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setDeleteError("");
    try {
      await api(`/series/${s.id}`, { method: "DELETE" });
      navigate("/series");
    } catch (e) {
      setDeleteError(localizeError(e.message));
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <p className="muted mb-7">
        <Link to="/series">{t("seriesDetail.breadcrumbRoot")}</Link> / {tCategory(s.category)} /{" "}
        {s.name}
      </p>
      <div className="flex flex-wrap items-center gap-4 md:gap-6">
        <SeriesIcon series={s} large />
        <div className="min-w-0 flex-1">
          <p className="eyebrow">
            SERIES NO. {s.id === "firefox" ? "003" : s.id.slice(0, 6)}
          </p>
          <h1 className="my-2 text-4xl md:text-5xl">{s.name}</h1>
          <p className="muted">
            {tCategory(s.category)} · {t("home.versionsCount", { count: s.count })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <FavoriteButton itemKey={`series:${s.id}`} initialSaved={rawSeries.favoritedByMe} />
          <Link className="button" to={`/series/${s.id}/edit`}>
            {t("seriesDetail.editButton")}
          </Link>
          <Link className="button button-dark" to={`/publish?series=${s.id}`}>
            {t("seriesDetail.addVersion")}
          </Link>
          {isCreator && (
            <AlertDialog.Root>
              <AlertDialog.Trigger
                type="button"
                disabled={deleting}
                className="button border-vermilion/60 text-vermilion hover:border-vermilion hover:bg-vermilion hover:text-card"
              >
                {t("seriesDetail.deleteButton")}
              </AlertDialog.Trigger>
              <AlertDialog.Portal>
                <AlertDialog.Overlay className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-[2px]" />
                <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(460px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 border border-ink bg-card p-6 shadow-[8px_8px_0_#1e1d1825]">
                  <AlertDialog.Title className="font-serif text-2xl">
                    {t("profile.deleteSeriesTitle")}
                  </AlertDialog.Title>
                  <AlertDialog.Description className="muted my-4">
                    {t("profile.deleteSeriesDesc", { name: s.name })}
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
      <div className="my-7 grid gap-8 border-t border-line pt-6 lg:grid-cols-[1fr_320px]">
        <div>
          <h2 className="mb-3 text-2xl">{t("seriesDetail.overviewHeading")}</h2>
          <div className="prose max-w-3xl">
            <Markdown>{s.description}</Markdown>
          </div>
        </div>
        <aside className="space-y-5">
          <CatalogIndexCard years={s.years} platforms={s.platforms} updatedAt={s.updatedAt} />
          <div className="border border-line bg-card p-5">
            <h3 className="mb-3 text-lg">
              {totalContributors > 0
                ? t("versionDetail.contributorsHeadingCount", { count: totalContributors })
                : t("versionDetail.contributorsHeading")}
            </h3>
            {contributors.length > 0 ? (
              <ul
                className="mb-4 flex flex-wrap gap-2"
                aria-label={t("versionDetail.contributorsHeading")}
              >
                {contributors.slice(0, 6).map((c) => {
                  const name = localizeAuthor(c.displayName);
                  return (
                    <li key={c.id || c.displayName}>
                      {c.id ? (
                        <Link
                          to={`/contributors/${c.id}`}
                          className="inline-flex items-center gap-2 border border-line bg-paper px-2.5 py-1 text-sm transition-colors hover:border-ink hover:text-vermilion"
                        >
                          <UserAvatar name={name} avatarUrl={c.avatarUrl} size="xs" />
                          <span>{name}</span>
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-2 border border-line bg-paper px-2.5 py-1 text-sm">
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
            <p className="muted mb-4 text-xs">{t("seriesDetail.contributorsDesc")}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="button" onClick={() => show("contributors")}>
                {t("versionDetail.viewContributors")}
              </button>
              <button type="button" className="button" onClick={() => show("revisions")}>
                {t("versionDetail.viewRevisions")}
              </button>
            </div>
          </div>
        </aside>
      </div>
      <h2 className="section-title">
        <span className="eyebrow">01</span>
        {t("seriesDetail.timelineTitle")}
      </h2>
      <div className="my-8 grid gap-5 sm:grid-cols-2">
        <label>
          <span className="mb-2 block">{t("seriesDetail.findVersion")}</span>
          <input
            className="input bg-transparent"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("seriesDetail.findPlaceholder")}
          />
        </label>
        <SelectField
          label={t("seriesDetail.platformFilter")}
          value={platform}
          onChange={(v) => {
            setPlatform(v);
            setFull(false);
          }}
          options={s.platforms.map((p) => ({ value: p, label: tPlatform(p) }))}
        />
      </div>
      <p className="muted mb-5">
        {t("seriesDetail.platformNotice", { platform: platformLabel })}
      </p>
      <section className="border border-line p-6 md:p-7">
        <div className="flex justify-between gap-4">
          <h3 className="text-2xl">{platformLabel}</h3>
          <p className="text-xs text-muted">
            {t("seriesDetail.chainStats", {
              total: versions.length,
              shown: Math.min(versions.length, full ? versions.length : 4),
            })}
          </p>
        </div>
        {!versions.length ? (
          <Empty>{t("seriesDetail.emptyVersions")}</Empty>
        ) : (
          <div className="mx-auto my-6 max-w-[450px]">
            {versions.slice(0, full ? undefined : 4).map((v, i, arr) => (
              <div key={v.id}>
                <Link
                  className="block border border-ink bg-card p-5 transition-colors hover:bg-wash"
                  to={`/versions/${v.id}`}
                >
                  <p className="font-mono text-sm tracking-wide text-vermilion">{platformLabel}</p>
                  <h3 className="my-2 text-3xl">
                    {v.number} <span className="ml-3 text-xl">↗</span>
                  </h3>
                  <p className="muted">
                    {t("seriesDetail.releaseTime", {
                      date: v.date ? v.date.replaceAll("-", ".") : t("seriesDetail.dateTbd"),
                    })}
                  </p>
                </Link>
                {i < arr.length - 1 && <p className="py-3 text-center text-2xl text-muted">↓</p>}
              </div>
            ))}
          </div>
        )}
        {versions.length > 4 && (
          <button className="button" onClick={() => setFull(!full)}>
            {full
              ? t("seriesDetail.collapseChain")
              : t("seriesDetail.expandChain", { platform: platformLabel })}
          </button>
        )}
      </section>
      <Modal
        open={!!panel}
        onOpenChange={(open) => {
          if (!open) setPanel(null);
        }}
        title={
          panel === "contributors"
            ? t("versionDetail.contributorsHeading")
            : t("versionDetail.modalRevisions")
        }
      >
        <div className="p-6">
          {modalError ? (
            <p role="alert" className="text-vermilion">
              {modalError}
            </p>
          ) : !content ? (
            <p role="status">{t("versionDetail.loadingRecord")}</p>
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
                        const { fieldLabel, detail } = formatSeriesRevisionChange(t, change);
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
