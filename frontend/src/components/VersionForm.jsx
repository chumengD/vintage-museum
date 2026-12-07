import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Markdown from "react-markdown";
import { api } from "../lib/api";
import { demoMode } from "../lib/features";
import { uploadScreenshot } from "../lib/backend-api";
import { useResource } from "../lib/useResource";
import { useDraft } from "../lib/useDraft";
import SelectField from "./SelectField";
import SeriesIcon from "./SeriesIcon";
import DatePicker from "./DatePicker";
import ImageUpload from "./ImageUpload";
import MarkdownEditor from "./MarkdownEditor";
import Modal from "./Modal";
import { ResourceState, ErrorMessage } from "./Feedback";
import { VersionSpecimenCard } from "./ArchiveOrnaments";
import { useI18n } from "./I18nContext";

function FormSection({ number, title, description, children }) {
  return (
    <section className="grid gap-6 border-t border-line py-7 md:grid-cols-[200px_1fr]">
      <div>
        <p className="eyebrow mb-3">{number}</p>
        <h2 className="text-2xl">{title}</h2>
        {description && <p className="muted mt-3 max-w-40">{description}</p>}
      </div>
      <div>{children}</div>
    </section>
  );
}

export default function VersionForm({ initial, draftId, editId }) {
  const { t, tCategory, tPlatform, localizeSeries, localizeError } = useI18n();
  const series = useResource("/series?includeVersions=false");
  const navigate = useNavigate();
  const draft = useDraft("version", draftId);
  const [form, setForm] = useState({
    seriesId: "",
    number: "",
    date: "",
    platform: "",
    images: [],
    caption: "",
    source: "",
    body: "",
    note: "",
    screenshotsOmitted: false,
    ...initial,
    screenshots: editId && !demoMode ? [] : initial.screenshots || [],
    editId,
  });
  const [existingScreenshots, setExistingScreenshots] = useState(
    () => initial.existingScreenshots || [],
  );
  const [choose, setChoose] = useState(!initial.seriesId);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedId, setSavedId] = useState(null);
  const submission = useRef({ id: null, uploaded: 0 });
  const field = (name, value) => {
    if (!submission.current.id) setForm((f) => ({ ...f, [name]: value }));
  };
  const selectedRaw = series.data?.find((s) => s.id === form.seriesId) || initial.series || null;
  const selected = selectedRaw ? localizeSeries(selectedRaw) : null;
  const selectedPlatform = form.platform || selectedRaw?.platforms?.[0] || "";
  const isRealDraft = !demoMode && !editId && Boolean(draft.draftId);

  async function handleSaveDraft() {
    setError("");
    if (
      form.date &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(form.date) ||
        isNaN(new Date(`${form.date}T00:00:00Z`)) ||
        new Date(`${form.date}T00:00:00Z`).toISOString().slice(0, 10) !== form.date)
    ) {
      setError(t("versionForm.validationFields"));
      return;
    }
    if (!demoMode && (form.body.length > 5000 || form.caption.length > 500)) {
      setError(t("versionForm.validationLengths"));
      return;
    }
    const saved = await draft.save({ ...form, platform: selectedPlatform });
    if (!demoMode && saved?.id && form.screenshots.length > 0) {
      setBusy(true);
      try {
        const uploadedItems = [];
        for (const img of form.screenshots) {
          const res = await uploadScreenshot(saved.id, img, form.caption);
          const s = res?.screenshot || {};
          uploadedItems.push({
            id: s.id || img.name,
            url: s.imageUrl || img.url,
            name: s.caption || img.name || t("versionDetail.defaultScreenshotName"),
          });
        }
        setExistingScreenshots((prev) => [...prev, ...uploadedItems]);
        setForm((f) => ({ ...f, screenshots: [], screenshotsOmitted: false }));
      } catch (err) {
        setError(localizeError(err.message));
      } finally {
        setBusy(false);
      }
    }
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    const parsedDate = new Date(`${form.date}T00:00:00Z`);
    if (
      !form.seriesId ||
      !form.number.trim() ||
      !selectedPlatform ||
      ((demoMode || form.date) &&
        (!/^\d{4}-\d{2}-\d{2}$/.test(form.date) ||
          isNaN(parsedDate) ||
          parsedDate.toISOString().slice(0, 10) !== form.date))
    ) {
      setError(t("versionForm.validationFields"));
      return;
    }
    if (!demoMode && (form.body.length > 5000 || form.caption.length > 500)) {
      setError(t("versionForm.validationLengths"));
      return;
    }
    setBusy(true);
    try {
      if (isRealDraft) {
        if (!submission.current.id) {
          await api(`/versions/${draft.draftId}`, {
            method: "PATCH",
            body: {
              ...form,
              platform: selectedPlatform,
              setScreenshotsOmitted: Boolean(form.screenshotsOmitted),
              expectedUpdatedAt: undefined,
            },
          });
        }
        if (form.screenshots.length > 0) {
          submission.current.id = draft.draftId;
          setSavedId(draft.draftId);
          while (submission.current.uploaded < form.screenshots.length) {
            await uploadScreenshot(
              draft.draftId,
              form.screenshots[submission.current.uploaded],
              form.caption,
            );
            submission.current.uploaded++;
          }
          submission.current = { id: null, uploaded: 0 };
          setSavedId(null);
          setForm((f) => ({ ...f, screenshots: [] }));
        }
        await api(`/versions/${draft.draftId}/publish`, { method: "POST" });
        navigate(`/versions/${draft.draftId}`);
        return;
      }

      const method = editId ? (demoMode ? "PUT" : "PATCH") : "POST";
      const data = submission.current.id
        ? { id: submission.current.id }
        : await api(editId ? `/versions/${editId}` : "/versions", {
            method,
            body: {
              ...form,
              platform: selectedPlatform,
              iconImage: form.images[0]?.url || initial.iconImage,
            },
          });
      if (!demoMode) {
        submission.current.id = data.id;
        setSavedId(data.id);
        while (submission.current.uploaded < form.screenshots.length) {
          await uploadScreenshot(
            data.id,
            form.screenshots[submission.current.uploaded],
            form.caption,
          );
          submission.current.uploaded++;
        }
      }
      await draft.remove();
      navigate(`/versions/${data.id}`);
    } catch (e) {
      const msg = localizeError(e.message);
      setError(
        submission.current.id
          ? t("versionForm.partialUploadError", {
              status: editId
                ? t("versionForm.partialSavedEdit")
                : t("versionForm.partialSavedCreate"),
              uploaded: submission.current.uploaded,
              total: form.screenshots.length,
              message: msg,
            })
          : msg,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <p className="muted">
          {t("versionForm.breadcrumbPrefix")} /{" "}
          {editId ? t("versionForm.breadcrumbEdit") : t("versionForm.breadcrumbNew")}
        </p>
        <div className="flex gap-3">
          <Link className="button" to={editId ? `/versions/${editId}` : "/series/new"}>
            {editId ? t("versionForm.backToVersion") : t("versionForm.switchToSeries")}
          </Link>
          <Link className="button" to="/drafts">
            {t("versionForm.myDrafts")}
          </Link>
        </div>
      </div>
      <p className="eyebrow">{t("versionForm.eyebrow")}</p>
      <div className="mb-7 mt-4 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-5xl font-bold">
            {editId ? t("versionForm.headingEdit") : t("versionForm.headingNew")}
          </h1>
          <p className="muted mt-4">{t("versionForm.subtitle")}</p>
        </div>
        <VersionSpecimenCard />
      </div>
      <form onSubmit={submit}>
        <fieldset disabled={busy || !!savedId}>
          <FormSection
            number="01"
            title={t("versionForm.sec1Title")}
            description={t("versionForm.sec1Desc")}
          >
            <ResourceState resource={series}>
              {selected && !choose ? (
                <div className="flex flex-wrap items-center gap-5 border border-ink p-4">
                  <SeriesIcon series={selected} />
                  <div className="flex-1">
                    <p className="text-xs text-vermilion">{t("versionForm.seriesRequired")}</p>
                    <h3 className="text-2xl">{selected.name}</h3>
                  </div>
                  {selected.category && (
                    <p className="muted">
                      {tCategory(selected.category)} ·{" "}
                      {t("home.versionsCount", { count: selected.count ?? 0 })}
                    </p>
                  )}
                  {!editId && !isRealDraft && (
                    <button className="button" type="button" onClick={() => setChoose(true)}>
                      {t("versionForm.changeSeries")}
                    </button>
                  )}
                </div>
              ) : (
                <SelectField
                  required
                  label={t("versionForm.seriesLabel")}
                  value={form.seriesId}
                  options={(series.data || []).map((s) => ({
                    value: s.id,
                    label: localizeSeries(s).name,
                  }))}
                  onChange={(v) => {
                    field("seriesId", v);
                    field(
                      "platform",
                      series.data.find((s) => s.id === v)?.platforms[0] || "Windows",
                    );
                    setChoose(false);
                  }}
                />
              )}
            </ResourceState>
          </FormSection>
          <FormSection number="02" title={t("versionForm.sec2Title")}>
            <div className="grid gap-5 sm:grid-cols-3">
              <label>
                {t("versionForm.versionNumber")}
                <input
                  required
                  maxLength={100}
                  className="input mt-2"
                  value={form.number}
                  onChange={(e) => field("number", e.target.value)}
                  placeholder={t("versionForm.versionPlaceholder")}
                />
              </label>
              <DatePicker
                value={form.date}
                required={demoMode}
                onChange={(v) => field("date", v)}
              />
              <SelectField
                required
                label={t("versionForm.platformLabel")}
                value={selectedPlatform}
                options={(selectedRaw?.platforms?.length
                  ? selectedRaw.platforms
                  : ["Windows", "macOS", "Linux", "Android", "iOS", "其他"]
                ).map((p) => ({
                  value: p,
                  label: tPlatform(p),
                }))}
                onChange={(v) => field("platform", v)}
              />
            </div>
          </FormSection>
          <FormSection
            number="03"
            title={t("versionForm.sec3Title")}
            description={t("versionForm.sec3Desc")}
          >
            <div className="grid gap-6 md:grid-cols-[180px_1fr]">
              <div className="md:border-r md:border-line md:pr-6">
                <p className="mb-3">{t("versionForm.versionIcon")}</p>
                {selected && !form.images.length && (
                  <div className="mb-4">
                    <SeriesIcon series={selected} />
                    <p className="muted mt-2">{t("versionForm.inheritIcon")}</p>
                  </div>
                )}
                {demoMode && (
                  <ImageUpload
                    label={t("versionForm.uploadVersionIcon")}
                    value={form.images}
                    onChange={(v) => field("images", v)}
                  />
                )}
              </div>
              <div className="space-y-4">
                {existingScreenshots.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs text-muted">
                      {t("drafts.existingScreenshots", { count: existingScreenshots.length })}
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {existingScreenshots.map((img, i) => (
                        <img
                          key={img.id || i}
                          src={img.url}
                          alt={img.name}
                          className="h-20 w-28 border border-line object-cover"
                        />
                      ))}
                    </div>
                  </div>
                )}
                <ImageUpload
                  multiple
                  label={
                    editId && !demoMode
                      ? t("versionForm.addScreenshots")
                      : t("versionForm.screenshots")
                  }
                  value={form.screenshots}
                  onChange={(v) => field("screenshots", v)}
                />
                {!demoMode && !editId && existingScreenshots.length === 0 && form.screenshots.length === 0 && (
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={Boolean(form.screenshotsOmitted)}
                      onChange={(e) => field("screenshotsOmitted", e.target.checked)}
                    />
                    <span>{t("drafts.screenshotsOmittedLabel")}</span>
                  </label>
                )}
                <label className="block">
                  {t("versionForm.captionLabel")}
                  <input
                    className="input mt-2"
                    value={form.caption}
                    maxLength={demoMode ? undefined : 500}
                    onChange={(e) => field("caption", e.target.value)}
                    placeholder={t("versionForm.captionPlaceholder")}
                  />
                </label>
                {demoMode && (
                  <label className="block">
                    {t("versionForm.sourceLabel")}
                    <input
                      className="input mt-2"
                      type="url"
                      value={form.source}
                      onChange={(e) => field("source", e.target.value)}
                      placeholder="https://www.mozilla.org/…"
                    />
                  </label>
                )}
                {!demoMode && <p className="muted">{t("versionForm.sourceRealNote")}</p>}
              </div>
            </div>
          </FormSection>
          <FormSection number="04" title={t("versionForm.sec4Title")}>
            <MarkdownEditor
              value={form.body}
              onChange={(v) => field("body", v)}
              placeholder={t("versionForm.bodyPlaceholder")}
            />
            <div className="mt-3 flex justify-between gap-3 text-xs text-muted">
              <p>{t("versionForm.markdownHint")}</p>
              <span>
                {demoMode ? t("versionForm.draftHintDemo") : t("versionForm.bodyLimitReal")}
              </span>
            </div>
            {editId && !demoMode && (
              <label className="mt-5 block">
                {t("versionForm.noteLabel")}
                <input
                  className="input mt-2"
                  maxLength={200}
                  value={form.note}
                  onChange={(e) => field("note", e.target.value)}
                  placeholder={t("versionForm.notePlaceholder")}
                />
              </label>
            )}
          </FormSection>
        </fieldset>
        <ErrorMessage>{error || draft.error}</ErrorMessage>
        {savedId && !busy && (
          <Link className="text-link mb-4 block" to={`/versions/${savedId}`}>
            {t("versionForm.viewPublished")}
          </Link>
        )}
        {draft.message && (
          <p role="status" className="mb-5 text-vermilion">
            {draft.message}{" "}
            <Link to="/drafts" className="text-link ml-2">
              {t("drafts.myDraftsLink")}
            </Link>
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-5 border-t border-ink pt-7">
          <p className="muted">
            {demoMode ? t("versionForm.footerDemo") : t("versionForm.footerReal")}
          </p>
          <div className="flex flex-wrap gap-3">
            {(!editId || demoMode) && (
              <button
                className="button"
                type="button"
                disabled={busy || draft.busy}
                onClick={handleSaveDraft}
              >
                {draft.busy ? t("drafts.saving") : t("createSeries.saveDraft")}
              </button>
            )}
            <button className="button" type="button" onClick={() => setPreview(true)}>
              {t("createSeries.preview")}
            </button>
            <button disabled={busy || draft.busy} className="button button-dark">
              {busy
                ? t("versionForm.saving")
                : savedId
                  ? t("versionForm.retryScreenshots")
                  : editId
                    ? t("versionForm.saveEdits")
                    : t("versionForm.publish")}
            </button>
          </div>
        </div>
      </form>
      <Modal
        open={preview}
        onOpenChange={setPreview}
        title={`${selected?.name || t("versionForm.previewTitle")} ${form.number}`}
        wide
      >
        <div className="p-7">
          <p className="muted">
            {form.date} / {tPlatform(selectedPlatform)}
          </p>
          {[...existingScreenshots, ...form.screenshots].map((img, i) => (
            <img key={i} src={img.url} alt={img.name} className="my-5 max-h-96 object-contain" />
          ))}
          <div className="prose">
            <Markdown>{form.body || t("versionForm.emptyBody")}</Markdown>
          </div>
        </div>
      </Modal>
    </>
  );
}
