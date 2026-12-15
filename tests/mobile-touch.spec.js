import { test, expect } from "@playwright/test";

test.setTimeout(60_000);

test("mobile navigation and contact survive orientation changes", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto(baseURL);
  expect(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)).toBe(true);
  await page.locator("[data-menu-open]").tap();
  await expect(page.locator("#site-menu")).toBeVisible();
  await page.locator('#site-menu a[href="#empresas"]').tap();
  await expect(page).toHaveURL(/#empresas$/);
  await expect(page.locator("#site-menu")).not.toHaveAttribute("open");
  await expect(page.locator("#company-title")).toBeInViewport();
  await page.locator("[data-menu-open]").tap();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator("#site-menu")).toBeHidden();
  await expect(page.locator(".main-nav")).toBeVisible();
  await page.locator(".mast-contact").tap();
  await expect(page).toHaveURL(/#contato$/);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  expect(await page.locator("body").evaluate((body) => getComputedStyle(body).overflowY)).not.toBe(
    "hidden",
  );
  await context.close();
});
