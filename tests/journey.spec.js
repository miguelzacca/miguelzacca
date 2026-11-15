import { test, expect } from "@playwright/test";

test.setTimeout(60_000);

async function settleAt(page, selector, fraction = 0.5) {
  await page.locator(selector).evaluate((element, at) => {
    const r = element.getBoundingClientRect();
    scrollTo({ top: r.top + scrollY + r.height / 2 - innerHeight * at, behavior: "instant" });
  }, fraction);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

test("one canvas becomes the sticky aperture, changes three projects and reverses without losing registration", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  const canvas = page.locator("#signature-canvas");
  await expect(canvas).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  await expect(canvas).toHaveAttribute("data-mode", "journey");
  await canvas.evaluate((element) => { element.dataset.instanceCheck = "original"; });
  const button = page.locator("[data-assembly-toggle]");
  const before = await page.locator(".identity-study").boundingBox();
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect(button).toHaveText(/Reunir peças/);
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "false");
  expect(await page.locator(".identity-study").boundingBox()).toEqual(before);

  for (const [id, index] of [["conectei", 0], ["universedigital", 1], ["voltslab", 2], ["universedigital", 1], ["conectei", 0]]) {
    await page.locator(`#cena-${id}`).evaluate((chapter) => {
      const r = chapter.getBoundingClientRect();
      scrollTo({ top: r.top + scrollY + Math.min(r.height * 0.25, innerHeight * 0.2), behavior: "instant" });
    });
    const slide = page.locator(`[data-slide="${id}"]`);
    await expect(slide).toHaveClass(/is-active/);
    await expect(slide).toHaveAttribute("aria-hidden", "false");
    expect(await slide.evaluate((element) => element.inert)).toBe(false);
    await expect(page.locator('.showcase-slide[aria-hidden="true"]')).toHaveCount(2);
    await expect(page.locator("[data-featured-open]")).toHaveAttribute("href", `projetos/${id}/`);
    await expect.poll(() => slide.locator("img").evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
    await expect(canvas).toHaveAttribute("data-instance-check", "original");
    const alignment = await page.evaluate(async () => {
      const { createJourney } = await import("/journey.js");
      const director = createJourney();
      director.measure();
      const state = director.state(scrollY, 1, false);
      const r = document.querySelector(".showcase-screen").getBoundingClientRect();
      const gap = innerWidth <= 700 ? 10 : 22;
      return {
        state,
        x: state.bounds.x - (r.left + r.width / 2),
        y: state.bounds.y - (r.top + r.height / 2),
        ratio: (r.width + gap) / (r.height + gap),
        canvasCount: document.querySelectorAll("#signature-canvas").length,
      };
    });
    expect(alignment.state.projectIndex).toBe(index);
    expect([alignment.state.fromPose, alignment.state.toPose]).toContain("frame");
    expect(Math.abs(alignment.x)).toBeLessThan(1.5);
    expect(Math.abs(alignment.y)).toBeLessThan(1.5);
    expect(alignment.state.frameAspect).toBeCloseTo(alignment.ratio, 3);
    expect(alignment.state.unitScale).toBeGreaterThan(0);
    for (const value of [alignment.state.bounds.x, alignment.state.bounds.y, ...alignment.state.rotation]) expect(Number.isFinite(value)).toBe(true);
    expect(alignment.canvasCount).toBe(1);
  }
  await settleAt(page, ".project-index");
  expect(await page.evaluate(async () => {
    const { createJourney } = await import("/journey.js");
    const director = createJourney(); director.measure();
    return director.state(scrollY, 1, false).opacity;
  }), "The catalog must remain a quiet reading surface.").toBe(0);
  await settleAt(page, ".about-monogram", 0.45);
  await expect(canvas).toHaveAttribute("data-instance-check", "original");
  expect(await page.evaluate(() => getComputedStyle(document.querySelector(".signature-scene")).pointerEvents)).toBe("none");
});

test("short viewports and reduced motion expose all three projects, then restore the same scene on resize", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  const canvas = page.locator("#signature-canvas");
  await expect(canvas).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  await canvas.evaluate((element) => { element.dataset.instanceCheck = "original"; });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator("html")).not.toHaveClass(/has-showcase/);
  for (const slide of await page.locator(".showcase-slide").all()) {
    await expect(slide).toBeVisible();
    expect(await slide.evaluate((element) => element.inert)).toBe(false);
    await expect(slide.locator("a[data-project-open]")).toBeVisible();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("html")).toHaveClass(/has-showcase/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).not.toHaveClass(/has-showcase|has-journey/);
  for (const slide of await page.locator(".showcase-slide").all()) await expect(slide).toBeVisible();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator("html")).toHaveClass(/has-showcase/);
  await expect(canvas).toHaveAttribute("data-instance-check", "original");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const module of ["script.js", "journey.js"]) {
  test(`blocked ${module} keeps the identity, catalog, separate cases and direct contact available`, async ({ page }) => {
    await page.route(`**/${module}`, (route) => route.abort("failed"));
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("html")).not.toHaveClass(/signature-pending/);
    await expect(page.locator(".hero__sculpture .signature-fallback")).toBeVisible();
    await expect(page.locator(".catalog-card")).toHaveCount(8);
    await expect(page.locator(".build-note__number strong")).toHaveText("2M+");
    await expect(page.locator('#contato a[href="mailto:contato@conecteimob.com.br"]')).toBeVisible();
    await page.locator('.catalog-card a[data-project-open="arbo"]').click();
    await expect(page).toHaveURL(/\/projetos\/arbo\/$/);
    await expect(page.locator("h1")).toHaveText(/Arbo/);
  });
}
