import { useI18n } from "./I18nContext";

export function ResourceState({ resource, children }) {
  const { t, localizeError } = useI18n();
  if (resource.loading)
    return (
      <div role="status" className="py-20 text-center text-muted">
        {t("feedback.loading")}
      </div>
    );
  if (resource.error)
    return (
      <div role="alert" className="border border-line p-8 text-center">
        <p className="mb-4 text-vermilion">{localizeError(resource.error)}</p>
        <button className="button" onClick={resource.reload}>
          {t("feedback.reload")}
        </button>
      </div>
    );
  return children;
}

export function Empty({ children }) {
  const { t } = useI18n();
  return (
    <p className="border-y border-line py-14 text-center text-muted">
      {children ?? t("feedback.emptyDefault")}
    </p>
  );
}

export function ErrorMessage({ children }) {
  return children ? (
    <p role="alert" className="my-4 border-l-2 border-vermilion bg-wash px-4 py-2 text-vermilion">
      {children}
    </p>
  ) : null;
}
