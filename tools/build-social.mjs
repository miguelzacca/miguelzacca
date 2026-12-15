import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";

// Run against npm run dev after building the WebGL bundle. Render the same
// geometry at rest for social sharing, reduced motion and older hardware.
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
    reducedMotion: "reduce",
  });
  await page.goto("http://127.0.0.1:4173/");
  const data = await page.evaluate(async () => {
    const { createSculpture } = await import("/assets/signature.js");
    const canvas = document.createElement("canvas");
    const wheel = createSculpture(canvas);
    wheel.resize(1280);
    wheel.draw({});
    const ring = canvas.toDataURL("image/webp", 0.9);
    wheel.resize(760);
    wheel.draw({});
    const mobile = canvas.toDataURL("image/webp", 0.86);
    wheel.resize(880);
    wheel.drawMark();
    const mark = canvas.toDataURL("image/webp", 0.88);
    wheel.dispose();
    return { ring, mobile, mark };
  });
  await writeFile("assets/forma.webp", Buffer.from(data.ring.split(",")[1], "base64"));
  await writeFile("assets/forma-mobile.webp", Buffer.from(data.mobile.split(",")[1], "base64"));
  await writeFile("assets/z.webp", Buffer.from(data.mark.split(",")[1], "base64"));
  await page.setContent(`<!doctype html><html lang="pt-BR"><meta charset="utf-8">
    <link rel="stylesheet" href="/styles.css">
    <style>body{padding:54px 64px}main{position:absolute;top:134px}h1{font-size:148px!important}
    p{margin-top:34px;font-size:26px;letter-spacing:-.025em}img.art{position:absolute;right:18px;top:0}
    footer{position:absolute;bottom:48px;font-size:18px}</style>
    <img src="/assets/monogram.svg" width="68" alt="">
    <main><h1>Miguel<br>Zacca<span class="period">.</span></h1>
    <p>Empresário de 20 anos e fundador da Conectei.</p></main>
    <img class="art" src="/assets/forma.webp" width="630" alt="">
    <footer>miguelzacca.dev</footer></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "assets/portfolio-social.png" });
} finally {
  await browser.close();
}
