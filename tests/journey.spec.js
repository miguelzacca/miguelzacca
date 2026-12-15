import { test, expect } from "@playwright/test";

test.setTimeout(60000);

test("one renderer follows the two sculpture mounts and responds to scrolling in both directions", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".piece.live canvas")).toBeVisible();
  await expect(page.locator(".piece.live canvas")).toHaveCSS("touch-action", "pan-y pinch-zoom");
  await page.evaluate(() => (document.documentElement.style.scrollBehavior = "auto"));
  await page.locator(".fold").evaluate((el) => el.scrollIntoView({ block: "center" }));
  await expect(page.locator(".fold.live canvas")).toBeInViewport();
  await expect(page.locator(".piece img")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator(".piece.live canvas")).toBeInViewport();
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(page.locator(".fold img")).toBeVisible();
});

test("drag, keyboard and reset control the same rotation", async ({ page }) => {
  await page.setViewportSize({ width: 990, height: 820 });
  await page.goto("/");
  const spin = page.locator("#spin");
  await expect(spin).toBeVisible();
  await spin.press("ArrowRight");
  await expect(spin).toHaveValue("1");
  const box = await page.locator("canvas").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.78, box.y + box.height / 2, { steps: 3 });
  await page.mouse.up();
  expect(Number(await spin.inputValue())).toBeGreaterThan(65);
  await page.locator("#reset").click();
  await expect(spin).toHaveValue("0");
});

test("scroll-driven layers change transforms without trapping scroll", async ({ page }) => {
  await page.goto("/#empresas");
  const phone = page.locator(".phone");
  const first = await phone.evaluate((el) => getComputedStyle(el).transform);
  await page.evaluate(() => window.scrollBy({ top: 430, behavior: "instant" }));
  await expect.poll(() => phone.evaluate((el) => getComputedStyle(el).transform)).not.toBe(first);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(phone).toHaveCSS("animation-name", "none");
});
