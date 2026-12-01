import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getStoredLocale,
  setActiveLocale,
  translate,
  translateCategory,
  translatePlatform,
  translateYears,
  localizeSeries,
  localizeVersion,
  localizeAuthor,
  localizeComment,
  localizeDraft,
  localizeProfile,
  localizeError,
} from "../lib/i18n";
import { I18nContext } from "./I18nContext";

export default function I18nProvider({ children, initialLocale }) {
  const [locale, setLocaleState] = useState(() => {
    const start = initialLocale ? setActiveLocale(initialLocale) : setActiveLocale(getStoredLocale());
    return start;
  });

  const setLocale = useCallback((next) => {
    setLocaleState(setActiveLocale(next));
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => setActiveLocale(prev === "zh" ? "en" : "zh"));
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale === "en" ? "en" : "zh-CN";
    document.title = translate(locale, "brand.name");
    const meta = document.querySelector('meta[name="description"]');
    if (meta) {
      meta.setAttribute("content", translate(locale, "brand.metaDescription"));
    }
  }, [locale]);

  const value = useMemo(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      t: (key, params) => translate(locale, key, params),
      tCategory: (category) => translateCategory(locale, category),
      tPlatform: (platform) => translatePlatform(locale, platform),
      tYears: (years) => translateYears(locale, years),
      localizeSeries: (series) => localizeSeries(locale, series),
      localizeVersion: (version) => localizeVersion(locale, version),
      localizeAuthor: (name) => localizeAuthor(locale, name),
      localizeComment: (comment) => localizeComment(locale, comment),
      localizeDraft: (draft) => localizeDraft(locale, draft),
      localizeProfile: (profile) => localizeProfile(locale, profile),
      localizeError: (message) => localizeError(locale, message),
    }),
    [locale, setLocale, toggleLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
