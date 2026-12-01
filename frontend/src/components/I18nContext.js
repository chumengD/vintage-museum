import { createContext, useContext } from "react";
import {
  getLocale,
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

export const I18nContext = createContext(null);

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (ctx) return ctx;
  const locale = getLocale();
  return {
    locale,
    setLocale: () => {},
    toggleLocale: () => {},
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
  };
}
