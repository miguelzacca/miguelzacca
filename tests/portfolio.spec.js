import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.setTimeout(60_000);

const sections = ["inicio", "trabalhos", "projetos", "engenharia", "sobre", "contato"];
const viewports = [
  { name: "wide-desktop", width: 1920, height: 1080 },
  { name: "desktop", width: 1440, height: 1000 },
  { name: "notebook", width: 1366, height: 768 },
  { name: "short-window", width: 1366, height: 600 },
  { name: "tablet", width: 834, height: 1112 },
  { name: "mobile", width: 390, height: 844 },
  { name: "small-mobile", width: 320, height: 740 },
  { name: "mobile-landscape", width: 844, height: 390 },
];

async function checkHorizontalOverflow(page) {
  const result = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const offenders = [...document.querySelectorAll("main h1,main h2,main h3,main p,main a,main button,header")]
      .filter((element) => {
        if (element.closest('[hidden],[inert],[aria-hidden="true"]')) return false;
        const r = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return style.visibility !== "hidden" && style.display !== "none" && r.width > 0 && (r.left < -1 || r.right > width + 1);
      })
      .slice(0, 8)
      .map((element) => ({ tag: element.tagName, className: element.className, text: element.textContent.trim().slice(0, 80) }));
    return { width, scrollWidth: document.documentElement.scrollWidth, offenders };
  });
  expect(result.scrollWidth, JSON.stringify(result)).toBeLessThanOrEqual(result.width + 1);
  expect(result.offenders, "Readable content must stay inside the viewport.").toEqual([]);
}

async function expectReadableHeading(heading) {
  await expect(heading).toBeVisible();
  const hidden = await heading.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const failures = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim() || node.parentElement.closest('[aria-hidden="true"]')) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      for (let parent = node.parentElement; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent), box = parent.getBoundingClientRect();
        if (Number(style.opacity) === 0 || style.visibility === "hidden" || style.display === "none" ||
          (["hidden", "clip"].includes(style.overflowY) && (r.bottom <= box.top || r.top >= box.bottom))) {
          failures.push(node.textContent.trim());
          break;
        }
      }
    }
    return failures;
  });
  expect(hidden, "Heading text must not remain hidden or outside its mask.").toEqual([]);
}

for (const viewport of viewports) {
  test(`all root chapters stay readable without horizontal overflow: ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    for (const id of sections) {
      await page.locator(`#${id}`).scrollIntoViewIfNeeded();
      await checkHorizontalOverflow(page);
      await expectReadableHeading(page.locator(`#${id}`).locator("h1,h2").first());
    }
    await expect(page.locator(".catalog-card")).toHaveCount(8);
  });
}

test("local resources, the persistent scene and every project image load without runtime errors", async ({ page, baseURL }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("response", (response) => {
    if (response.url().startsWith(baseURL) && response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.goto("/");
  await expect(page.locator("#signature-canvas")).toHaveAttribute("data-ready", "true");
  await expect(page.locator("h1")).toHaveCount(1);
  for (const image of await page.locator(".catalog-card img").all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((element) => element.complete && element.naturalWidth > 0)).toBe(true);
  }
  await expect(page.locator(".showcase-slide")).toHaveCount(3);
  expect(errors).toEqual([]);
});

test("without JavaScript the catalog, factual scale and separate project routes remain available", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(baseURL);
  await expectReadableHeading(page.locator("h1"));
  await expect(page.locator(".catalog-card")).toHaveCount(8);
  for (const card of await page.locator(".catalog-card").all()) await expect(card).toBeVisible();
  await expect(page.locator(".showcase-slide")).toHaveCount(3);
  for (const slide of await page.locator(".showcase-slide").all()) await expect(slide).toBeVisible();
  await expect(page.locator(".build-note__number strong")).toHaveText("2M+");
  await expect(page.locator(".build-note__number small")).toContainText("Volume informado pelo autor");
  await expect(page.locator(".hero__sculpture .signature-fallback")).toBeVisible();
  await checkHorizontalOverflow(page);
  await page.locator('.catalog-card a[data-project-open="conectei"]').click();
  await expect(page).toHaveURL(/\/projetos\/conectei\/$/);
  await expect(page.locator("h1")).toHaveText(/Conectei/);
  await expect(page.locator(".case-metrics")).toContainText("2M+");
  await context.close();
});

test("changing reduced motion removes the pinned composition without losing content or navigation", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/has-showcase/);
  await expect(page.locator("#signature-canvas")).toHaveAttribute("data-ready", "true");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).not.toHaveClass(/has-showcase|has-journey/);
  await expect(page.locator("html")).toHaveCSS("scroll-behavior", "auto");
  for (const slide of await page.locator(".showcase-slide").all()) {
    await expect(slide).toBeVisible();
    await expect(slide).not.toHaveAttribute("aria-hidden");
  }
  await expect(page.locator(".contact-emblem .signature-fallback")).toBeVisible();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator("html")).toHaveClass(/has-showcase/);
  await expect(page.locator("h1")).toBeVisible();
});

test("unavailable WebGL keeps the static identity and project navigation usable", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      if (["webgl", "webgl2", "experimental-webgl"].includes(kind)) return null;
      return getContext.call(this, kind, ...args);
    };
  });
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveClass(/signature-pending/);
  await expect(page.locator(".hero__sculpture .signature-fallback")).toBeVisible();
  await expect(page.locator('#signature-canvas[data-ready="true"]')).toHaveCount(0);
  await page.locator('.catalog-card [data-project-open="universedigital"]').click();
  await expect(page.locator("#project-dialog")).toBeVisible();
  await expect(page.locator("#project-dialog-title")).toHaveText("Universe Digital");
  await page.keyboard.press("Escape");
  await page.locator("#contato").scrollIntoViewIfNeeded();
  await expect(page.locator("#contato h2")).toBeVisible();
});

for (const viewport of [{ name: "desktop", width: 1440, height: 1000 }, { name: "mobile", width: 390, height: 844 }]) {
  test(`WCAG A/AA automated audit: ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(results.violations.map((item) => ({ id: item.id, targets: item.nodes.map((node) => node.target) }))).toEqual([]);
  });
}
