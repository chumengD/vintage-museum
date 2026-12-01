import { Link, useParams } from "react-router-dom";
import { useResource } from "../lib/useResource";
import { ResourceState, Empty } from "../components/Feedback";
import { useI18n } from "../components/I18nContext";

export default function ContributorPage() {
  const { id } = useParams();
  const { t, tCategory, localizeProfile, localizeSeries } = useI18n();
  const resource = useResource(`/contributors/${id}`);
  const p = resource.data ? localizeProfile(resource.data) : null;

  return (
    <div className="page">
      <ResourceState resource={resource}>
        {p && (
          <>
            <p className="eyebrow">{t("contributor.eyebrow")}</p>
            <div className="my-8 flex flex-wrap items-center gap-7">
              <span className="flex h-28 w-28 items-center justify-center border border-ink bg-wash font-serif text-5xl">
                {p.displayName.slice(0, 1)}
              </span>
              <div>
                <h1 className="text-5xl font-bold">{p.displayName}</h1>
                <p className="muted mt-4">
                  @{p.handle} · {p.location} · {t("profile.joinedOn", { date: p.joinedAt })}
                </p>
              </div>
            </div>
            <p className="mb-10 text-lg">{p.bio}</p>
            <h2 className="section-title">
              {t("contributor.entriesHeading", { count: p.entries.length })}
            </h2>
            {p.entries.length ? (
              p.entries.map((v) => (
                <Link
                  className="flex justify-between border-b border-line py-5 hover:text-vermilion"
                  key={v.id}
                  to={`/versions/${v.id}`}
                >
                  <span>
                    {v.seriesName} {v.number}
                  </span>
                  <span className="muted">{v.date} ↗</span>
                </Link>
              ))
            ) : (
              <Empty>{t("contributor.emptyEntries")}</Empty>
            )}
            <h2 className="section-title mt-10">
              {t("contributor.seriesHeading", { count: p.series.length })}
            </h2>
            <div className="grid gap-5 sm:grid-cols-3">
              {p.series.map(localizeSeries).map((s) => (
                <Link key={s.id} to={`/series/${s.id}`} className="border border-line bg-card p-6">
                  <h3 className="text-2xl">{s.name}</h3>
                  <p className="muted mt-3">
                    {tCategory(s.category)} · {t("home.versionsCount", { count: s.count })} ↗
                  </p>
                </Link>
              ))}
            </div>
          </>
        )}
      </ResourceState>
    </div>
  );
}
