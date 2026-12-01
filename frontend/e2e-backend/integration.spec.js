import { Buffer } from "node:buffer";
import { test, expect } from "@playwright/test";

test("real backend: register, create and edit a version, upload with retry and reload", async ({
  page,
}) => {
  const suffix = Date.now().toString(36);
  const username = `reader_${suffix}`;
  const name = `接口联调 ${suffix}`;
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "登录 / 注册" }).click();
  const dialog = page.getByRole("dialog", { name: "账号" });
  await dialog.getByRole("tab", { name: "注册" }).click();
  await dialog.getByRole("textbox", { name: "用户名", exact: true }).fill(username);
  await dialog.getByLabel(/设置密码/).fill("pass");
  await dialog.getByRole("button", { name: /注册账号/ }).click();
  await expect(dialog.getByRole("status")).toContainText("注册成功");
  await dialog.getByRole("button", { name: /登录账号/ }).click();
  await expect(page.getByRole("button", { name: "账号菜单" })).toBeVisible();
  await page.goto("/series/new");
  await page.getByLabel("系列名称 *", { exact: true }).fill(name);
  await page.getByRole("textbox", { name: /系列介绍/ }).fill("真实后端接口联调记录。");
  await page.getByRole("combobox", { name: "软件分类" }).click();
  await page.getByRole("option", { name: "网络浏览", exact: true }).click();
  await page.getByRole("button", { name: "适用平台", exact: true }).click();
  await page.getByRole("checkbox", { name: "macOS" }).check();
  await page.getByRole("button", { name: "完成选择" }).click();
  const png = {
    name: "pixel.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
      "base64",
    ),
  };
  await page.getByLabel("系列图标", { exact: true }).setInputFiles(png);
  await page.getByRole("button", { name: "创建系列 →" }).click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  const seriesUrl = page.url();
  await expect(page.getByRole("button", { name: /收藏/ })).toHaveCount(0);
  await page.getByRole("link", { name: "＋ 添加版本" }).click();
  await page.getByLabel("版本号 *", { exact: true }).fill("1.0");
  await expect(page.getByRole("combobox", { name: "适用平台" })).toHaveText(/macOS/);
  await page
    .getByRole("textbox", { name: "正文", exact: true })
    .fill("## 联调正文\n\n发布日期未知，验证空日期。");
  await page
    .getByLabel("截图", { exact: true })
    .setInputFiles([png, { ...png, name: "second.png" }]);
  await page.getByLabel("截图说明（可选）", { exact: true }).fill("测试截图");
  let creates = 0;
  let edits = 0;
  let uploads = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && /\/series\/[^/]+\/versions$/.test(request.url())) creates++;
    if (request.method() === "PATCH" && /\/versions\/[^/]+$/.test(request.url())) edits++;
  });
  await page.route("**/api/versions/*/screenshots", async (route) => {
    if (route.request().method() === "POST" && [2, 4].includes(++uploads)) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "测试上传中断" }),
      });
    } else await route.continue();
  });
  await page.getByRole("button", { name: "发布版本 →" }).click();
  await expect(page.getByRole("alert")).toContainText("已上传 1/2 张截图");
  await page.getByRole("button", { name: "重试剩余截图 →" }).click();
  await expect(page.getByRole("heading", { name: `${name} 1.0`, exact: true })).toBeVisible();
  expect(creates).toBe(1);
  expect(uploads).toBe(3);
  const versionUrl = page.url();
  await page.reload();
  await expect(page.getByRole("button", { name: /放大截图/ })).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "联调正文" })).toBeVisible();
  expect(
    await page
      .locator("figure img")
      .evaluateAll((images) => images.every((image) => image.complete && image.naturalWidth > 0)),
  ).toBe(true);
  await expect(page.getByText("补充版本截图", { exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "编辑版本资料" }).click();
  await expect(page.getByRole("heading", { name: "编辑版本", exact: true })).toBeVisible();
  await expect(page.getByLabel("版本号 *", { exact: true })).toHaveValue("1.0");
  await expect(page.getByRole("textbox", { name: "正文", exact: true })).toHaveValue(
    "## 联调正文\n\n发布日期未知，验证空日期。",
  );
  await page.getByLabel("版本号 *", { exact: true }).fill("1.0.1");
  await page.getByLabel(/发布日期/).fill("2001-05-01");
  await page.getByRole("textbox", { name: "正文", exact: true }).fill("## 修订后的正文");
  await page.getByLabel("新增截图", { exact: true }).setInputFiles(png);
  await page.getByRole("button", { name: "保存修改 →" }).click();
  await expect(page.getByRole("alert")).toContainText("版本修改已保存，已上传 0/1 张截图");
  await page.getByRole("button", { name: "重试剩余截图 →" }).click();
  await expect(page.getByRole("heading", { name: `${name} 1.0.1`, exact: true })).toBeVisible();
  expect(page.url()).toBe(versionUrl);
  expect(creates).toBe(1);
  expect(edits).toBe(1);
  expect(uploads).toBe(5);
  await page.reload();
  await expect(page.getByRole("heading", { name: "修订后的正文" })).toBeVisible();
  await expect(page.getByText(/2001-05-01 发布/)).toBeVisible();
  await expect(page.getByRole("button", { name: /放大截图/ })).toHaveCount(3);
  await page.goto(seriesUrl);
  await expect(page.getByRole("link", { name: /1\.0\.1.*发布时间：2001\.05\.01/ })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  await page.getByRole("button", { name: "账号菜单" }).click();
  await page.getByRole("menuitem", { name: "退出登录" }).click();
  await expect(page.getByRole("button", { name: "登录 / 注册" })).toBeVisible();
  await page.goto(versionUrl);
  await expect(page.getByRole("button", { name: /放大截图/ })).toHaveCount(3);
  expect(errors).toEqual([]);
});

