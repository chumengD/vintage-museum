import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertDialog } from "radix-ui";
import { useResource } from "../lib/useResource";
import { api } from "../lib/api";
import { ResourceState, Empty, ErrorMessage } from "../components/Feedback";
import { DraftsDeskCard } from "../components/ArchiveOrnaments";
import { useI18n } from "../components/I18nContext";

export default function DraftsPage() {
  const { t, localizeDraft, localizeError } = useI18n();
  const resource = useResource("/drafts");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function remove(id) {
    setBusy(true);
    setError("");
    try {
      await api(`/drafts/${id}`, { method: "DELETE" });
      resource.reload();
    } catch (e) {
      setError(localizeError(e.message));
    } finally {
      setBusy(false);
    }
  }

  const drafts = (resource.data || []).map(localizeDraft);

  return (
    <div className="page">
      <p className="eyebrow">{t("drafts.eyebrow")}</p>
      <div className="my-7 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-5xl">{t("drafts.title")}</h1>
          <p className="muted mt-4">{t("drafts.subtitle")}</p>
        </div>
        <DraftsDeskCard count={drafts.length} />
      </div>
      <div className="mb-8 flex gap-3">
        <Link className="button button-dark" to="/publish">
          {t("drafts.newVersion")}
        </Link>
        <Link className="button" to="/series/new">
          {t("drafts.newSeries")}
        </Link>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      <ResourceState resource={resource}>
        {!drafts.length && <Empty>{t("drafts.empty")}</Empty>}
        {drafts.map((d) => (
          <article
            key={d.id}
            className="flex flex-wrap items-center gap-4 border-t border-line py-6"
          >
            <span className="eyebrow">
              {d.type === "series" ? t("drafts.typeSeries") : t("drafts.typeVersion")}
            </span>
            <div className="flex-1">
              <h2 className="text-2xl">{d.title}</h2>
              <p className="muted">{t("drafts.lastEdited", { date: d.updatedAt })}</p>
            </div>
            <Link
              className="text-link"
              to={`${d.type === "series" ? "/series/new" : "/publish"}?draft=${d.id}`}
            >
              {t("drafts.continueEdit")}
            </Link>
            <AlertDialog.Root>
              <AlertDialog.Trigger className="button" disabled={busy}>
                {t("drafts.delete")}
              </AlertDialog.Trigger>
              <AlertDialog.Portal>
                <AlertDialog.Overlay className="fixed inset-0 z-40 bg-ink/40" />
                <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-md -translate-x-1/2 -translate-y-1/2 border border-ink bg-card p-7">
                  <AlertDialog.Title className="font-serif text-2xl">
                    {t("drafts.deleteTitle")}
                  </AlertDialog.Title>
                  <AlertDialog.Description className="my-5 text-muted">
                    {t("drafts.deleteDesc", { title: d.title })}
                  </AlertDialog.Description>
                  <div className="flex justify-end gap-3">
                    <AlertDialog.Cancel className="button">{t("drafts.keep")}</AlertDialog.Cancel>
                    <AlertDialog.Action className="button button-red" onClick={() => remove(d.id)}>
                      {t("drafts.confirmDelete")}
                    </AlertDialog.Action>
                  </div>
                </AlertDialog.Content>
              </AlertDialog.Portal>
            </AlertDialog.Root>
          </article>
        ))}
      </ResourceState>
    </div>
  );
}
