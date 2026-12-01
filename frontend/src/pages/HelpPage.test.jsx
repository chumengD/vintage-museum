import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";

describe("HelpPage component and navigation", () => {
  it("navigates to /help from the home page and presents the UGC mission and contribution steps in Chinese", async () => {
    const user = userEvent.setup();
    render(<App />);

    const guideLink = await screen.findByRole("link", { name: "阅读帮助与本馆说明 →" });
    await user.click(guideLink);

    expect(await screen.findByRole("heading", { name: "关于软件时光馆" })).toBeInTheDocument();
    expect(
      screen.getByText(/UGC（用户共创）平台，致力于收集、整理与怀念软件各个版本的信息、界面与使用回忆/),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /为什么建立软件时光馆/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /如何参与共创/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "浏览与检索馆藏" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "补充修订与交流" })).toBeInTheDocument();

    expect(screen.queryByRole("heading", { name: /编写与收录建议/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /常见问题/ })).not.toBeInTheDocument();
  });

  it("translates the Help page into English", async () => {
    window.history.pushState({}, "", "/help");
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole("heading", { name: "关于软件时光馆" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "切换语言为英文" }));

    expect(await screen.findByRole("heading", { name: "Help & About" })).toBeInTheDocument();
    expect(
      screen.getByText(
        /Software Time Gallery is an open UGC \(user-generated content\) platform dedicated to collecting, organizing, and reminiscing/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Why Software Time Gallery Exists/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /How to Contribute \(UGC Guide\)/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Browse & Search" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Enrich, Revise & Discuss" })).toBeInTheDocument();

    expect(screen.queryByRole("heading", { name: /Archiving Guidelines/ })).not.toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: /Frequently Asked Questions/ }),
    ).not.toBeInTheDocument();
  });
});
