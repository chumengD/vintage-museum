import { useI18n } from "./I18nContext";

export default function SeriesIcon({ series, large = false }) {
  const { t } = useI18n();
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-ink bg-[#ddd2b9] align-middle font-serif leading-none ${large ? "h-20 w-20 text-4xl" : "h-16 w-16 text-3xl"}`}
    >
      {series?.iconImage ? (
        <img
          src={series.iconImage}
          alt=""
          className="absolute inset-0 block h-full max-h-full w-full max-w-full object-contain p-1"
        />
      ) : (
        series?.icon || t("brand.seal")
      )}
    </span>
  );
}
