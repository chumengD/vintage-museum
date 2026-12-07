import { test, expect } from "@playwright/test";

async function login(page) {
  await page.getByRole("button", { name: "登录 / 注册" }).first().click();
  const dialog = page.getByRole("dialog", { name: "账号" });
  await dialog.getByRole("textbox", { name: /邮箱地址/ }).fill("museum@example.com");
  await dialog.getByLabel(/登录密码/).fill("museum-passphrase-2026");
  await dialog.getByRole("button", { name: /登录账号/ }).click();
  await expect(page.getByRole("button", { name: "账号菜单" })).toBeVisible();
}

test("edit published series with revision history and delete version/series from detail pages", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/series/new");
  await login(page);

  await page.getByLabel("系列名称 *", { exact: true }).fill("经典记事本");
  await page.getByRole("textbox", { name: /系列介绍/ }).fill("轻巧的纯文本编辑器。");
  await page.getByRole("combobox", { name: "软件分类" }).click();
  await page.getByRole("option", { name: "系统工具", exact: true }).click();
  await page.getByRole("button", { name: "适用平台", exact: true }).click();
  await page.getByRole("checkbox", { name: "Windows" }).check();
  await page.getByRole("button", { name: "完成选择" }).click();
  await page.getByRole("button", { name: "创建系列 →" }).click();
  await expect(page.getByRole("heading", { name: "经典记事本", exact: true })).toBeVisible();
  const seriesUrl = page.url();

  // Edit published series & inspect revision history modal.
  await page.getByRole("link", { name: "编辑系列资料" }).click();
  await expect(page.getByRole("heading", { name: "编辑软件系列", exact: true })).toBeVisible();
  await page.getByLabel("系列名称 *", { exact: true }).fill("经典记事本 Plus");
  await page.getByLabel("修订说明（可选）", { exact: true }).fill("补全名称");
  await page.getByRole("button", { name: "保存修改 →" }).click();
  await expect(page.getByRole("heading", { name: "经典记事本 Plus", exact: true })).toBeVisible();

  await page.getByRole("button", { name: /查看修改历史/ }).click();
  const revDialog = page.getByRole("dialog", { name: "修改历史" });
  const summary = revDialog.getByText(/第 2 次修订 .* 林行舟 · 补全名称/);
  await expect(summary).toBeVisible();
  await summary.click();
  await expect(revDialog.getByText("系列名称", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");

  // Publish a version, verify non-empty series cannot be deleted, delete version, then delete series.
  await page.getByRole("link", { name: "＋ 添加版本" }).click();
  await page.getByLabel("版本号 *", { exact: true }).fill("1.0");
  await page.getByLabel("发布日期 *").fill("2001-10-25");
  await page.getByRole("textbox", { name: "正文", exact: true }).fill("## 初版发布");
  await page.getByRole("button", { name: "发布版本 →" }).click();
  await expect(page.getByRole("heading", { name: "经典记事本 Plus 1.0", exact: true })).toBeVisible();
  const versionUrl = page.url();

  await page.goto(seriesUrl);
  await page.getByRole("button", { name: "删除系列" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "确认删除" }).click();
  await expect(page.getByRole("alert")).toContainText("请先删除该系列下的所有版本");

  await page.goto(versionUrl);
  await page.getByRole("button", { name: "删除版本" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "确认删除" }).click();
  await expect(page).toHaveURL(seriesUrl);

  await page.getByRole("button", { name: "删除系列" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "确认删除" }).click();
  await expect(page).toHaveURL(/\/series$/);

  expect(errors).toEqual([]);
});
