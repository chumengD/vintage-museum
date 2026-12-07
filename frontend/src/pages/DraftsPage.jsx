import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertDialog, Tabs } from "radix-ui";
import { useResource } from "../lib/useResource";
import { api } from "../lib/api";
import { demoMode } from "../lib/features";
import { ResourceState, Empty, ErrorMessage } from "../components/Feedback";
import { DraftsDeskCard } from "../components/ArchiveOrnaments";
import { useI18n } from "../components/I18nContext";

function normalizeDraftPage(data) {
  if (Array.isArray(data)) {
    return {
      items: data,
      page: 0,
      size: data.length || 20,
      totalElements: data.length,
      totalPages: data.length ? 1 : 0,
    };
  }
  return {
    items: data?.items || [],
    page: data?.page ?? 0,
    size: data?.size ?? 20,
    totalElements: data?.totalElements ?? (data?.items?.length || 0),
    totalPages: data?.totalPages ?? 0,
  };
}

function dedupeDrafts(list) {
  const seen = new Set();
  return list.filter((item) => {
    const key = `${item.type}:${item.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export default function DraftsPage() {
  const { locale, t, tCategory, localizeDraft, localizeError } = useI18n();
  const [target, setTarget] = useState("ALL");
  const resource = useResource(`/drafts?target=${target}&page=0&size=20`);
  const [extraState, setExtraState] = useState({ base: null, items: [], page: 0 });
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const firstPage = resource.data ? normalizeDraftPage(resource.data) : null;
  const activeExtra =
    extraState.base === resource.data ? extraState : { base: resource.data, items: [], page: 0 };
  const rawDrafts = firstPage ? dedupeDrafts([...firstPage.items, ...activeExtra.items]) : [];
  const drafts = rawDrafts.map(localizeDraft);
  const totalCount = firstPage?.totalElements ?? drafts.length;
  const totalPages = firstPage?.totalPages ?? 0;
  const currentPage = activeExtra.page;

  async function loadMore() {
    if (loadingMore || currentPage + 1 >= totalPages) return;
    setLoadingMore(true);
    setError("");
    try {
      const nextPage = currentPage + 1;
      const raw = await api(`/drafts?target=${target}&page=${nextPage}&size=20`);
      const normalized = normalizeDraftPage(raw);
      setExtraState((prev) => ({
        base: resource.data,
        page: nextPage,
        items: dedupeDrafts([
          ...(prev.base === resource.data ? prev.items : []),
          ...normalized.items,
        ]),
      }));
    } catch (e) {
      setError(localizeError(e.message));
    } finally {
      setLoadingMore(false);
    }
  }

  async function remove(draft) {
    setBusyId(draft.id);
    setError("");
    try {
      await api(`/drafts/${draft.type}/${draft.id}`, { method: "DELETE" });
      resource.reload();
    } catch (e) {
      setError(localizeError(e.message));
    } finally {
      setBusyId(null);
    }
  }

  const separator = locale === "zh" ? "、" : ", ";

  return (
    <div className="page">
      <p className="eyebrow">{t("drafts.eyebrow")}</p>
      <div className="my-7 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-5xl">{t("drafts.title")}</h1>
          <p className="muted mt-4">{t("drafts.subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link className="button button-dark" to="/publish">
            {t("drafts.newVersion")}
          </Link>
          <Link className="button" to="/series/new">
            {t("drafts.newSeries")}
          </Link>
          <DraftsDeskCard count={totalCount} />
        </div>
      </div>

      <Tabs.Root value={target} onValueChange={setTarget}>
        <Tabs.List
          className="mb-6 flex flex-wrap gap-6 border-b border-ink pb-3 text-sm"
          aria-label={t("drafts.tabsAria")}
        >
          {[
            ["ALL", t("drafts.tabAll")],
            ["VERSION", t("drafts.tabVersion")],
            ["SERIES", t("drafts.tabSeries")],
          ].map(([value, label]) => (
            <Tabs.Trigger
              key={value}
              value={value}
              className="font-mono text-muted transition-colors data-[state=active]:font-bold data-[state=active]:text-vermilion"
            >
              {label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </Tabs.Root>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <span>{t("drafts.totalCount", { count: totalCount })}</span>
        <span>{t("drafts.sortedByUpdated")}</span>
      </div>

      <ErrorMessage>{error}</ErrorMessage>

      <ResourceState resource={resource}>
        {!drafts.length && <Empty>{t("drafts.empty")}</Empty>}
        {drafts.map((d, index) => {
          const isSeries = d.type === "series";
          const typeLabel = isSeries ? t("drafts.typeSeries") : t("drafts.typeVersion");
          const metaParts = [];
          if (!isSeries && d.seriesName) metaParts.push(d.seriesName);
          if (d.category) metaParts.push(tCategory(d.category));
          const missingLabels = (d.missingFields || []).map((field) => {
            const key = `drafts.field.${field}`;
            const label = t(key);
            return label === key ? field : label;
          });
          const resumePath = `${isSeries ? "/series/new" : "/publish"}?draft=${d.id}`;

          return (
            <article
              key={`${d.type}:${d.id}`}
              className="flex flex-wrap items-center gap-5 border-t border-line py-6"
            >
              <span className="w-10 shrink-0 font-serif text-3xl text-muted">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-mono text-xs text-muted">
                  {typeLabel}
                  {metaParts.length > 0 && ` / ${metaParts.join(" · ")}`}
                </p>
                <h2 className="my-1.5 break-words text-2xl">{d.title}</h2>
                <p className="muted flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  {d.updatedAt && <span>{t("drafts.lastEdited", { date: d.updatedAt })}</span>}
                  {missingLabels.length > 0 ? (
                    <>
                      {d.updatedAt && <span>·</span>}
                      <span className="text-vermilion">
                        {t("drafts.missingPrefix", { fields: missingLabels.join(separator) })}
                      </span>
                    </>
                  ) : (
                    !demoMode && (
                      <>
                        {d.updatedAt && <span>·</span>}
                        <span>{t("drafts.readyToPublish")}</span>
                      </>
                    )
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link className="button button-dark" to={resumePath}>
                  {t("drafts.continueEdit")}
                </Link>
                <AlertDialog.Root>
                  <AlertDialog.Trigger
                    className="button text-vermilion"
                    disabled={busyId === d.id}
                  >
                    {t("drafts.delete")}
                  </AlertDialog.Trigger>
                  <AlertDialog.Portal>
                    <AlertDialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
                    <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 border border-ink bg-card p-7">
                      <AlertDialog.Title className="font-serif text-2xl">
                        {t("drafts.deleteTitle")}
                      </AlertDialog.Title>
                      <AlertDialog.Description className="my-5 text-muted">
                        {isSeries
                          ? t("drafts.deleteSeriesDesc", { title: d.title })
                          : t("drafts.deleteDesc", { title: d.title })}
                      </AlertDialog.Description>
                      <div className="flex justify-end gap-3">
                        <AlertDialog.Cancel className="button">
                          {t("drafts.keep")}
                        </AlertDialog.Cancel>
                        <AlertDialog.Action
                          className="button button-red"
                          onClick={() => remove(d)}
                        >
                          {t("drafts.confirmDelete")}
                        </AlertDialog.Action>
                      </div>
                    </AlertDialog.Content>
                  </AlertDialog.Portal>
                </AlertDialog.Root>
              </div>
            </article>
          );
        })}
        {currentPage + 1 < totalPages && (
          <button
            type="button"
            disabled={loadingMore}
            onClick={loadMore}
            className="button mt-6"
          >
            {loadingMore ? t("drafts.loadingMore") : t("drafts.loadMore")}
          </button>
        )}
      </ResourceState>

      <p className="mt-10 border border-line bg-wash px-5 py-4 text-xs text-muted">
        {t("drafts.footerNotice")}
      </p>
    </div>
  );
}
