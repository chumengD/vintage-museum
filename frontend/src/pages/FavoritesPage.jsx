import { useState } from "react";
import { Link } from "react-router-dom";
import { Tabs } from "radix-ui";
import { useResource } from "../lib/useResource";
import { ResourceState, Empty } from "../components/Feedback";
import SeriesIcon from "../components/SeriesIcon";
import FavoriteButton from "../components/FavoriteButton";
import Pagination from "../components/Pagination";
import { useI18n } from "../components/I18nContext";

export default function FavoritesPage() {
  const { t, tCategory, tPlatform, localizeSeries } = useI18n();
  const resource = useResource("/favorites");
  const [tab, setTab] = useState("series");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("saved");

  const items = (resource.data || [])
    .map((item) => (item.type === "series" ? localizeSeries(item) : item))
    .filter(
      (i) =>
        i.type === tab &&
        `${i.name} ${i.description || ""}`.toLowerCase().includes(query.toLowerCase()),
    );
  if (sort === "name") items.sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="page">
      <p className="eyebrow">{t("favorites.eyebrow")}</p>
      <div className="my-8 flex flex-wrap items-end justify-between gap-6">
        <h1 className="text-5xl">{t("favorites.title")}</h1>
        <p className="muted">{t("favorites.subtitle")}</p>
      </div>
      <Tabs.Root
        value={tab}
        onValueChange={(value) => {
          setTab(value);
          setPage(1);
        }}
      >
        <Tabs.List className="mb-6 flex border-b border-ink" aria-label={t("favorites.tabsAria")}>
          {[
            ["series", t("favorites.tabSeries")],
            ["version", t("favorites.tabVersion")],
          ].map(([value, text]) => (
            <Tabs.Trigger
              key={value}
              value={value}
              className="border border-line px-5 py-3 data-[state=active]:border-ink data-[state=active]:bg-ink data-[state=active]:text-card"
            >
              {text} <span className="ml-2">{resource.data?.filter((i) => i.type === value).length || 0}</span>
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </Tabs.Root>
      <form
        className="mb-7 flex gap-4"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(q);
          setPage(1);
        }}
      >
        <input
          aria-label={t("favorites.searchAria")}
          className="input focus-visible:outline-none"
          placeholder={t("favorites.searchPlaceholder")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button className="button button-dark shrink-0">{t("favorites.searchButton")}</button>
      </form>
      <div className="mb-7 flex justify-between">
        <p>
          {tab === "series"
            ? t("favorites.countSeries", { count: items.length })
            : t("favorites.countVersion", { count: items.length })}
        </p>
        <select
          aria-label={t("favorites.sortAria")}
          className="bg-transparent text-muted"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="saved">{t("favorites.sortSaved")}</option>
          <option value="name">{t("favorites.sortName")}</option>
        </select>
      </div>
      <ResourceState resource={resource}>
        {!items.length && (
          <Empty>
            {t("favorites.empty")}
            <Link className="text-link ml-2" to="/series">
              {t("favorites.browseLink")}
            </Link>
          </Empty>
        )}
        {items.slice((page - 1) * 4, page * 4).map((s) => (
          <article
            key={s.key}
            className="flex flex-wrap items-center gap-6 border-t border-line py-8 md:py-10"
          >
            <SeriesIcon series={s} />
            <div className="min-w-0 flex-1">
              <Link
                to={`/${s.type === "series" ? "series" : "versions"}/${s.id}`}
                className="font-serif text-2xl hover:text-vermilion md:text-3xl"
              >
                {s.name} ↗
              </Link>
              <p className="my-3 text-muted">
                {s.description ||
                  (s.date
                    ? t("favorites.publishedOn", {
                        platform: tPlatform(s.platform),
                        date: s.date,
                      })
                    : t("favorites.publishedPlatformOnly", {
                        platform: tPlatform(s.platform),
                      }))}
              </p>
              <p className="text-xs text-muted">
                {s.category ? tCategory(s.category) : t("favorites.versionArchive")} /{" "}
                {t("favorites.lastUpdated", { date: s.updatedAt })}
              </p>
            </div>
            <div className="text-center">
              <FavoriteButton
                itemKey={s.key}
                initialSaved
                onChange={() => {
                  setPage(1);
                  resource.reload();
                }}
              />
              <p className="mt-2 text-xs text-vermilion">{t("favorites.clickToRemove")}</p>
            </div>
          </article>
        ))}
        <Pagination page={page} total={items.length} pageSize={4} onChange={setPage} />
      </ResourceState>
    </div>
  );
}
