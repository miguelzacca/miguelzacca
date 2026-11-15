import { test, expect } from "@playwright/test";
import { readFile, readdir } from "node:fs/promises";

test.setTimeout(60_000);

async function projectSources() {
  const directory = new URL("../content/projects/", import.meta.url);
  const names = (await readdir(directory)).filter((name) => name.endsWith(".json"));
  return Promise.all(names.map(async (name) => JSON.parse(await readFile(new URL(name, directory), "utf8"))));
}

test("the notebook opening includes the identity, proposition and both next actions", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Miguel");
  await expect(page.locator("h1")).toContainText("Zacca");
  for (const selector of [".hero__pretitle", "h1", ".hero__description", ".hero__actions"])
    await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => performance.getEntriesByType("resource").some((entry) => entry.name.endsWith("/signature.js")))).toBe(false);
});

test("catalog filters expose the right projects and announce their count", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#projetos");
  for (const [kind, count] of [["product", 2], ["website", 1], ["study", 5], ["all", 8]]) {
    const filter = page.locator(`[data-filter="${kind}"]`);
    await filter.click();
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator('.catalog-filters [aria-pressed="true"]')).toHaveCount(1);
    await expect(page.locator(".catalog-card:visible")).toHaveCount(count);
    await expect(page.locator("[data-catalog-count]")).toHaveText(`${count} ${count === 1 ? "projeto" : "projetos"}`);
    if (kind !== "all") await expect(page.locator(`.catalog-card:visible:not([data-project-kind="${kind}"])`)).toHaveCount(0);
  }
});

test("each catalog project opens its own data, case route and official destination with keyboard focus", async ({ page }) => {
  const sources = await projectSources();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#projetos");
  const dialog = page.locator("#project-dialog");
  for (const project of sources) {
    const opener = page.locator(`.catalog-card [data-project-open="${project.id}"]`);
    await opener.scrollIntoViewIfNeeded();
    await opener.focus();
    await page.keyboard.press("Enter");
    await expect(dialog).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`#projeto-${project.id}$`));
    await expect(dialog.locator("#project-dialog-title")).toHaveText(project.name);
    await expect(dialog.locator("[data-dialog-summary]")).toHaveText(project.summary);
    await expect(dialog.locator("[data-dialog-case]")).toHaveAttribute("href", `projetos/${project.id}/`);
    await expect(dialog.locator("[data-dialog-visit]")).toHaveAttribute("href", project.url);
    await expect.poll(() => dialog.locator("[data-dialog-image]").evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
    if (project.id === "conectei") {
      await expect(dialog.locator("[data-dialog-metrics]")).toContainText("2M+");
      await expect(dialog.locator("[data-dialog-metrics]")).toContainText("Volume informado pelo autor");
    }
    await page.keyboard.press("Escape");
    await expect(dialog).not.toHaveAttribute("open");
    await expect(opener).toBeFocused();
  }
});

test("project modal follows direct links and browser history, then releases focus and scroll", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#projetos");
  const opener = page.locator('.catalog-card [data-project-open="torra"]');
  await opener.click();
  const dialog = page.locator("#project-dialog");
  await expect(dialog).toBeVisible();
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => Boolean(document.activeElement.closest("#project-dialog")))).toBe(true);
  }
  await page.goBack();
  await expect(page).toHaveURL(/#projetos$/);
  await expect(dialog).not.toHaveAttribute("open");
  await expect(opener).toBeFocused();
  await page.goto("/#projeto-fermento");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("#project-dialog-title")).toHaveText("Fermento");
  await dialog.locator("[data-project-close]").click();
  await expect(dialog).not.toHaveAttribute("open");
  expect(await page.locator("body").evaluate((element) => getComputedStyle(element).overflowY)).not.toBe("hidden");
  await page.locator("[data-menu-open]").click();
  const menu = page.locator("#site-menu");
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => Boolean(document.activeElement.closest("#site-menu")))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open");
  await expect(page.locator("[data-menu-open]")).toBeFocused();
});

test("all eight independent case pages match their JSON, with factual context and real navigation", async ({ request, page }) => {
  const sources = await projectSources();
  expect(sources).toHaveLength(8);
  expect(new Set(sources.map((item) => item.id)).size).toBe(8);
  for (const project of sources) {
    const response = await request.get(`/projetos/${project.id}/`);
    expect(response.ok(), project.id).toBe(true);
    const html = await response.text();
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain(`https://miguelzacca.dev/projetos/${project.id}/`);
    expect(html).toContain(project.url);
    expect(html).toContain('href="../../#projetos"');
    expect(html).toContain('href="../../#contato"');
    expect(html).not.toContain("\uFFFD");
    if (project.kind === "study") expect(html).toContain("Exploração de interface");
    if (project.id === "conectei") expect(html).toContain("2M+");
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/projetos/voltslab/");
  await expect(page.locator("h1")).toHaveText(/Volts/);
  await expect.poll(() => page.locator(".case-cover img").evaluate((image) => image.naturalWidth)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('a[href="../../#projetos"]').first().click();
  await expect(page).toHaveURL(/\/#projetos$/);
});
