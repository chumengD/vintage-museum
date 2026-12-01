import { useState } from "react";
import { Link } from "react-router-dom";
import { Empty } from "./Feedback";
import SeriesIcon from "./SeriesIcon";
import FavoriteButton from "./FavoriteButton";
import SelectField from "./SelectField";
import Markdown from "react-markdown";
import { CatalogIndexCard } from "./ArchiveOrnaments";
import { useI18n } from "./I18nContext";

export default function SeriesContent({ series: rawSeries }) {
  const { t, tCategory, tPlatform, localizeSeries } = useI18n();
  const s = localizeSeries(rawSeries);
  const [platform, setPlatform] = useState(s.platforms[0] || "Windows");
  const [q, setQ] = useState("");
  const [full, setFull] = useState(false);
  const versions = s.versions
    .filter((v) => v.platform === platform && `${v.number} ${v.date}`.includes(q))
    .sort((a, b) => a.date.localeCompare(b.date));
  const platformLabel = tPlatform(platform);

  return (
    <>
      <p className="muted mb-7">
        <Link to="/series">{t("seriesDetail.breadcrumbRoot")}</Link> / {tCategory(s.category)} /{" "}
        {s.name}
      </p>
      <div className="flex flex-wrap items-center gap-6">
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
        <FavoriteButton itemKey={`series:${s.id}`} />
        <Link className="button button-dark" to={`/publish?series=${s.id}`}>
          {t("seriesDetail.addVersion")}
        </Link>
      </div>
      <div className="my-7 grid gap-8 border-t border-line pt-6 lg:grid-cols-[1fr_300px]">
        <div>
          <h2 className="mb-3 text-2xl">{t("seriesDetail.overviewHeading")}</h2>
          <div className="prose max-w-3xl">
            <Markdown>{s.description}</Markdown>
          </div>
        </div>
        <CatalogIndexCard years={s.years} platforms={s.platforms} updatedAt={s.updatedAt} />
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
    </>
  );
}
