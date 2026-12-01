import { test, expect } from "@playwright/test";

async function login(page) {
  await page.getByRole("button", { name: "登录 / 注册" }).first().click();
  const dialog = page.getByRole("dialog", { name: "账号" });
  await dialog.getByRole("textbox", { name: /邮箱地址/ }).fill("museum@example.com");
  await dialog.getByLabel(/登录密码/).fill("museum-passphrase-2026");
  await dialog.getByRole("button", { name: /登录账号/ }).click();
  await expect(page.getByRole("button", { name: "账号菜单" })).toBeVisible();
}

test("version detail displays contributors list, links to public contributor profile, and supports comment CRUD & sorting", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/versions/firefox-3.6");
  await expect(page.getByRole("heading", { name: "Firefox 3.6", exact: true })).toBeVisible({
    timeout: 15000,
  });

  // 1. Contributors list is visible directly on the version detail page.
  await expect(page.getByRole("heading", { name: /共同贡献者 · \d+ 人/ })).toBeVisible();
  const contributorList = page.getByRole("list", { name: "共同贡献者" });
  await expect(contributorList.getByRole("link", { name: "林行舟" })).toBeVisible();

  // Open all-contributors modal and jump to contributor public profile.
  await page.getByRole("button", { name: "查看全部贡献者 →" }).click();
  const modal = page.getByRole("dialog", { name: "共同贡献者" });
  await expect(modal.getByText(/次修订/).first()).toBeVisible();
  await modal.getByRole("link", { name: /林行舟/ }).click();

  await expect(page).toHaveURL(/\/contributors\/usr_demo$/);
  await expect(page.getByRole("heading", { name: "林行舟", exact: true })).toBeVisible();
  await expect(page.getByText("档案阅读须知", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /编辑资料/ })).toHaveCount(0);
  await page.getByRole("tab", { name: /创建的系列/ }).click();
  await expect(page.getByRole("heading", { name: "旧时输入法" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  // 2. Return to version detail, log in, post/sort/reply/delete comments.
  await page.goto("/versions/firefox-3.6");
  await login(page);

  await page.getByRole("textbox", { name: "评论内容" }).fill("这是一条待删除的测试评论。");
  await page.getByRole("button", { name: "发表评论", exact: true }).click();
  await expect(page.getByText("这是一条待删除的测试评论。", { exact: true })).toBeVisible();

  // Switch sort order to newest first and verify our comment appears first.
  const commentsSection = page.getByRole("region", { name: /围绕这个版本的讨论/ });
  await commentsSection.getByRole("button", { name: "按最新优先" }).click();
  const firstArticle = commentsSection.getByRole("article").first();
  await expect(firstArticle).toContainText("这是一条待删除的测试评论。");

  // Delete own comment via inline confirmation.
  await firstArticle.getByRole("button", { name: "删除", exact: true }).click();
  await firstArticle.getByRole("button", { name: "确认删除", exact: true }).click();
  await expect(page.getByText("这是一条待删除的测试评论。", { exact: true })).toHaveCount(0);

  // 3. Navigate to personal profile via account menu and verify /users/:id alias.
  await page.getByRole("button", { name: "账号菜单" }).click();
  await page.getByRole("menuitem", { name: "我的主页" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("heading", { name: "林行舟", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "查看公开主页 →" })).toBeVisible();

  await page.goto("/users/usr_demo");
  await expect(page.getByRole("heading", { name: "林行舟", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  expect(errors).toEqual([]);
});
