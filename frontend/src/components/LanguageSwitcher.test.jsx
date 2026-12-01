import { describe, it, expect } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import App from "../App";
import I18nProvider from "./I18nProvider";
import DatePicker from "./DatePicker";
import TodayDate from "./TodayDate";
import NotFoundPage from "../pages/NotFoundPage";
import { LOCALE_STORAGE_KEY } from "../lib/i18n";
import { useState } from "react";

describe("Language switcher and English localization", () => {
  it("switches the entire site between Chinese and English from the top-right button and persists preference", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole("heading", { name: /软件.*时光馆/ })).toBeInTheDocument();
    expect(screen.getByText("Software Time Gallery")).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("zh-CN");
    expect(document.title).toBe("软件时光馆");

    const switchToEn = screen.getByRole("button", { name: "切换语言为英文" });
    expect(switchToEn).toHaveTextContent("EN");
    await user.click(switchToEn);

    expect(
      await screen.findByRole("heading", { name: /Software.*Time Gallery/ }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");
    expect(document.title).toBe("Software Time Gallery");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("en");
    expect(screen.getByRole("link", { name: /Browse All Series/ })).toBeInTheDocument();
    expect(screen.getByText(/Software Time Gallery · Maintained by the community/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();

    const switchToZh = screen.getByRole("button", { name: "Switch language to Chinese" });
    expect(switchToZh).toHaveTextContent("中文");
    await user.click(switchToZh);

    expect(await screen.findByRole("heading", { name: /软件.*时光馆/ })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("zh-CN");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("zh");
  });

  it("restores English locale from localStorage and translates SeriesListPage filters and header brand", async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    window.history.pushState({}, "", "/series");
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Browse All Series" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Software Time Gallery/ })).toBeInTheDocument();
    expect(await screen.findByText("Mozilla Firefox")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Graphics & Design/ }));
    expect(screen.getByText("Adobe Photoshop")).toBeInTheDocument();
    expect(screen.queryByText("Mozilla Firefox")).not.toBeInTheDocument();

    // Switching back to Chinese preserves the active category selection
    await user.click(screen.getByRole("button", { name: "Switch language to Chinese" }));
    expect(screen.getByRole("heading", { name: "浏览全部系列" })).toBeInTheDocument();
    expect(screen.getByText("Adobe Photoshop")).toBeInTheDocument();
    expect(screen.queryByText("Mozilla Firefox")).not.toBeInTheDocument();
  });

  it("localizes AuthDialog error messages in English", async () => {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "en");
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole("button", { name: "Sign in" }));
    const dialog = screen.getByRole("dialog", { name: "Account" });
    expect(dialog).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/Email Address/), "museum@example.com");
    await user.type(within(dialog).getByLabelText(/02\s*Password/), "wrong");
    await user.click(within(dialog).getByRole("button", { name: /^Sign in$/ }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Incorrect email or password.",
    );
  });

  it("renders standalone components cleanly in English via I18nProvider", async () => {
    function DateFixture() {
      const [value, setValue] = useState("2010-01-21");
      return (
        <I18nProvider initialLocale="en">
          <MemoryRouter>
            <TodayDate />
            <DatePicker value={value} onChange={setValue} />
            <NotFoundPage />
          </MemoryRouter>
        </I18nProvider>
      );
    }

    const user = userEvent.setup();
    render(<DateFixture />);

    expect(screen.getByLabelText(/^Today's date: \d{4}-\d{2}-\d{2}$/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "This page has not been archived yet." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to Home →" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Open calendar picker" }));
    expect(screen.getByRole("dialog", { name: "Select release date" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear" }));
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(screen.getByLabelText("Release Date *")).toHaveValue(""));
  });
});
