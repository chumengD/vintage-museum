import { useState } from "react";
import { api } from "./api";
import { demoMode } from "./features";
import { useI18n } from "../components/I18nContext";

export function useDraft(type, initialId) {
  const { t, localizeError } = useI18n();
  const [draftId, setDraftId] = useState(initialId || null);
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
          id: draftId || undefined,
          type,
          data,
          title: data.name || data.number || t("drafts.untitled"),
        },
      });
      setDraftId(draft.id);
      setMessage(t("drafts.savedMessage"));
      return draft;
    } catch (e) {
      setError(localizeError(e.message));
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!draftId) return;
    if (demoMode) {
      await api(`/drafts/${draftId}`, { method: "DELETE" });
    }
  }

  return { draftId, save, remove, message, error, busy };
}
