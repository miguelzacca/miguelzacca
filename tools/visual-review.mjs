import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const directory = ".tmp-redesign/review";
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 700],
    [834, 1112],
    [1366, 768],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    for (const [name, path] of [
      ["portfolio", "/"],
      ["links", "/links/"],
    ]) {
      await page.goto("http://127.0.0.1:4173" + path);
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.images].map((img) => {
            img.loading = "eager";
            return img.decode();
          }),
        );
      });
      await page.screenshot({ path: directory + "/" + name + "-" + width + ".png", fullPage: true });
    }
    await page.close();
  }
} finally {
  await browser.close();
}
