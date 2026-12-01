import { useState } from "react";
import { Link } from "react-router-dom";
import Markdown from "react-markdown";
import { api } from "../lib/api";
import SeriesIcon from "./SeriesIcon";
import FavoriteButton from "./FavoriteButton";
import Modal from "./Modal";
import BrowserExhibit from "./BrowserExhibit";
import Comments from "./Comments";
import { demoMode } from "../lib/features";
import { useI18n } from "./I18nContext";

export default function VersionContent({ version: rawVersion }) {
  const { t, tPlatform, localizeVersion, localizeAuthor, localizeError } = useI18n();
  const v = localizeVersion(rawVersion);
  const [panel, setPanel] = useState(null);
  const [content, setContent] = useState(null);
  const [error, setError] = useState("");
  const screenshots = v.screenshots || [];
  const s = v.series;
  const siblings = [...v.siblings].sort((a, b) => a.date.localeCompare(b.date));
  const position = siblings.findIndex((item) => item.id === v.id);
  const previous = siblings[position - 1];
  const next = position >= 0 ? siblings[position + 1] : undefined;
  const platformLabel = tPlatform(v.platform);

  async function show(type) {
    setPanel(type);
    setContent(null);
    setError("");
    try {
      setContent(await api(`/versions/${v.id}/${type}`));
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
        <FavoriteButton itemKey={`version:${v.id}`} label={t("versionDetail.favoriteLabel")} />
        <Link className="button button-dark" to={`/versions/${v.id}/edit`}>
          {t("versionDetail.editButton")}
        </Link>
      </div>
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
          {demoMode && (
            <Link to={`/versions/${v.id}/edit`} className="button mt-4">
              {t("versionDetail.contributeButton")}
            </Link>
          )}
          {demoMode && <p className="muted mt-4">{t("versionDetail.traceableNote")}</p>}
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
          {demoMode && (
            <>
              <div className="border-b border-line py-5">
                <h3 className="mb-4 text-lg">{t("versionDetail.contributorsHeading")}</h3>
                <p className="muted mb-5">
                  {t("versionDetail.contributorsSample")}
                  <br />
                  {t("versionDetail.contributorsDesc")}
                </p>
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
            </>
          )}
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
      {demoMode && <Comments versionId={v.id} />}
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
            content.map((name) => (
              <p key={name} className="border-b border-line py-3">
                {localizeAuthor(name)}
              </p>
            ))
          ) : content.length ? (
            content.map((r) => (
              <details key={r.id} className="border-b border-line py-3">
                <summary className="cursor-pointer">
                  {t("versionDetail.revisionSummary", {
                    date: r.date,
                    author: localizeAuthor(r.author),
                  })}
                </summary>
                <div className="prose">
                  <Markdown>{r.body}</Markdown>
                </div>
              </details>
            ))
          ) : (
            <p className="text-muted">{t("versionDetail.noRevisions")}</p>
          )}
        </div>
      </Modal>
    </>
  );
}
