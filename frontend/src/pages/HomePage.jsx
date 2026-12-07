import { Link, useNavigate } from "react-router-dom";
import SearchBar from "../components/SearchBar";
import { useResource } from "../lib/useResource";
import { ResourceState, Empty } from "../components/Feedback";
import { useI18n } from "../components/I18nContext";

export default function HomePage() {
  const navigate = useNavigate();
  const { locale, t, tCategory, localizeSeries } = useI18n();
  const resource = useResource("/series?limit=6");
  const cards = [...(resource.data || [])]
    .sort((a, b) =>
      (b.updatedAtRaw || b.updatedAt || "").localeCompare(a.updatedAtRaw || a.updatedAt || ""),
    )
    .slice(0, 6)
    .map(localizeSeries);

  return (
    <div className="page pt-4 md:pt-5">
      <section className="mb-14 grid gap-8 lg:grid-cols-[1fr_320px] lg:gap-16">
        <div>
          <h1
            className={`font-serif font-black leading-[1.08] tracking-tight ${
              locale === "en"
                ? "text-[clamp(48px,7.5vw,120px)]"
                : "text-[clamp(64px,8.5vw,132px)]"
            }`}
          >
            {t("brand.heroTop")}
            <br />
            <span
              className={`inline-flex flex-wrap items-center ${
                locale === "en"
                  ? "ml-[6%] gap-4 sm:ml-[10%] md:gap-7"
                  : "ml-[14%] gap-5 md:gap-8"
              }`}
            >
              {t("brand.heroBottom")}
              <span className="inline-flex h-[1.55em] w-[1.55em] items-center justify-center bg-vermilion text-[.48em] font-normal text-card">
                {t("brand.seal")}
              </span>
            </span>
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <span
              className={`font-serif text-2xl md:text-3xl ${
                locale === "zh" ? "italic" : "tracking-[.12em]"
              }`}
            >
              {t("brand.heroSubtitle")}
            </span>
            <span className="h-px w-16 bg-ink" />
            <span className="font-mono text-xs tracking-[.25em] text-muted">
              {t("brand.eyebrow")}
            </span>
          </div>
        </div>
        <aside className="self-start border-l border-line pl-6 lg:mt-5">
          <p className="font-serif text-base leading-8 text-[#615e54]">{t("home.aside")}</p>
          <Link to="/help" className="text-link mt-4 inline-block text-sm">
            {t("home.readGuide")}
          </Link>
        </aside>
      </section>
      <SearchBar
        placeholder={t("home.searchPlaceholder")}
        onSearch={(q) => navigate(`/series?q=${encodeURIComponent(q)}`)}
      />
      <Link to="/series" className="button my-5 border-ink">
        {t("home.browseAll")} <span className="ml-4">→</span>
      </Link>
      <section className="mt-5">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-4">
            <h2 className="text-3xl font-bold">{t("home.indexTitle")}</h2>
            <span className="mb-1 font-mono text-xs tracking-[.25em] text-muted">
              {t("home.indexEyebrow")}
            </span>
          </div>
          <p className="text-sm text-muted">{t("home.indexMeta", { count: cards.length })}</p>
        </div>
        <ResourceState resource={resource}>
          {!cards.length && <Empty>{t("home.empty")}</Empty>}
          <div className="grid gap-7 md:grid-cols-3">
            {[0, 1, 2].map((col) => (
              <div key={col} className={`space-y-7 ${col === 1 ? "md:pt-6" : ""}`}>
                {cards.slice(col * 2, col * 2 + 2).map((s, i) => (
                  <Link
                    key={s.id}
                    to={`/series/${s.id}`}
                    className={`group block border border-ink bg-card p-5 shadow-[4px_5px_0_#1e1d1829] transition-transform hover:-translate-y-1 ${i % 2 ? "md:-rotate-1" : "md:rotate-1"}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-serif text-lg tracking-widest text-vermilion">
                        {String(col * 2 + i + 1).padStart(2, "0")}
                      </span>
                      <span className="font-mono text-sm text-muted">{s.years}</span>
                    </div>
                    <h3 className="mt-2 font-serif text-3xl font-bold group-hover:text-vermilion">
                      {s.name === "Mozilla Firefox" ? "Firefox" : s.name}
                    </h3>
                    <p className="mt-1 text-sm text-muted">
                      {tCategory(s.category)} · {t("home.versionsCount", { count: s.count })}
                    </p>
                    <p className="my-3 text-sm text-[#6c685d]">{s.description}</p>
                    <span className="text-xs tracking-wider text-vermilion">
                      {t("home.enterSeries")}
                    </span>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </ResourceState>
      </section>
    </div>
  );
}
