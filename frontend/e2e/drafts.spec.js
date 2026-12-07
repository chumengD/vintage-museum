import { test, expect } from "@playwright/test";

async function login(page) {
  await page.getByRole("button", { name: "登录 / 注册" }).first().click();
  const dialog = page.getByRole("dialog", { name: "账号" });
  await dialog.getByRole("textbox", { name: /邮箱地址/ }).fill("museum@example.com");
  await dialog.getByLabel(/登录密码/).fill("museum-passphrase-2026");
  await dialog.getByRole("button", { name: /登录账号/ }).click();
  await expect(page.getByRole("button", { name: "账号菜单" })).toBeVisible();
}

test("drafts workbench filters by type, saves/resumes a series draft, and deletes drafts cleanly", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: /软件.*时光馆/ })).toBeVisible({ timeout: 15000 });
  await login(page);

  // Open My Drafts from account menu and test tab filtering.
  await page.getByRole("button", { name: "账号菜单" }).click();
  await page.getByRole("menuitem", { name: "我的草稿" }).click();
  await expect(page).toHaveURL(/\/drafts$/);
  await expect(page.getByRole("heading", { name: "我的草稿", exact: true })).toBeVisible();

  await page.getByRole("tab", { name: "版本草稿" }).click();
  await expect(page.getByRole("heading", { name: /千千静听 5\.0/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /平台筛选交互说明/ })).toHaveCount(0);

  await page.getByRole("tab", { name: "系列草稿" }).click();
  await expect(page.getByRole("heading", { name: /平台筛选交互说明/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /千千静听 5\.0/ })).toHaveCount(0);

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  // Save a new series draft, resume it from /drafts, and publish it.
  await page.getByRole("link", { name: "创建系列", exact: true }).click();
  await page.getByLabel("系列名称 *", { exact: true }).fill("星尘笔记");
  await page.getByRole("button", { name: "保存草稿", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("草稿已保存");
  await page.getByRole("link", { name: "查看我的草稿 →" }).click();
  await expect(page).toHaveURL(/\/drafts$/);

  const seriesDraft = page.locator("article").filter({ hasText: "星尘笔记" });
  await expect(seriesDraft).toBeVisible();
  await seriesDraft.getByRole("link", { name: "继续编辑 →" }).click();
  await expect(page.getByLabel("系列名称 *", { exact: true })).toHaveValue("星尘笔记");

  await page.getByRole("combobox", { name: "软件分类" }).click();
  await page.getByRole("option", { name: "系统工具", exact: true }).click();
  await page.getByRole("button", { name: "适用平台", exact: true }).click();
  await page.getByRole("checkbox", { name: "Windows" }).check();
  await page.getByRole("button", { name: "完成选择" }).click();
  await page.getByRole("button", { name: "创建系列 →" }).click();
  await expect(page.getByRole("heading", { name: "星尘笔记", exact: true })).toBeVisible();

  await page.goto("/drafts");
  await expect(page.locator("article").filter({ hasText: "星尘笔记" })).toHaveCount(0);
  expect(errors).toEqual([]);
});
