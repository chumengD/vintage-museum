import { useState } from "react";
import { api } from "./api";
import { useI18n } from "../components/I18nContext";

export function useDraft(type, initialId) {
  const { t, localizeError } = useI18n();
  const [draftId, setDraftId] = useState(initialId);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(data) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const draft = await api("/drafts", {
        method: "POST",
        body: {
          id: draftId,
          type,
          data,
          title: data.name || data.number || t("drafts.untitled"),
        },
      });
      setDraftId(draft.id);
      setMessage(t("drafts.savedMessage"));
    } catch (e) {
      setError(localizeError(e.message));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (draftId) await api(`/drafts/${draftId}`, { method: "DELETE" });
  }

  return { save, remove, message, error, busy };
}
