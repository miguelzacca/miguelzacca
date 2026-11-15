import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { syncProjects } from "./projects.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

export async function syncHomeProjects() {
  const { projects, indexMarkup } = await syncProjects();
  let html = await readFile(path.join(root, "index.html"), "utf8");
  const featured = ["conectei", "universedigital", "voltslab"].map(id => projects.find(project => project.id === id));
  if (featured.some(project => !project)) throw new Error("The three featured projects must exist.");
  const slides = featured.map((project, i) => `
              <article class="showcase-slide${i === 0 ? " is-active" : ""}" data-slide="${project.id}">
                <img src="${escapeHtml(project.image)}" width="1440" height="900" alt="${escapeHtml(project.imageAlt || project.name)}" loading="lazy" decoding="async" />
                <figcaption><p class="eyebrow">${escapeHtml(project.category)}</p><h3>${escapeHtml(project.name)}</h3><p>${escapeHtml(project.summary)}</p><a class="text-link" href="projetos/${project.id}/" data-project-open="${project.id}">Explorar projeto <span aria-hidden="true">↗</span></a></figcaption>
              </article>`).join("\n");
  const replacements = [
    ["SHOWCASE", slides],
    ["PROJECT INDEX", indexMarkup],
  ];
  for (const [name, markup] of replacements) {
    const pattern = new RegExp(`<!-- BEGIN ${name} -->[\\s\\S]*?<!-- END ${name} -->`);
    if (!pattern.test(html)) throw new Error(`Missing ${name} markers in index.html.`);
    html = html.replace(pattern, `<!-- BEGIN ${name} -->\n${markup}\n        <!-- END ${name} -->`);
  }
  await writeFile(path.join(root, "index.html"), html);
  return projects;
}
