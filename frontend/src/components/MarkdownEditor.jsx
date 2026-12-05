import { useRef, useState } from "react";
import Markdown from "react-markdown";
import { useI18n } from "./I18nContext";

export default function MarkdownEditor({ value, onChange, label, placeholder }) {
  const { t } = useI18n();
  const [preview, setPreview] = useState(false);
  const ref = useRef(null);

  function handleFormat(event) {
    const { before, after = "" } = event.currentTarget.dataset;
    const field = ref.current;
    const start = field.selectionStart,
      end = field.selectionEnd;
    onChange(value.slice(0, start) + before + value.slice(start, end) + after + value.slice(end));
    field.focus();
  }

  return (
    <div className="border border-line bg-card">
      <div className="flex flex-wrap items-center gap-1 border-b border-line p-2">
        <button
          className="px-2 py-1 text-sm"
          type="button"
          onClick={() => setPreview(!preview)}
          aria-pressed={preview}
        >
          {preview ? t("markdown.backToEdit") : t("markdown.preview")}
        </button>
        {!preview &&
          [
            ["B", "**", "**", t("markdown.bold")],
            ["I", "*", "*", t("markdown.italic")],
            ["H", "\n## ", "", t("markdown.heading")],
            ["≡", "\n- ", "", t("markdown.list")],
            [t("markdown.linkText"), "[", "](https://)", t("markdown.linkTitle")],
            [t("markdown.imageText"), `![${t("markdown.imageAlt")}](`, ")", t("markdown.imageTitle")],
          ].map(([text, before, after, title]) => (
            <button
              type="button"
              key={title}
              aria-label={title}
              className="px-2 py-1 hover:bg-wash"
              data-before={before}
              data-after={after}
              onClick={handleFormat}
            >
              {text}
            </button>
          ))}
        <span className="ml-auto px-2 text-xs text-vermilion">
          Markdown / {preview ? t("markdown.preview") : t("markdown.edit")}
        </span>
      </div>
      {preview ? (
        <div className="prose min-h-72 p-6">
          <Markdown>{value || t("markdown.empty")}</Markdown>
        </div>
      ) : (
        <textarea
          ref={ref}
          aria-label={label || t("markdown.defaultLabel")}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="min-h-72 w-full resize-y bg-transparent p-6 leading-8 placeholder:text-muted"
          placeholder={placeholder || t("markdown.defaultPlaceholder")}
        />
      )}
    </div>
  );
}
