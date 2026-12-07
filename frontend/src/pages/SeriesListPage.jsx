import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import SearchBar from "../components/SearchBar";
import SeriesIcon from "../components/SeriesIcon";
import Pagination from "../components/Pagination";
import { ResourceState, Empty } from "../components/Feedback";
import { useResource } from "../lib/useResource";
import { categories } from "../lib/catalog";
import { useI18n } from "../components/I18nContext";

export default function SeriesListPage() {
  const { t, tCategory, localizeSeries } = useI18n();
  const resource = useResource("/series?includeVersions=false");
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const [category, setCategory] = useState("全部系列");
  const [letter, setLetter] = useState("全部");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("recent");

  const rawItems = resource.data || [];
  const items = rawItems
    .map((raw) => ({ raw, view: localizeSeries(raw) }))
    .filter(({ raw, view }) => {
      const catMatch = category === "全部系列" || raw.category === category;
      const letterMatch =
        letter === "全部" ||
        (letter === "#"
          ? !/^[a-z]/i.test(view.name)
          : view.name.toUpperCase().startsWith(letter));
      const queryMatch = q
        .toLowerCase()
        .split(/\s+/)
        .every((term) =>
          `${raw.name} ${raw.description} ${view.name} ${view.description} ${raw.platforms.join(" ")} ${raw.searchText || ""}`
            .toLowerCase()
            .includes(term),
        );
      return catMatch && letterMatch && queryMatch;
    })
    .map(({ view }) => view)
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : (b.updatedAtRaw || b.updatedAt || "").localeCompare(a.updatedAtRaw || a.updatedAt || ""),
    );

  return (
    <div className="page">
      <p className="eyebrow">{t("seriesList.eyebrow")}</p>
      <div className="my-8 flex flex-wrap items-end justify-between gap-6">
        <h1 className="text-4xl md:text-5xl">{t("seriesList.title")}</h1>
        <p className="muted">{t("seriesList.subtitle")}</p>
      </div>
      <SearchBar
        key={q}
        initialValue={q}
        onSearch={(value) => {
          setParams(value ? { q: value } : {});
          setPage(1);
        }}
      />
      <div
        className="my-7 flex flex-wrap gap-x-5 gap-y-2 font-mono text-sm text-muted"
        aria-label={t("seriesList.letterAria")}
      >
        {["全部", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "#"].map((l) => (
          <button
            key={l}
            aria-pressed={l === letter}
            className={`min-h-8 ${l === letter ? "text-vermilion" : "hover:text-ink"}`}
            onClick={() => {
              setLetter(l);
              setPage(1);
            }}
          >
            {l === "全部" ? t("seriesList.letterAll") : l}
          </button>
        ))}
      </div>
      <div className="grid gap-8 md:grid-cols-[190px_1fr]">
        <aside>
          <h2 className="text-lg">{t("seriesList.browseByCategory")}</h2>
          <p className="eyebrow mb-3 text-muted">{t("seriesList.categoriesEyebrow")}</p>
          <div className="flex flex-wrap gap-1 md:block">
            {["全部系列", ...categories].map((c) => (
              <button
                key={c}
                aria-pressed={category === c}
                onClick={() => {
                  setCategory(c);
                  setPage(1);
                }}
                className={`flex w-auto items-center justify-between gap-4 px-3 py-3 text-left text-base md:w-full ${category === c ? "bg-ink text-card" : "text-muted hover:bg-wash"}`}
              >
                {tCategory(c)}
                <span>
                  {rawItems.filter((s) => c === "全部系列" || s.category === c).length}
                </span>
              </button>
            ))}
          </div>
          <p className="mt-8 hidden leading-7 text-muted md:block">
            <span className="text-ink">{t("seriesList.aboutSeriesTitle")}</span>
            <br />
            {t("seriesList.aboutSeriesBody")}
          </p>
          <Link className="text-link mt-5 inline-block" to="/series/new">
            {t("seriesList.createSeries")}
          </Link>
        </aside>
        <section>
          <div className="flex items-center justify-between border-b border-ink pb-4">
            <h2 className="text-lg">
              {tCategory(category)} / {items.length}
            </h2>
            <select
              aria-label={t("seriesList.sortAria")}
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="bg-transparent text-sm text-muted"
            >
              <option value="recent">{t("seriesList.sortRecent")}</option>
              <option value="name">{t("seriesList.sortName")}</option>
            </select>
          </div>
          <ResourceState resource={resource}>
            {!items.length && <Empty>{t("seriesList.empty")}</Empty>}
            {items.slice((page - 1) * 8, page * 8).map((s) => (
              <article key={s.id} className="flex items-center gap-5 border-b border-line py-6">
                <SeriesIcon series={s} />
                <div className="min-w-0 flex-1">
                  <Link to={`/series/${s.id}`} className="font-serif text-2xl hover:text-vermilion">
                    {s.name}
                  </Link>
                  <p className="mt-2 text-sm text-muted">{s.description}</p>
                  <p className="mt-1 text-sm text-muted">
                    {tCategory(s.category)} / {t("seriesList.entriesCount", { count: s.count })}
                  </p>
                </div>
                <div className="hidden shrink-0 text-right sm:block">
                  <Link className="text-sm hover:text-vermilion" to={`/series/${s.id}`}>
                    {t("seriesList.viewSeries")}
                  </Link>
                  <p className="mt-3 font-mono text-sm text-muted">
                    {s.updatedAt.replaceAll("-", ".")}
                  </p>
                </div>
              </article>
            ))}
            <Pagination page={page} total={items.length} pageSize={8} onChange={setPage} />
          </ResourceState>
        </section>
      </div>
    </div>
  );
}
