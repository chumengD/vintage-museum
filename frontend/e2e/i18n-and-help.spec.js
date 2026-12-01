import { test, expect } from "@playwright/test";

test("brand renaming and top-right language switcher across routes with reload persistence", async ({
  page,
}, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: /软件.*时光馆/ })).toBeVisible();
  await expect(page.getByText("Software Time Gallery", { exact: true })).toBeVisible();
  await expect(page.getByText(/Software Time Museum/i)).toHaveCount(0);
  await expect(page).toHaveTitle("软件时光馆");

  const langBtn = page.getByRole("button", { name: "切换语言为英文" });
  await expect(langBtn).toBeVisible();
  const box = await langBtn.boundingBox();
  const viewport = page.viewportSize();
  expect(box.x + box.width).toBeGreaterThan(viewport.width / 2);
  expect(box.y).toBeLessThan(100);

  await langBtn.click();
  await expect(page.getByRole("heading", { name: /Software.*Time Gallery/ })).toBeVisible();
  await expect(page).toHaveTitle("Software Time Gallery");
  expect(await page.evaluate(() => document.documentElement.lang)).toBe("en");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({
    path: `test-results/home-en-${info.project.name}.png`,
    fullPage: true,
  });

  await page.getByRole("link", { name: /Browse All Series/ }).click();
  await expect(page.getByRole("heading", { name: "Browse All Series", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Software Time Gallery/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  await page.getByRole("button", { name: /Web Browsers/ }).click();
  await page.getByRole("link", { name: "Mozilla Firefox", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Series Overview", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Version Timeline/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  await page.getByRole("link", { name: /3\.6.*Released:/ }).click();
  await expect(page.getByRole("heading", { name: "Firefox 3.6", exact: true })).toBeVisible();
  await expect(page.getByText("Keep the web open.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  // Verify persistence across page reload
  await page.reload();
  await expect(page.getByRole("heading", { name: "Firefox 3.6", exact: true })).toBeVisible();
  await expect(page.getByText("Keep the web open.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.lang)).toBe("en");

  // Switch back to Chinese
  await page.getByRole("button", { name: "Switch language to Chinese" }).click();
  await expect(page.getByText("让网络，保持开放。")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.lang)).toBe("zh-CN");
  await expect(page).toHaveTitle("软件时光馆");
  expect(errors).toEqual([]);
});

test("help page presents UGC mission in both Chinese and English without layout overflow", async ({
  page,
}, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await page.getByRole("link", { name: "阅读帮助与本馆说明 →" }).click();
  await expect(page).toHaveURL(/\/help$/);
  await expect(page.getByRole("heading", { name: "关于软件时光馆", exact: true })).toBeVisible();
  await expect(
    page.getByText(/UGC（用户共创）平台，致力于收集、整理与怀念软件各个版本的信息、界面与使用回忆/),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({
    path: `test-results/help-zh-${info.project.name}.png`,
    fullPage: true,
  });

  // Switch to English on Help page
  await page.getByRole("button", { name: "切换语言为英文" }).click();
  await expect(page.getByRole("heading", { name: "Help & About", exact: true })).toBeVisible();
  await expect(
    page.getByText(
      /Software Time Gallery is an open UGC \(user-generated content\) platform dedicated to collecting, organizing, and reminiscing/,
    ),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: /How to Contribute \(UGC Guide\)/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Archiving Guidelines/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Frequently Asked Questions/ })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({
    path: `test-results/help-en-${info.project.name}.png`,
    fullPage: true,
  });

  // Navigate to home then back to /help via top-right header Help link
  await page.getByRole("link", { name: /Software Time Gallery/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.locator("header").getByRole("link", { name: "Help", exact: true }).click();
  await expect(page).toHaveURL(/\/help$/);
  await expect(page.getByRole("heading", { name: "Help & About", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});
