import { useAuth } from "./AuthContext";
import { useI18n } from "./I18nContext";

export default function RequireAuth({ children }) {
  const { user, loading, openLogin } = useAuth();
  const { t } = useI18n();
  if (loading)
    return (
      <p role="status" className="page">
        {t("auth.requireLoading")}
      </p>
    );
  if (!user)
    return (
      <div className="page py-24 text-center">
        <p className="eyebrow">ACCOUNT</p>
        <h1 className="my-5 text-4xl">{t("auth.requireTitle")}</h1>
        <p className="mb-6 text-muted">{t("auth.requireDesc")}</p>
        <button className="button button-dark" onClick={openLogin}>
          {t("nav.login")}
        </button>
      </div>
    );
  return children;
}
