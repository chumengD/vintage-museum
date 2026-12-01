import { useId, useState } from "react";
import { ImagePlus } from "lucide-react";
import { demoMode } from "../lib/features";
import { useI18n } from "./I18nContext";

export default function ImageUpload({ label, value = [], onChange, multiple = false }) {
  const { t } = useI18n();
  const id = useId();
  const [error, setError] = useState("");
  const maxMB = demoMode ? 10 : multiple ? 5 : 2;
  const types = demoMode ? ["image/png", "image/jpeg", "image/webp"] : ["image/png", "image/jpeg"];
  const formats = demoMode ? "PNG / JPG / WEBP" : "PNG / JPG";

  async function read(files) {
    setError("");
    const list = Array.from(files);
    if (list.some((f) => !types.includes(f.type) || f.size > maxMB * 1024 * 1024)) {
      setError(t("imageUpload.errorFormat", { formats, maxMB }));
      return;
    }
    try {
      const images = await Promise.all(
        list.map(
          (file) =>
            new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve({ name: file.name, url: reader.result });
              reader.onerror = reject;
              reader.readAsDataURL(file);
            }),
        ),
      );
      onChange(multiple ? [...value, ...images] : images.slice(0, 1));
    } catch {
      setError(t("imageUpload.errorRead"));
    }
  }

  return (
    <div>
      <label htmlFor={id} className="mb-3 block">
        {label}
      </label>
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          read(e.dataTransfer.files);
        }}
        className="border border-line bg-card"
      >
        <label
          htmlFor={id}
          className="flex min-h-32 cursor-pointer flex-col items-center justify-center gap-3 p-5 text-center hover:bg-wash"
        >
          <ImagePlus size={26} className="text-muted" />
          <span>{multiple ? t("imageUpload.dropMultiple") : t("imageUpload.uploadIcon")}</span>
          <span className="text-xs text-muted">
            {t("imageUpload.sizeLimit", { formats, maxMB })}
          </span>
          {!demoMode && (
            <span className="text-xs text-muted">
              {multiple ? t("imageUpload.dimMultiple") : t("imageUpload.dimSingle")}
            </span>
          )}
        </label>
        <input
          id={id}
          type="file"
          accept={types.join(",")}
          multiple={multiple}
          className="sr-only"
          onChange={(e) => {
            read(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {value.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-3">
          {value.map((img, i) => (
            <div key={`${img.name}-${i}`} className="relative">
              <img
                src={img.url}
                alt={img.name}
                className="h-24 w-32 border border-line object-contain"
              />
              <button
                type="button"
                className="absolute right-0 top-0 bg-ink px-2 text-card"
                aria-label={t("imageUpload.removeAria", { name: img.name })}
                onClick={() => onChange(value.filter((_, n) => n !== i))}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-vermilion">
          {error}
        </p>
      )}
    </div>
  );
}
