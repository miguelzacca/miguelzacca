import { test, expect } from "@playwright/test";

test.setTimeout(60_000);

test("touch navigation, project filters and modal survive orientation changes", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 },
    deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto(baseURL);
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  await page.locator("[data-menu-open]").tap();
  await expect(page.locator("#site-menu")).toBeVisible();
  await page.locator('.site-menu a[href="#projetos"]').tap();
  await expect(page).toHaveURL(/#projetos$/);
  await expect(page.locator("#site-menu")).not.toHaveAttribute("open");
  await page.locator('[data-filter="product"]').tap();
  await expect(page.locator(".catalog-card:visible")).toHaveCount(2);
  const opener = page.locator('.catalog-card [data-project-open="voltslab"]');
  await opener.tap();
  const dialog = page.locator("#project-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("#project-dialog-title")).toHaveText("Volts®");
  await expect.poll(() => dialog.locator("[data-dialog-image]").evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  await page.setViewportSize({ width: 844, height: 390 });
  const bounds = await dialog.boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(844);
  expect(bounds.y).toBeGreaterThanOrEqual(0);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(390);
  await dialog.locator("[data-project-close]").tap();
  await expect(dialog).not.toHaveAttribute("open");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('[data-filter="all"]').tap();
  await expect(page.locator(".catalog-card:visible")).toHaveCount(8);
  await expect(page.locator("[data-catalog-count]")).toHaveText("8 projetos");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.locator("body").evaluate((body) => getComputedStyle(body).overflowY)).not.toBe("hidden");
  await context.close();
});
