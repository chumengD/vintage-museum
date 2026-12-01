import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import I18nProvider from "./I18nProvider";
import AuthProvider from "./AuthProvider";
import SeriesContent from "./SeriesContent";
import BrowserExhibit from "./BrowserExhibit";

const sampleSeries = {
  id: "firefox",
  name: "Mozilla Firefox",
  icon: "Ff",
  category: "网络浏览",
  description: "从 Phoenix 到 Firefox，记录开放网络的界面与变迁。",
  count: 5,
  years: "2002—2025",
  platforms: ["Windows", "macOS"],
  versions: [
    { id: "ff-1", number: "1.0", platform: "Windows", date: "2004-11-09" },
    { id: "ff-2", number: "2.0", platform: "Windows", date: "2006-10-24" },
    { id: "ff-3", number: "3.0", platform: "Windows", date: "2008-06-17" },
    { id: "ff-36", number: "3.6", platform: "Windows", date: "2010-01-21" },
    { id: "ff-4", number: "4.0", platform: "Windows", date: "2011-03-22" },
    { id: "ff-mac", number: "3.6", platform: "macOS", date: "2010-01-21" },
  ],
};

describe("SeriesContent and BrowserExhibit localization", () => {
  it("renders SeriesContent timeline, search, and chain expansion in English", async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider initialLocale="en">
        <MemoryRouter>
          <AuthProvider>
            <SeriesContent series={sampleSeries} />
          </AuthProvider>
        </MemoryRouter>
      </I18nProvider>,
    );

    expect(screen.getByRole("heading", { name: "Series Overview" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Version Timeline/ })).toBeInTheDocument();
    expect(screen.getAllByText(/Web Browsers/)).toHaveLength(2);
    expect(screen.getByText(/Web Browsers · 5 versions/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+ Add Version" })).toBeInTheDocument();

    // Initially shows 4 of 5 Windows versions
    expect(screen.getByText("5 versions · Showing 4")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "View full Windows chain →" }));
    expect(screen.getByText("5 versions · Showing 5")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /4\.0/ })).toBeInTheDocument();

    // Search filters version list and shows empty state for missing version
    const findInput = screen.getByLabelText("Find Version");
    await user.type(findInput, "99.9");
    expect(screen.getByText(/No matching versions archived yet/)).toBeInTheDocument();
  });

  it("renders BrowserExhibit in Chinese and English", () => {
    const { unmount } = render(
      <I18nProvider initialLocale="zh">
        <BrowserExhibit />
      </I18nProvider>,
    );
    expect(screen.getByText("让网络，保持开放。")).toBeInTheDocument();
    expect(screen.getByText("Mozilla Firefox — 起始页")).toBeInTheDocument();
    unmount();

    render(
      <I18nProvider initialLocale="en">
        <BrowserExhibit />
      </I18nProvider>,
    );
    expect(screen.getByText("Keep the web open.")).toBeInTheDocument();
    expect(screen.getByText("Mozilla Firefox — Start Page")).toBeInTheDocument();
  });
});
