import { useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { useI18n } from "./I18nContext";
import { api } from "../lib/api";
import { demoMode } from "../lib/features";

export default function FavoriteButton({ itemKey, label, initialSaved, onChange }) {
  const { user, requireAuth } = useAuth();
  const { t, localizeError } = useI18n();
  const [override, setOverride] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const targetLabel = label || t("favorite.defaultLabel");

  const saved = !user
    ? false
    : override && override.key === itemKey && override.userId === user.id
      ? override.saved
      : Boolean(initialSaved);

  useEffect(() => {
    let active = true;
    if (demoMode && user && initialSaved === undefined) {
      api("/favorites")
        .then((items) => {
          if (active) {
            setOverride({
              key: itemKey,
              userId: user.id,
              saved: items.some((i) => i.key === itemKey),
            });
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [user, itemKey, initialSaved]);

  async function toggle() {
    if (!requireAuth()) return;
    setBusy(true);
    setError("");
    const nextSaved = !saved;
    try {
      const data = await api("/favorites", {
        method: "POST",
        body: { key: itemKey, saved: nextSaved },
      });
      setOverride({ key: itemKey, userId: user.id, saved: data.saved });
      onChange?.(data.saved);
    } catch (e) {
      setError(localizeError(e.message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        className="button whitespace-nowrap"
        disabled={busy}
        onClick={toggle}
        aria-pressed={saved}
      >
        {saved ? t("favorite.saved") : t("favorite.save", { label: targetLabel })}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-xs text-vermilion">
          {error}
        </p>
      )}
    </div>
  );
}
