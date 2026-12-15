import { test, expect } from "@playwright/test";
import { readdir } from "node:fs/promises";

test.use({ reducedMotion: "reduce" });

test("the opening identifies Miguel and prioritizes real companies", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".hero-copy")).toContainText(/Empresário de 20 anos e fundador da Conectei/);
  await expect(page.locator(".hero-copy")).toContainText("mais de quatro empresas");
  await expect(page.locator(".explore")).toBeInViewport();
  await page.locator(".explore").click();
  await expect(page.locator("#company-title")).toBeInViewport();
  await expect(page.locator("article").first()).toHaveId("conectei");
  await expect(page.locator(".business h3")).toHaveText(["Volts Lab", "Eventos", "Negócios digitais"]);
  await expect(page.locator(".business").nth(1).locator("a")).toHaveCount(0);
  await expect(page.locator("#volts-lab img")).toHaveAttribute("src", "/assets/link-icons/volts.svg");
  await expect(page.locator('#conectei a[href*="github.com"]')).toHaveAttribute(
    "href",
    /miguelzacca#engenharia-do-produto/,
  );
  await expect(page.locator('a[href*="/projetos/"]')).toHaveCount(0);
  await expect(page.locator("main > section").last()).toHaveId("outra-rota");
});

test("company, profile and contact navigation reaches real destinations", async ({ page }) => {
  await page.goto("/");
  await page.locator('.main-nav [href="#sobre"]').click();
  await expect(page.locator("#bio-title")).toBeInViewport();
  await expect(page.locator('.main-nav [href="#sobre"]')).toHaveAttribute("aria-current", "location");
  await page.locator(".bio a").click();
  await expect(page.locator("#contact-title")).toBeInViewport();
  await expect(page.locator("#contato .pill")).toHaveAttribute("href", "https://wa.me/5547997431069");
  await page.locator('.contact-list [href="/links/"]').click();
  await expect(page).toHaveURL(/\/links\/$/);
  await page.locator(".back").click();
  await expect(page.locator("h1")).toBeInViewport();
});

test("retired routes redirect and dist contains no case gallery or private archive", async ({
  request,
}) => {
  for (const path of ["/projetos", "/projetos/voltslab/", "/projetos/conectei/index.html"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(308);
    expect(response.headers().location).toBe("/#empresas");
  }
  const files = await readdir("dist");
  for (const file of ["onion", "projetos", "deploy"]) expect(files).not.toContain(file);
  expect(await readdir("dist/assets")).not.toContain("projects");
});
