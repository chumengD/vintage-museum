import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { useI18n } from "./I18nContext";

export default function SearchBar({ onSearch, initialValue = "", placeholder }) {
  const { t } = useI18n();
  const [value, setValue] = useState(initialValue);
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(value.trim());
      }}
      className="flex items-center gap-4 border-y border-ink py-3 md:gap-6"
    >
      <span className="eyebrow hidden sm:block">{t("search.eyebrow")}</span>
      <input
        aria-label={t("search.ariaLabel")}
        className="min-w-0 flex-1 bg-transparent py-3 font-serif text-lg focus-visible:outline-none placeholder:text-muted md:text-2xl"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder || t("search.defaultPlaceholder")}
      />
      <span className="hidden font-mono text-xs text-muted lg:block">{t("search.example")}</span>
      <button aria-label={t("search.submitAria")} className="button button-dark h-12 w-12 shrink-0 p-0">
        <ArrowRight size={22} />
      </button>
    </form>
  );
}
