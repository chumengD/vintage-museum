import MultiSelectField from "./MultiSelectField";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Markdown from "react-markdown";
import { categories, platforms } from "../lib/catalog";
import { api } from "../lib/api";
import { demoMode } from "../lib/features";
import { useDraft } from "../lib/useDraft";
import MarkdownEditor from "./MarkdownEditor";
import SelectField from "./SelectField";
import ImageUpload from "./ImageUpload";
import SeriesIcon from "./SeriesIcon";
import Modal from "./Modal";
import { ErrorMessage } from "./Feedback";
import { RetroQuoteCard } from "./ArchiveOrnaments";
import { useI18n } from "./I18nContext";

export default function CreateForm({ initial = {}, draftId, editId }) {
  const { t, tCategory, tPlatform, localizeError } = useI18n();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    tags: "",
    description: "",
    category: "",
    platforms: [],
    sources: [""],
    images: [],
    note: "",
    ...initial,
  });
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(null);
  const [busy, setBusy] = useState(false);
  const draft = useDraft("series", draftId);
  const field = (name, value) => setForm((f) => ({ ...f, [name]: value }));
  const isEditing = Boolean(editId);
  const isRealDraft = !demoMode && !isEditing && Boolean(draft.draftId);
  const preserveIconOnly = isRealDraft || (!demoMode && isEditing);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setConflict(null);
    if (!form.name.trim() || !form.category || !form.platforms.length) {
      setError(t("createSeries.validationBasic"));
      return;
    }
    if (!demoMode && (!form.description.trim() || form.description.trim().length > 1000)) {
      setError(t("createSeries.validationDesc"));
      return;
    }
    if (isEditing && form.note.trim().length > 200) {
      setError(t("createSeries.validationNote"));
      return;
    }
    setBusy(true);
    try {
      if (isEditing) {
        await api(`/series/${editId}`, {
          method: "PATCH",
          body: {
            name: form.name,
            description: form.description,
            category: form.category,
            platforms: form.platforms,
            expectedUpdatedAt: form.expectedUpdatedAt,
            ...(form.note.trim() ? { note: form.note.trim() } : {}),
            ...(demoMode && form.images[0]?.url ? { iconImage: form.images[0].url } : {}),
          },
        });
        navigate(`/series/${editId}`);
        return;
      }
      if (isRealDraft) {
        await api(`/series/${draft.draftId}`, {
          method: "PATCH",
          body: {
            name: form.name,
            description: form.description,
            category: form.category,
            platforms: form.platforms,
          },
        });
        const published = await api(`/series/${draft.draftId}/publish`, { method: "POST" });
        navigate(`/series/${published.id}`);
        return;
      }
      const item = await api("/series", {
        method: "POST",
        body: {
          ...form,
          tags: form.tags
            .split(/[,，]/)
            .map((tag) => tag.trim())
            .filter(Boolean),
          iconImage: form.images[0]?.url,
          source: form.sources.filter(Boolean).join("\n"),
        },
      });
      await draft.remove();
      navigate(`/series/${item.id}`);
    } catch (e) {
      setError(localizeError(e.message));
      setConflict(e.code === "SERIES_ALREADY_EXISTS" ? e.details : null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <p className="eyebrow">{isEditing ? t("createSeries.editEyebrow") : t("createSeries.eyebrow")}</p>
        <Link className="button" to={isEditing ? `/series/${editId}` : "/drafts"}>
          {isEditing ? t("createSeries.backToSeries") : t("versionForm.myDrafts")}
        </Link>
      </div>
      <div className="my-6 flex flex-wrap items-end justify-between gap-6 border-b-2 border-ink pb-7">
        <div>
          <h1 className="text-4xl leading-snug md:text-5xl">
            {isEditing ? t("createSeries.editTitle") : t("createSeries.title")}
          </h1>
          <p className="muted mt-3">
            {isEditing ? t("createSeries.editSubtitle") : t("createSeries.subtitle")}
          </p>
        </div>
        <RetroQuoteCard
          title="setup.exe"
          quote={t("ornament.setupQuote")}
          note={t("ornament.setupNote")}
        />
      </div>
      <form onSubmit={submit}>
        <div className="my-7 grid gap-8 bg-wash p-6 md:grid-cols-[160px_1fr] md:p-8">
          {preserveIconOnly ? (
            <div>
              <p className="mb-3 text-sm">{t("createSeries.iconLabel")}</p>
              <SeriesIcon
                series={{
                  name: form.name || t("createSeries.untitled"),
                  icon: (form.name || t("brand.seal")).slice(0, 2),
                  iconImage: form.iconImage || initial.iconImage || form.images[0]?.url,
                }}
                large
              />
              <p className="muted mt-3 text-xs">
                {isEditing ? t("createSeries.editIconNote") : t("drafts.existingIconNote")}
              </p>
            </div>
          ) : (
            <ImageUpload
              label={t("createSeries.iconLabel")}
              value={form.images}
              onChange={(v) => field("images", v)}
            />
          )}
          <div>
            <label className="block">
              {t("createSeries.nameLabel")}
              <input
                required
                maxLength={100}
                className="input my-2 font-serif text-2xl"
                placeholder={t("createSeries.namePlaceholder")}
                value={form.name}
                onChange={(e) => field("name", e.target.value)}
              />
            </label>
            <p className="muted mb-5">{t("createSeries.nameHint")}</p>
            {demoMode && (
              <label className="block">
                {t("createSeries.tagsLabel")}
                <input
                  className="input mt-2"
                  placeholder={t("createSeries.tagsPlaceholder")}
                  value={form.tags}
                  onChange={(e) => field("tags", e.target.value)}
                />
              </label>
            )}
          </div>
        </div>
        <div className="grid gap-8 md:grid-cols-[1.4fr_1fr]">
          <section>
            <h2 className="mb-6 flex gap-4 text-2xl">
              <span className="eyebrow">01</span>
              {t("createSeries.storyHeading")}
            </h2>
            <MarkdownEditor
              label={demoMode ? t("createSeries.descLabelDemo") : t("createSeries.descLabelReal")}
              value={form.description}
              onChange={(v) => field("description", v)}
            />
            <div
              aria-hidden="true"
              className="mt-5 hidden items-center justify-between border-t border-line pt-4 font-mono text-xs text-muted md:flex"
            >
              <span className="font-serif text-sm text-muted">{t("ornament.dialupQuote")}</span>
              <span>MODEM · 56K</span>
            </div>
          </section>
          <section className="space-y-5 md:border-l md:border-line md:pl-8">
            <h2 className="mb-6 flex gap-4 text-2xl">
              <span className="eyebrow">02</span>
              {t("createSeries.indexHeading")}
            </h2>
            <SelectField
              label={t("createSeries.categoryLabel")}
              required
              value={form.category}
              onChange={(v) => field("category", v)}
              options={categories.map((c) => ({ value: c, label: tCategory(c) }))}
              placeholder={t("createSeries.categoryPlaceholder")}
            />
            <MultiSelectField
              label={t("createSeries.platformsLabel")}
              value={form.platforms}
              onChange={(value) => field("platforms", value)}
              options={platforms.map((p) => ({ value: p, label: tPlatform(p) }))}
            />
            {isEditing && (
              <label className="block">
                <span className="mb-2 block">{t("createSeries.noteLabel")}</span>
                <input
                  className="input"
                  maxLength={200}
                  value={form.note}
                  onChange={(e) => field("note", e.target.value)}
                  placeholder={t("createSeries.notePlaceholder")}
                />
              </label>
            )}
            {demoMode && (
              <>
                {form.sources.map((source, i) => (
                  <label key={i} className="block">
                    {i
                      ? t("createSeries.sourceExtra", { index: i + 1 })
                      : t("createSeries.sourcePrimary")}
                    <input
                      className="input mt-2"
                      type="url"
                      placeholder="https://"
                      value={source}
                      onChange={(e) =>
                        field(
                          "sources",
                          form.sources.map((v, n) => (n === i ? e.target.value : v)),
                        )
                      }
                    />
                  </label>
                ))}
                <p className="muted">{t("createSeries.sourceHint")}</p>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => field("sources", [...form.sources, ""])}
                >
                  {t("createSeries.addSource")}
                </button>
              </>
            )}
          </section>
        </div>
        <ErrorMessage>{error || draft.error}</ErrorMessage>
        {conflict?.existingSeriesId && (
          <p className="my-4">
            {t("createSeries.duplicateHint", { name: conflict.existingSeriesName })}
            <Link className="text-link" to={`/series/${conflict.existingSeriesId}`}>
              {t("createSeries.duplicateLink")}
            </Link>
          </p>
        )}
        {draft.message && (
          <p role="status" className="my-5 text-vermilion">
            {draft.message}{" "}
            <Link to="/drafts" className="text-link ml-2">
              {t("drafts.myDraftsLink")}
            </Link>
          </p>
        )}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-5 border-t border-ink pt-6">
          <p className="muted">
            {isEditing ? t("createSeries.editFooterNote") : t("createSeries.footerNote")}
          </p>
          <div className="flex flex-wrap gap-3">
            {!isEditing && (
              <button
                className="button"
                type="button"
                disabled={busy || draft.busy}
                onClick={() => draft.save(form)}
              >
                {draft.busy ? t("drafts.saving") : t("createSeries.saveDraft")}
              </button>
            )}
            <button className="button" type="button" onClick={() => setPreview(true)}>
              {t("createSeries.preview")}
            </button>
            <button disabled={busy || draft.busy} className="button button-red">
              {isEditing
                ? busy
                  ? t("createSeries.savingChanges")
                  : t("createSeries.saveChanges")
                : busy
                  ? t("createSeries.submitting")
                  : isRealDraft
                    ? t("drafts.publishDraftSeries")
                    : t("createSeries.submit")}
            </button>
          </div>
        </div>
      </form>
      <Modal
        open={preview}
        onOpenChange={setPreview}
        title={form.name || t("createSeries.untitled")}
      >
        <div className="p-6">
          <p className="muted">
            {tCategory(form.category)} · {form.platforms.map(tPlatform).join(" / ")}
          </p>
          <div className="prose">
            <Markdown>{form.description || t("createSeries.emptyStory")}</Markdown>
          </div>
        </div>
      </Modal>
    </>
  );
}