test("real backend: contributors list, revisions modal, version comments, and personal/public profiles", async ({
  page,
}) => {
  const suffix = (Date.now() + 1).toString(36);
  const username = `archivist_${suffix}`;
  const seriesName = `时光测试 ${suffix}`;
  const png = {
    name: "avatar.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
      "base64",
    ),
  };
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  // Register and log in.
  await page.goto("/");
  await page.getByRole("button", { name: "登录 / 注册" }).click();
  const dialog = page.getByRole("dialog", { name: "账号" });
  await dialog.getByRole("tab", { name: "注册" }).click();
  await dialog.getByRole("textbox", { name: "用户名", exact: true }).fill(username);
  await dialog.getByLabel(/设置密码/).fill("pass1234");
  await dialog.getByRole("button", { name: /注册账号/ }).click();
  await expect(dialog.getByRole("status")).toContainText("注册成功");
  await dialog.getByRole("button", { name: /登录账号/ }).click();
  await expect(page.getByRole("button", { name: "账号菜单" })).toBeVisible();

  // Create series + version.
  await page.goto("/series/new");
  await page.getByLabel("系列名称 *", { exact: true }).fill(seriesName);
  await page.getByRole("textbox", { name: /系列介绍/ }).fill("用于验证贡献者、评论和个人主页。");
  await page.getByRole("combobox", { name: "软件分类" }).click();
  await page.getByRole("option", { name: "网络浏览", exact: true }).click();
  await page.getByRole("button", { name: "适用平台", exact: true }).click();
  await page.getByRole("checkbox", { name: "Windows" }).check();
  await page.getByRole("button", { name: "完成选择" }).click();
  await page.getByRole("button", { name: "创建系列 →" }).click();
  await expect(page.getByRole("heading", { name: seriesName, exact: true })).toBeVisible();

  await page.getByRole("link", { name: "＋ 添加版本" }).click();
  await page.getByLabel("版本号 *", { exact: true }).fill("2.0");
  await page.getByRole("textbox", { name: "正文", exact: true }).fill("## 初始记录\n\n第一版正文。");
  await page.getByRole("button", { name: "发布版本 →" }).click();
  await expect(page.getByRole("heading", { name: `${seriesName} 2.0`, exact: true })).toBeVisible();

  // 1. Contributors list visible right on the version detail page.
  await expect(page.getByRole("heading", { name: "共同贡献者 · 1 人" })).toBeVisible();
  const contribList = page.getByRole("list", { name: "共同贡献者" });
  const contributorLink = contribList.getByRole("link", { name: username });
  await expect(contributorLink).toBeVisible();
  const publicHref = await contributorLink.getAttribute("href");
  expect(publicHref).toMatch(/^\/contributors\/[0-9a-f-]+$/i);

  // Edit version with a revision note and check revision history modal.
  await page.getByRole("link", { name: "编辑版本资料" }).click();
  await page.getByRole("textbox", { name: "正文", exact: true }).fill("## 更新记录\n\n补充详细背景。");
  await page.getByLabel("修订说明（可选）", { exact: true }).fill("补充背景资料");
  await page.getByRole("button", { name: "保存修改 →" }).click();
  await expect(page.getByRole("heading", { name: "更新记录" })).toBeVisible();

  await page.getByRole("button", { name: /查看修改历史/ }).click();
  const revDialog = page.getByRole("dialog", { name: "修改历史" });
  const revDetails = revDialog.locator("details").first();
  const revSummary = revDetails.getByText(new RegExp(`第 2 次修订 .* ${username} · 补充背景资料`));
  await expect(revSummary).toBeVisible();
  await revSummary.click();
  await expect(revDetails.getByText("版本说明", { exact: true })).toBeVisible();
  await expect(revDetails).toContainText("补充详细背景");
  await page.keyboard.press("Escape");

  // 2. Comments section below version detail: post, reply, reload, sort, delete reply.
  await expect(page.getByRole("heading", { name: /围绕这个版本的讨论 · 0/ })).toBeVisible();
  await page.getByRole("textbox", { name: "评论内容" }).fill("这是真实后端写入的第一条评论。");
  await page.getByRole("button", { name: "发表评论", exact: true }).click();
  await expect(page.getByText("这是真实后端写入的第一条评论。", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /围绕这个版本的讨论 · 1/ })).toBeVisible();

  await page.getByRole("button", { name: "回复", exact: true }).first().click();
  await page.getByRole("textbox", { name: "评论内容" }).fill("这是一条真实回复。");
  await page.getByRole("button", { name: "发表评论", exact: true }).click();
  await expect(page.getByText("这是一条真实回复。", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /围绕这个版本的讨论 · 2/ })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: /围绕这个版本的讨论 · 2/ })).toBeVisible();
  await expect(page.getByText("这是真实后端写入的第一条评论。", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /查看回复 · 1/ }).click();
  await expect(page.getByText("这是一条真实回复。", { exact: true })).toBeVisible();

  // Delete the reply and confirm total comments decreases to 1.
  const commentsSection = page.getByRole("region", { name: /围绕这个版本的讨论/ });
  const replyContainer = commentsSection.getByRole("article").first().locator("div.border-l");
  await replyContainer.getByRole("button", { name: "删除", exact: true }).click();
  await replyContainer.getByRole("button", { name: "确认删除", exact: true }).click();
  await expect(page.getByText("这是一条真实回复。", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /围绕这个版本的讨论 · 1/ })).toBeVisible();

  // 3. Personal profile: open via account menu, edit displayName/bio, upload & remove avatar.
  await page.getByRole("button", { name: "账号菜单" }).click();
  await page.getByRole("menuitem", { name: "我的主页" }).click();
  await expect(page).toHaveURL(/\/profile$/);
  await expect(page.getByRole("heading", { name: username, exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(`${seriesName} 2\\.0`) })).toBeVisible();

  await page.getByRole("button", { name: /编辑资料/ }).click();
  const editModal = page.getByRole("dialog", { name: "编辑个人资料" });
  await editModal.locator('input[type="file"]').setInputFiles(png);
  await expect(editModal.getByRole("status")).toContainText("头像已更新");
  await editModal.getByLabel("显示名（可选）", { exact: true }).fill("馆藏整理员");
  await editModal.getByLabel("个人介绍", { exact: true }).fill("专注整理经典软件版本史。");
  await editModal.getByRole("button", { name: "保存资料" }).click();

  await expect(page.getByRole("heading", { name: "馆藏整理员", exact: true })).toBeVisible();
  await expect(page.getByText("专注整理经典软件版本史。", { exact: true })).toBeVisible();
  await expect(page.locator("main img[alt='馆藏整理员']").first()).toBeVisible();

  // 4. Log out and verify public contributor profile anonymously on both /contributors/:id and /users/:id.
  await page.getByRole("button", { name: "账号菜单" }).click();
  await page.getByRole("menuitem", { name: "退出登录" }).click();
  await expect(page.getByRole("button", { name: "登录 / 注册" })).toBeVisible();

  await page.goto(publicHref);
  await expect(page.getByRole("heading", { name: "馆藏整理员", exact: true })).toBeVisible();
  await expect(page.getByText(`@${username}`, { exact: true })).toBeVisible();
  await expect(page.getByText("专注整理经典软件版本史。", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /编辑资料/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: new RegExp(`${seriesName} 2\\.0`) })).toBeVisible();

  await page.getByRole("tab", { name: /创建的系列/ }).click();
  await expect(page.getByRole("heading", { name: seriesName, exact: true })).toBeVisible();
  await page.getByRole("tab", { name: /参与讨论/ }).click();
  await expect(page.getByText("这是真实后端写入的第一条评论。", { exact: true })).toBeVisible();

  // Verify /users/:id alias and invalid user id handling.
  const userId = publicHref.split("/").pop();
  await page.goto(`/users/${userId}`);
  await expect(page.getByRole("heading", { name: "馆藏整理员", exact: true })).toBeVisible();

  await page.goto("/contributors/not-a-valid-uuid");
  await expect(page.getByRole("alert")).toContainText("用户不存在或已停用");

  expect(errors).toEqual([]);
});
