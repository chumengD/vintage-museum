import { useId, useState } from "react";
import { api } from "../lib/api";
import { demoMode } from "../lib/features";
import { useAuth } from "./AuthContext";
import { useI18n } from "./I18nContext";
import { ErrorMessage } from "./Feedback";
import UserAvatar from "./UserAvatar";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const AVATAR_TYPES = ["image/png", "image/jpeg"];

function readDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("read failed"));
    reader.readAsDataURL(file);
  });
}

export default function ProfileEditor({ profile, onSaved, onAvatarChanged }) {
  const { setUser } = useAuth();
  const { t, localizeError } = useI18n();
  const fileInputId = useId();
  const initialDisplayName = demoMode
    ? profile.displayName || ""
    : profile.rawDisplayName !== undefined
      ? profile.rawDisplayName
      : profile.displayName === profile.handle
        ? ""
        : profile.displayName || "";
  const initialBio = profile.bio || "";

  const [form, setForm] = useState({
    displayName: initialDisplayName,
    location: profile.location || "",
    website: profile.website || "",
    bio: initialBio,
  });
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl || null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarStatus, setAvatarStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleAvatarSelect(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type) || file.size > MAX_AVATAR_BYTES) {
      setError(t("profile.avatarInvalid"));
      return;
    }
    setAvatarBusy(true);
    setError("");
    setAvatarStatus("");
    try {
      const payload = demoMode ? { url: await readDataUrl(file) } : { file };
      const updated = await api("/profile/avatar", { method: "POST", body: payload });
      const nextAvatar = updated?.avatarUrl || null;
      setAvatarUrl(nextAvatar);
      setUser((prev) => (prev ? { ...prev, ...updated } : updated));
      setAvatarStatus(t("profile.avatarUpdated"));
      onAvatarChanged?.(nextAvatar);
    } catch (err) {
      setError(localizeError(err.message));
    } finally {
      setAvatarBusy(false);
    }
  }

  async function handleAvatarRemove() {
    setAvatarBusy(true);
    setError("");
    setAvatarStatus("");
    try {
      await api("/profile/avatar", { method: "DELETE" });
      setAvatarUrl(null);
      setUser((prev) => (prev ? { ...prev, avatarUrl: null } : prev));
      setAvatarStatus(t("profile.avatarRemoved"));
      onAvatarChanged?.(null);
    } catch (err) {
      setError(localizeError(err.message));
    } finally {
      setAvatarBusy(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setError("");

    if (!demoMode) {
      const nextName = form.displayName.trim();
      const nextBio = form.bio.trim();
      const patch = {};
      if (nextName !== initialDisplayName.trim()) patch.displayName = nextName;
      if (nextBio !== initialBio.trim()) patch.bio = nextBio;
      if (Object.keys(patch).length === 0) {
        onSaved();
        return;
      }
      setBusy(true);
      try {
        const updated = await api("/profile", { method: "PATCH", body: patch });
        setUser((prev) => (prev ? { ...prev, ...updated, avatarUrl } : updated));
        onSaved();
      } catch (err) {
        setError(localizeError(err.message));
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      const updated = await api("/profile", { method: "PATCH", body: form });
      setUser((prev) => (prev ? { ...prev, ...updated } : updated));
      onSaved();
    } catch (err) {
      setError(localizeError(err.message));
    } finally {
      setBusy(false);
    }
  }

  const previewName = form.displayName.trim() || profile.handle || profile.displayName;

  return (
    <form className="space-y-5 p-6" onSubmit={submit}>
      <div className="border-b border-line pb-5">
        <p className="mb-3 text-sm font-medium">{t("profile.avatarLabel")}</p>
        <div className="flex flex-wrap items-center gap-4">
          <UserAvatar name={previewName} avatarUrl={avatarUrl} size="md" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap gap-2">
              <label
                htmlFor={fileInputId}
                className={`button cursor-pointer ${avatarBusy ? "pointer-events-none opacity-60" : ""}`}
              >
                {avatarBusy ? t("profile.uploadingAvatar") : t("profile.uploadAvatar")}
              </label>
              <input
                id={fileInputId}
                type="file"
                accept="image/png,image/jpeg"
                disabled={avatarBusy}
                className="sr-only"
                onChange={handleAvatarSelect}
              />
              {avatarUrl && (
                <button
                  type="button"
                  className="button"
                  disabled={avatarBusy}
                  onClick={handleAvatarRemove}
                >
                  {t("profile.removeAvatar")}
                </button>
              )}
            </div>
            <p className="muted text-xs">{t("profile.avatarHint")}</p>
            {avatarStatus && (
              <p role="status" className="text-xs text-vermilion">
                {avatarStatus}
              </p>
            )}
          </div>
        </div>
      </div>

      {demoMode ? (
        <>
          {[
            ["displayName", t("profile.fieldName"), "text"],
            ["location", t("profile.fieldLocation"), "text"],
            ["website", t("profile.fieldWebsite"), "url"],
          ].map(([key, label, type]) => (
            <label key={key} className="block">
              {label}
              <input
                className="input mt-2"
                required={key === "displayName"}
                type={type}
                maxLength={100}
                value={form[key] || ""}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            </label>
          ))}
        </>
      ) : (
        <div>
          <label className="block">
            {t("profile.fieldDisplayName")}
            <input
              className="input mt-2"
              type="text"
              maxLength={40}
              placeholder={profile.handle ? `@${profile.handle}` : ""}
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            />
          </label>
          <p className="muted mt-1 text-xs">
            {t("profile.displayNameHint", { handle: profile.handle || "" })}
          </p>
        </div>
      )}

      <div>
        <label className="block">
          {t("profile.fieldBio")}
          <textarea
            className="input mt-2 min-h-24"
            maxLength={demoMode ? 500 : 200}
            placeholder={t("profile.bioPlaceholder")}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
          />
        </label>
        {!demoMode && (
          <p className="muted mt-1 text-right font-mono text-xs">{form.bio.length} / 200</p>
        )}
      </div>

      <ErrorMessage>{error}</ErrorMessage>
      <button className="button button-dark" disabled={busy || avatarBusy}>
        {busy ? t("profile.saving") : t("profile.save")}
      </button>
    </form>
  );
}
