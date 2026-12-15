import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test.use({ reducedMotion: "reduce", javaScriptEnabled: false });

for (const width of [1440, 1024, 801, 390, 320]) {
  test("links are readable without JS at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const errors = [];
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await page.goto("/links/");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator(".featured")).toBeInViewport();
    await expect(page.locator("h1")).toContainText(/Miguel\s*Zacca/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(
      await page
        .locator(".link-item")
        .evaluateAll((items) =>
          items
            .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.offsetHeight < 44)
            .map((el) => el.innerText),
        ),
    ).toEqual([]);
    await page.keyboard.press("Tab");
    await expect(page.locator(".skip")).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(page.locator(".featured")).toBeFocused();
    expect(errors).toEqual([]);
  });
}

test("the link hierarchy and public schema stay in sync", async ({ page }) => {
  await page.goto("/links/");
  const canonical = "https://miguelzacca.dev/links/";
  await expect(page.locator('[rel="canonical"]')).toHaveAttribute("href", canonical);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", canonical);
  await expect(page.locator("h2")).toHaveText([
    "Contato direto",
    "Empresas",
    "Perfis e canais",
    "Para explorar",
  ]);
  const entries = await page.locator(".link-item").evaluateAll((links) =>
    links.map((el, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: el.querySelector("strong").textContent,
      url: el.href,
    })),
  );
  expect(entries.slice(0, 4).map((item) => item.url)).toEqual([
    "https://wa.me/5547997431069",
    "mailto:contato@conecteimob.com.br",
    "https://conecteimob.com.br/",
    "https://voltslab.com.br/",
  ]);
  const schema = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  expect(schema.url).toBe(canonical);
  expect(schema.numberOfItems).toBe(entries.length);
  expect(schema.itemListElement).toEqual(entries);
});

test("directory mobile accessibility", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    viewport: { width: 320, height: 740 },
    reducedMotion: "reduce",
    javaScriptEnabled: true,
  });
  const page = await context.newPage();
  await page.goto(baseURL + "/links/");
  const audit = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(audit.violations).toEqual([]);
  await context.close();
});
