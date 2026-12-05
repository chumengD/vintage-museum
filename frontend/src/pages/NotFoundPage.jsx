import { Link } from "react-router-dom";
import { useI18n } from "../components/I18nContext";

export default function NotFoundPage() {
  const { t } = useI18n();
  return (
    <div className="page py-20">
      <div className="mx-auto max-w-lg border border-ink bg-card shadow-[6px_6px_0_#1e1d1820]">
        <div
          aria-hidden="true"
          className="flex items-center justify-between border-b border-ink bg-wash px-4 py-2 font-mono text-xs text-muted"
        >
          <span>record_404.exe</span>
          <span className="tracking-widest">— □ ×</span>
        </div>
        <div className="px-8 py-12 text-center">
          <p className="eyebrow">{t("notFound.eyebrow")}</p>
          <h1 className="my-6 text-4xl">{t("notFound.title")}</h1>
          <Link className="button button-dark" to="/">
            {t("notFound.backHome")}
          </Link>
        </div>
      </div>
    </div>
  );
}
