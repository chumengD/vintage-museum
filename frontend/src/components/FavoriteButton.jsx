import { useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { useI18n } from "./I18nContext";
import { api } from "../lib/api";
import { demoMode } from "../lib/features";

export default function FavoriteButton({ itemKey, label, initialSaved, onChange }) {
  const { user, requireAuth } = useAuth();
  const { t, localizeError } = useI18n();
  const [saved, setSaved] = useState(initialSaved || false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const targetLabel = label || t("favorite.defaultLabel");

  useEffect(() => {
    let active = true;
    if (demoMode && user && initialSaved === undefined)
      api("/favorites")
        .then((items) => {
          if (active) setSaved(items.some((i) => i.key === itemKey));
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, itemKey, initialSaved]);

  async function toggle() {
    if (!requireAuth()) return;
    setBusy(true);
    setError("");
    try {
      const data = await api("/favorites", {
        method: "POST",
        body: { key: itemKey },
      });
      setSaved(data.saved);
      onChange?.(data.saved);
    } catch (e) {
      setError(localizeError(e.message));
    } finally {
      setBusy(false);
    }
  }

  if (!demoMode) return null;
  return (
    <div>
      <button
        className="button whitespace-nowrap"
        disabled={busy}
        onClick={toggle}
        aria-pressed={!!user && saved}
      >
        {user && saved ? t("favorite.saved") : t("favorite.save", { label: targetLabel })}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-xs text-vermilion">
          {error}
        </p>
      )}
    </div>
  );
}
