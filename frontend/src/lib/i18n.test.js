import { describe, it, expect } from "vitest";
import {
  LOCALE_STORAGE_KEY,
  dictionaries,
  getLocale,
  getStoredLocale,
  localizeAuthor,
  localizeComment,
  localizeDraft,
  localizeError,
  localizeProfile,
  localizeSeries,
  localizeVersion,
  normalizeLocale,
  resetLocale,
  setActiveLocale,
  translate,
  translateCategory,
  translatePlatform,
  translateYears,
} from "./i18n";

describe("i18n unit utilities", () => {
  it("maintains complete key and placeholder parity between zh and en dictionaries", () => {
    const zhKeys = Object.keys(dictionaries.zh).sort();
    const enKeys = Object.keys(dictionaries.en).sort();
    expect(enKeys).toEqual(zhKeys);

    const placeholders = (str) =>
      [...new Set([...str.matchAll(/\{(\w+)(?:\|[^}]+)?\}/g)].map((m) => m[1]))].sort();
    for (const key of zhKeys) {
      expect(dictionaries.zh[key].trim().length, `empty zh key: ${key}`).toBeGreaterThan(0);
      expect(dictionaries.en[key].trim().length, `empty en key: ${key}`).toBeGreaterThan(0);
      expect(placeholders(dictionaries.en[key]), `placeholder mismatch for ${key}`).toEqual(
        placeholders(dictionaries.zh[key]),
      );
    }
  });

  it("defines the official Chinese and English brand names", () => {
    expect(translate("zh", "brand.name")).toBe("软件时光馆");
    expect(translate("zh", "brand.heroSubtitle")).toBe("Software Museum");
    expect(translate("zh", "brand.headerMono")).toBe("SOFTWARE MUSEUM");
    expect(translate("en", "brand.name")).toBe("Software Museum");
  });

  it("interpolates template parameters, handles English singular/plural, and falls back safely", () => {
    expect(translate("zh", "home.versionsCount", { count: 12 })).toBe("12 个版本");
    expect(translate("en", "home.versionsCount", { count: 1 })).toBe("1 version");
    expect(translate("en", "home.versionsCount", { count: 12 })).toBe("12 versions");
    expect(translate("en", "home.indexMeta", { count: 1 })).toBe(
      "1 clipping · Sorted by recently updated",
    );
    expect(translate("en", "home.indexMeta", { count: 6 })).toBe(
      "6 clippings · Sorted by recently updated",
    );
    expect(translate("en", "unknown.key.path")).toBe("unknown.key.path");
  });

  it("persists, reads, normalizes, and resets locale state", () => {
    resetLocale();
    expect(getLocale()).toBe("zh");
    expect(getStoredLocale()).toBe("zh");
    expect(normalizeLocale("fr")).toBe("zh");
    expect(normalizeLocale("en")).toBe("en");

    setActiveLocale("en");
    expect(getLocale()).toBe("en");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(getStoredLocale()).toBe("en");

    window.localStorage.setItem(LOCALE_STORAGE_KEY, "invalid");
    expect(getStoredLocale()).toBe("zh");

    resetLocale();
    expect(getLocale()).toBe("zh");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBeNull();
  });

  it("translates categories, platforms, and year labels without mutating Chinese mode", () => {
    expect(translateCategory("zh", "网络浏览")).toBe("网络浏览");
    expect(translateCategory("en", "网络浏览")).toBe("Web Browsers");
    expect(translateCategory("en", "全部系列")).toBe("All Series");
    expect(translateCategory("en", "其他")).toBe("Other");

    expect(translatePlatform("en", "Windows")).toBe("Windows");
    expect(translatePlatform("en", "其他")).toBe("Other");
    expect(translatePlatform("zh", "其他")).toBe("其他");

    expect(translateYears("en", "年代待补充")).toBe("Year TBD");
    expect(translateYears("en", "新入藏")).toBe("New Entry");
    expect(translateYears("en", "2002—2025")).toBe("2002—2025");
  });

  it("localizes demo seed records in English while preserving custom user content", () => {
    const seedSeries = {
      id: "ttplayer",
      name: "千千静听",
      description: "本地播放器的黄金年代，歌词窗与均衡器。",
      years: "2002—2013",
    };
    expect(localizeSeries("zh", seedSeries)).toEqual(seedSeries);
    expect(localizeSeries("en", seedSeries)).toMatchObject({
      name: "TTPlayer",
      description: "The golden era of local music players: floating lyrics windows and equalizers.",
    });

    const customSeries = {
      id: "custom-1",
      name: "我的复古软件",
      description: "用户自定义介绍",
      years: "新入藏",
    };
    expect(localizeSeries("en", customSeries)).toMatchObject({
      name: "我的复古软件",
      description: "用户自定义介绍",
      years: "New Entry",
    });

    const seedVersion = {
      id: "winamp-1.0",
      number: "1.0",
      series: { id: "winamp", name: "Winamp", description: "", years: "" },
      body: "## Winamp 1.0\n\n记录这个版本的界面、功能与使用记忆。\n\n> 这是一份演示档案，欢迎补充可核实的历史资料。",
      caption: "Windows 下的默认工具栏与起始页（界面示意）",
    };
    const enVersion = localizeVersion("en", seedVersion);
    expect(enVersion.body).toContain("Documenting the interface, features, and memories");
    expect(enVersion.caption).toContain("Default toolbar and start page on Windows");

    const editedVersion = { ...seedVersion, body: "## Custom User Notes" };
    expect(localizeVersion("en", editedVersion).body).toBe("## Custom User Notes");

    expect(localizeAuthor("en", "林行舟")).toBe("Lin Xingzhou");
    expect(localizeAuthor("en", "CustomUser")).toBe("CustomUser");
    expect(
      localizeComment("en", {
        author: "陈默",
        body: "发布日期已按官方 Release Notes 核对，中文版编译时间仍需要更多资料。",
      }),
    ).toMatchObject({
      author: "Chen Mo",
      body: expect.stringContaining("Release date verified"),
    });
    expect(localizeDraft("en", { title: "软件时光馆 · 平台筛选交互说明" }).title).toBe(
      "Software Museum · Platform Filter Notes",
    );
    expect(
      localizeProfile("en", {
        displayName: "林行舟",
        location: "上海",
        bio: "在做软件考古。收集安装包、旧截图与论坛帖子，偶尔写一点版本史。相信界面也是史料。",
      }),
    ).toMatchObject({
      displayName: "Lin Xingzhou",
      location: "Shanghai",
      bio: expect.stringContaining("software archaeology"),
    });
    expect(localizeError("en", "邮箱或密码错误。")).toBe("Incorrect email or password.");
    expect(localizeError("en", "验证码无效或已过期，请重新获取")).toBe(
      "Verification code is invalid or expired. Please request a new one.",
    );
    expect(localizeError("en", "邮箱格式不正确；验证码必须为 6 位数字")).toBe(
      "Please enter a valid email address.; Verification code must be 6 digits.",
    );
    expect(localizeError("en", "Custom backend error")).toBe("Custom backend error");
  });
});
