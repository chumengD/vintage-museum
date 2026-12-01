import { useI18n } from "./I18nContext";

export function RetroQuoteCard({ title = "setup.exe", quote, note }) {
  return (
    <div
      aria-hidden="true"
      className="hidden w-72 shrink-0 border border-line bg-card shadow-[3px_3px_0_#1e1d1818] md:block"
    >
      <div className="flex items-center justify-between border-b border-line bg-wash px-3 py-1.5 font-mono text-[11px] text-muted">
        <span>{title}</span>
        <span className="tracking-widest">— □ ×</span>
      </div>
      <div className="px-4 py-3.5">
        <p className="font-serif text-base text-ink">{quote}</p>
        {note && <p className="mt-1.5 font-mono text-[11px] text-muted">{note}</p>}
      </div>
    </div>
  );
}

export function VersionSpecimenCard() {
  const { t } = useI18n();
  return (
    <div
      aria-hidden="true"
      className="hidden w-72 shrink-0 border border-line bg-card shadow-[3px_3px_0_#1e1d1818] md:block"
    >
      <div className="flex items-center justify-between border-b border-line bg-wash px-3 py-1.5 font-mono text-[11px] text-muted">
        <span>changelog.txt</span>
        <span className="tracking-widest">— □ ×</span>
      </div>
      <div className="space-y-2 px-4 py-3.5 font-mono text-xs text-muted">
        <div className="flex items-center justify-between">
          <span className="text-ink">v1.0</span>
          <span className="text-line">──</span>
          <span className="text-ink">v2.0</span>
          <span className="text-line">──</span>
          <span className="text-vermilion">v3.6</span>
        </div>
        <div className="flex gap-1 pt-0.5">
          {Array.from({ length: 12 }, (_, i) => (
            <span
              key={i}
              className={`h-2 flex-1 ${i < 8 ? "bg-ink/75" : "border border-line bg-paper"}`}
            />
          ))}
        </div>
        <p className="text-[11px] tracking-wider">{t("ornament.accessionFooter")}</p>
      </div>
    </div>
  );
}

export function CatalogIndexCard({ years, platforms, updatedAt }) {
  const { t, tPlatform } = useI18n();
  return (
    <aside className="self-start border border-line bg-card p-5 shadow-[3px_3px_0_#1e1d1814]">
      <div className="mb-3 flex items-center justify-between border-b border-line pb-2 font-mono text-[11px] tracking-[.18em] text-muted">
        <span>{t("seriesDetail.catalogCardTitle")}</span>
        <span className="text-vermilion">{t("brand.seal")}</span>
      </div>
      <dl className="space-y-2.5 text-sm">
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-xs text-muted">{t("seriesDetail.catalogYears")}</dt>
          <dd className="font-mono text-xs text-ink">{years || "—"}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="shrink-0 text-xs text-muted">{t("seriesDetail.catalogPlatforms")}</dt>
          <dd className="text-right font-mono text-xs text-ink">
            {(platforms || []).map(tPlatform).join(" · ") || "—"}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-xs text-muted">{t("seriesDetail.catalogUpdated")}</dt>
          <dd className="font-mono text-xs text-ink">
            {updatedAt ? updatedAt.replaceAll("-", ".") : "—"}
          </dd>
        </div>
      </dl>
    </aside>
  );
}

export function DraftsDeskCard({ count }) {
  const { t } = useI18n();
  return (
    <div
      aria-hidden="true"
      className="hidden w-64 shrink-0 border border-line bg-card px-4 py-3 font-mono text-xs text-muted shadow-[3px_3px_0_#1e1d1814] md:block"
    >
      <div className="flex items-center justify-between border-b border-line pb-2 text-[11px] tracking-[.18em]">
        <span>LOCAL WORKBENCH</span>
        <span className="text-vermilion">{String(count).padStart(2, "0")}</span>
      </div>
      <p className="mt-2.5 text-[11px] leading-5">{t("ornament.draftsNote")}</p>
    </div>
  );
}
