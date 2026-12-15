import { test, expect } from "@playwright/test";
test.setTimeout(60000);

test("the scene stops drawing at rest, offscreen and when hidden", async ({ page }) => {
  await page.addInitScript(() => {
    window.framesRendered = 0;
    const render = window.WebGL2RenderingContext.prototype.drawArraysInstanced;
    window.WebGL2RenderingContext.prototype.drawArraysInstanced = function (...args) {
      window.framesRendered++;
      return render.apply(this, args);
    };
  });
  await page.setViewportSize({ width: 850, height: 750 });
  await page.goto("/");
  await expect(page.locator(".dial")).toBeVisible();
  const count = () => page.evaluate(() => window.framesRendered);
  await expect.poll(count).toBeGreaterThan(1);
  await page.waitForTimeout(2200);
  const assertIdle = async () => {
    const frames = await count();
    await page.waitForTimeout(350);
    expect(await count()).toBe(frames);
  };
  await assertIdle();
  const initial = await count();
  await page.locator("#spin").fill("60");
  await expect.poll(count).toBeGreaterThan(initial);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("scroll"));
  });
  await assertIdle();
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
    window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
  });
  await expect(page.locator("canvas")).not.toBeInViewport();
  await page.waitForTimeout(400);
  await assertIdle();
});

test("reduced motion does not request WebGL", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const requests = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.goto("/");
  await page.locator(".fold").scrollIntoViewIfNeeded();
  await expect(page.locator(".fold img")).toBeVisible();
  expect(requests.some((url) => url.endsWith("signature.js"))).toBe(false);
});
