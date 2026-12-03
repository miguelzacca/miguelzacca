import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const canonical = "https://miguelzacca.dev/links/";
const destinations = [
  ["Portfólio", "/"],
  ["Conectei", "https://conecteimob.com.br/"],
  ["Universe Digital", "https://universedigital.com.br/"],
  ["Volts Lab", "https://voltslab.com.br/"],
  ["Lab", "https://lab.miguelzacca.dev/"],
  ["Gislaine Duarte", "https://gislaineduarte.com.br/"],
  ["Obsidion LAB", "https://obsidion.com.br/"],
  ["Jorge Zacca", "https://jorgezacca.com.br/"],
  ["Arquivo Imobiliário", "https://www.arquivoimobiliario.com.br/"],
  ["GitHub", "https://github.com/miguelzacca"],
  ["Instagram pessoal", "https://www.instagram.com/mz_miguelzacca/"],
  ["Instagram Conectei", "https://www.instagram.com/conectei.imob/"],
  ["Covil Clube", "https://covilclube.com/"],
  ["Zacca Imobiliária", "https://zaccaimoveis.com.br/"],
];

test.describe("public links directory", () => {
  test.use({ serviceWorkers: "block" });
  test.setTimeout(60_000);

  for (const viewport of [
    { width: 1440, height: 1000 },
    { width: 1366, height: 768 },
    { width: 390, height: 844 },
    { width: 320, height: 740 },
  ]) {
    test(`all destinations remain readable at ${viewport.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/links/");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Meus links.",
      );
      const links = page.locator("#links .link-item");
      await expect(links).toHaveCount(destinations.length);
      for (const link of await links.all()) {
        await link.scrollIntoViewIfNeeded();
        await expect(link).toBeInViewport();
        const bounds = await link.boundingBox();
        expect(bounds.width).toBeGreaterThan(0);
        expect(bounds.height).toBeGreaterThanOrEqual(44);
      }
      const overflow = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        const offenders = [
          ...document.querySelectorAll("main h1, main h2, main p, main a"),
        ].filter((element) => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return (
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            rect.width > 0 &&
            (rect.left < -1 || rect.right > width + 1)
          );
        });
        return {
          viewport: width,
          document: document.documentElement.scrollWidth,
          offenders: offenders.map((element) => element.textContent.trim()),
        };
      });
      expect(overflow.document, JSON.stringify(overflow)).toBeLessThanOrEqual(
        overflow.viewport + 1,
      );
      expect(overflow.offenders).toEqual([]);
    });
  }

  test("existing destinations and external-site disclosure stay intact", async ({
    page,
  }) => {
    await page.goto("/links/");
    const links = page.locator("#links .link-item");
    await expect(links).toHaveCount(destinations.length);
    for (const [index, [name, href]] of destinations.entries()) {
      const link = links.nth(index);
      await expect(link.locator("strong")).toHaveText(name);
      await expect(link).toHaveAttribute("href", href);
      if (href.startsWith("https://")) {
        await expect(link).toHaveAttribute("target", "_blank");
        await expect(link).toHaveAttribute("rel", /\bnoopener\b/);
        await expect(link).toHaveAttribute("rel", /\bnoreferrer\b/);
        await expect(link).toHaveAccessibleName(/abre em nova aba/i);
      }
    }
    const covil = page.locator('a[href="https://covilclube.com/"]');
    await expect(covil).toContainText(
      "Apenas um link externo. Não sou dono nem tenho envolvimento com o site ou seus eventos.",
    );
    await expect(page.locator(".private-note")).toContainText(
      "Nem todo trabalho pode ser mostrado.",
    );
    await expect(page.locator(".site-footer a")).toHaveAttribute(
      "href",
      "/#contato",
    );
  });

  test("canonical metadata and ItemList describe the visible directory", async ({
    page,
  }) => {
    await page.goto("/links/");
    await expect(page).toHaveTitle("Links — Miguel Zacca");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      canonical,
    );
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute(
      "content",
      canonical,
    );
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /Miguel Zacca/,
    );
    const schema = await page
      .locator('script[type="application/ld+json"]')
      .evaluate((element) => JSON.parse(element.textContent));
    expect(schema["@type"]).toBe("ItemList");
    expect(schema.url).toBe(canonical);
    expect(schema.numberOfItems).toBe(destinations.length);
    expect(schema.itemListElement).toEqual(
      destinations.map(([name, href], index) => ({
        "@type": "ListItem",
        position: index + 1,
        name,
        url: new URL(href, canonical).href,
      })),
    );
  });

  test("keyboard can skip to the directory and jump between its groups", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/links/");
    await page.keyboard.press("Tab");
    await expect(page.locator(".skip-link")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/links\/#links$/);
    await page.keyboard.press("Tab");
    await expect(page.locator("#links .link-item").first()).toBeFocused();
    for (const id of ["projetos", "canais", "externos"]) {
      const anchor = page.locator(`.directory-index a[href="#${id}"]`);
      await anchor.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(page.locator(`#${id} h2`)).toBeInViewport();
    }
  });

  test("local icons, fonts and styles load without broken resources", async ({
    page,
    baseURL,
  }) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("requestfailed", (request) => errors.push(request.url()));
    page.on("response", (response) => {
      if (response.url().startsWith(baseURL) && response.status() >= 400) {
        errors.push(`${response.status()} ${response.url()}`);
      }
    });
    await page.goto("/links/");
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.locator("img").evaluateAll((images) =>
        images
          .filter((image) => !image.complete || image.naturalWidth === 0)
          .map((image) => image.src),
      ),
    ).toEqual([]);
    expect(
      await page.evaluate(() =>
        [...document.fonts].every((font) => font.status === "loaded"),
      ),
    ).toBe(true);
    await expect(page.locator('link[rel="stylesheet"]')).toHaveAttribute(
      "href",
      "/links/styles.css",
    );
    expect(errors).toEqual([]);
  });

  test("without JavaScript all destinations and disclosures remain readable", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      serviceWorkers: "block",
      viewport: { width: 390, height: 844 },
    });
    try {
      const page = await context.newPage();
      await page.goto(`${baseURL}/links/`);
      await expect(page.locator("h1")).toBeVisible();
      const links = page.locator("#links .link-item");
      await expect(links).toHaveCount(destinations.length);
      await expect
        .poll(() =>
          links.evaluateAll((items) =>
            items.every((item) => getComputedStyle(item).opacity === "1"),
          ),
        )
        .toBe(true);
      for (const link of await links.all()) await expect(link).toBeVisible();
      await expect(page.locator(".link-item__disclaimer")).toBeVisible();
      await page.locator('.directory-index a[href="#canais"]').click();
      await expect(page).toHaveURL(/#canais$/);
    } finally {
      await context.close();
    }
  });

  test("reduced motion keeps the directory static and the mobile accessibility audit passes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/links/");
    expect(
      await page.locator("#links .link-item").evaluateAll((items) =>
        items.every((item) => {
          const style = getComputedStyle(item);
          return style.animationName === "none" && style.opacity === "1";
        }),
      ),
    ).toBe(true);
    const audit = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      audit.violations.map((violation) => ({
        id: violation.id,
        nodes: violation.nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  });
});
