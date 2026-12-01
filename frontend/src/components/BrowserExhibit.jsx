import { useI18n } from "./I18nContext";

export default function BrowserExhibit() {
  const { t } = useI18n();
  return (
    <div
      aria-label={t("browserExhibit.ariaLabel")}
      className="overflow-hidden border border-[#bcb8a7] bg-[#fafaf6]"
    >
      <div className="flex items-center justify-between gap-4 bg-[#d6d3bf] px-2 text-xs">
        <span>{t("browserExhibit.windowTitle")}</span>
        <span>— □ ×</span>
      </div>
      <div className="bg-[#e8e6d8] px-3 py-2 text-xs text-ink">
        <p>{t("browserExhibit.menuBar")}</p>
        <p className="mt-2 flex gap-4 text-xs">
          <span>← → ↻ ⌂</span>
          <span>https://www.mozilla.org/</span>
          <span>☆</span>
        </p>
      </div>
      <div className="px-8 py-12 md:px-12">
        <p className="font-serif text-5xl text-vermilion">Firefox</p>
        <p className="mb-5 mt-6 font-serif text-2xl">{t("browserExhibit.slogan")}</p>
        <p className="text-xs text-muted">
          {t("browserExhibit.searchHint")} <span className="ml-16">→</span>
        </p>
        <p className="mt-5 text-xs text-muted">{t("browserExhibit.disclaimer")}</p>
      </div>
    </div>
  );
}
