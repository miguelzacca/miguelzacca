import { readdir, readFile, writeFile, mkdir, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "content", "projects");
const origin = "https://miguelzacca.dev";
const kinds = new Set(["product", "website", "study"]);
const kindLabel = { product: "Produto digital", website: "Site", study: "Exploração de interface" };
const escape = (value = "") => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const link = (url) => {
  if (!/^https:\/\//.test(url)) throw new Error(`Project URLs must use HTTPS: ${url}`);
  return escape(url);
};

function assetPath(value) {
  if (!/^assets\/projects\/[a-z0-9-]+\.(?:webp|png|jpe?g)$/.test(value))
    throw new Error(`Unexpected project image path: ${value}`);
  return path.join(root, value);
}

export async function readProjects() {
  const names = (await readdir(source)).filter((name) => name.endsWith(".json"));
  const projects = await Promise.all(names.map(async (name) => {
    const project = JSON.parse(await readFile(path.join(source, name), "utf8"));
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(project.id) || name !== `${project.id}.json`)
      throw new Error(`Project filename and id must match: ${name}`);
    for (const key of ["name", "category", "summary", "url", "image", "color", "kind"])
      if (typeof project[key] !== "string" || !project[key].trim()) throw new Error(`${name}: missing ${key}`);
    if (!kinds.has(project.kind)) throw new Error(`${name}: unexpected kind`);
    if (!/^#[0-9a-f]{6}$/i.test(project.color)) throw new Error(`${name}: invalid color`);
    link(project.url);
    for (const key of ["stack", "highlights", "sections", "metrics", "gallery"])
      if (!Array.isArray(project[key])) throw new Error(`${name}: ${key} must be an array`);
    if (!project.sections.length) throw new Error(`${name}: at least one section is required`);
    await access(assetPath(project.image));
    for (const image of project.gallery) {
      if (!image.alt || !image.caption) throw new Error(`${name}: gallery images need alt and caption`);
      await access(assetPath(image.src));
    }
    for (const section of project.sections)
      if (!section.title || !section.body) throw new Error(`${name}: empty section`);
    return project;
  }));
  projects.sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.name.localeCompare(b.name, "pt-BR"));
  if (new Set(projects.map((project) => project.id)).size !== projects.length) throw new Error("Duplicate project id");
  return projects;
}

export function renderProjectIndex(projects) {
  return `<div class="project-catalog__grid" data-project-grid>
${projects.map((project, index) => `  <article class="catalog-card" data-project-kind="${escape(project.kind)}" style="--project-color:${escape(project.color)}">
    <a class="catalog-card__link" href="projetos/${escape(project.id)}/" data-project-open="${escape(project.id)}">
      <div class="catalog-card__visual"><img src="${escape(project.image)}" alt="${escape(project.imageAlt || `Apresentação do projeto ${project.name}`)}" loading="lazy" decoding="async" /><span class="catalog-card__open" aria-hidden="true">Explorar ↗</span></div>
      <div class="catalog-card__body"><p class="catalog-card__category"><span>${String(index + 1).padStart(2, "0")} / ${escape(project.category)}</span><span aria-hidden="true">↗</span></p><h3>${escape(project.name)}</h3><p class="catalog-card__summary">${escape(project.summary)}</p><span class="catalog-card__kind">${escape(kindLabel[project.kind])}</span></div>
    </a>
  </article>`).join("\n")}
</div>`;
}

function renderGallery(project) {
  return project.gallery.filter((image) => image.src !== project.image).map((image, index) => {
    const layout = ["photo", "scroll"].includes(image.layout) ? image.layout : "screen";
    const visual = `<img src="../../${escape(image.src)}" alt="${escape(image.alt)}" loading="lazy" decoding="async" />`;
    return `<figure class="case-gallery__item case-gallery__item--${layout}" data-enter>
      <div class="case-gallery__visual"${layout === "scroll" ? ' tabindex="0" role="region" aria-label="Captura completa da loja; role para explorar"' : ""}>${layout === "scroll" ? visual : `<a href="../../${escape(image.src)}" target="_blank" rel="noopener" aria-label="Abrir imagem completa: ${escape(image.alt)}">${visual}</a>`}</div>
      <figcaption><span class="case-eyebrow">${String(index + 1).padStart(2, "0")} / ${layout === "photo" ? "Material visual" : "Interface"}</span><p>${escape(image.caption)}</p>${layout === "scroll" ? '<span class="case-gallery__hint">Role a captura para explorar o fluxo completo ↓</span>' : '<span class="case-gallery__hint">Abrir imagem completa ↗</span>'}</figcaption>
    </figure>`;
  }).join("\n");
}

function renderProjectPage(project, next) {
  const canonical = `${origin}/projetos/${project.id}/`;
  const title = `${project.name} — Projeto | Miguel Zacca`;
  const graph = { "@context": "https://schema.org", "@graph": [
    { "@type": "WebPage", "@id": canonical, url: canonical, name: title, description: project.summary, inLanguage: "pt-BR", isPartOf: { "@id": `${origin}/#website` }, image: `${origin}/${project.image}` },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Miguel Zacca", item: `${origin}/` },
      { "@type": "ListItem", position: 2, name: project.name, item: canonical },
    ] },
  ] };
  const json = JSON.stringify(graph).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="pt-BR"><head>
  <meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <title>${escape(title)}</title><meta name="description" content="${escape(project.summary)}" /><meta name="author" content="Miguel Zacca" />
  <meta name="robots" content="index, follow, max-image-preview:large" /><meta name="theme-color" content="#10110f" />
  <link rel="canonical" href="${canonical}" /><link rel="icon" href="../../assets/mz-mark.svg" type="image/svg+xml" />
  <meta property="og:type" content="website" /><meta property="og:locale" content="pt_BR" /><meta property="og:site_name" content="Miguel Zacca" />
  <meta property="og:title" content="${escape(title)}" /><meta property="og:description" content="${escape(project.summary)}" /><meta property="og:url" content="${canonical}" /><meta property="og:image" content="${origin}/${escape(project.image)}" />
  <meta name="twitter:card" content="summary_large_image" /><meta name="twitter:title" content="${escape(title)}" /><meta name="twitter:description" content="${escape(project.summary)}" /><meta name="twitter:image" content="${origin}/${escape(project.image)}" />
  <link rel="preload" href="../../assets/fonts/manrope-latin-variable.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="../../assets/project-pages.css" />
  <script type="application/ld+json">${json}</script>
</head><body style="--project-color:${escape(project.color)}">
  <a class="case-skip" href="#conteudo">Ir para o conteúdo</a>
  <header class="case-header"><a class="case-brand" href="../../"><img src="../../assets/mz-mark.svg" width="28" height="28" alt="" /><span>Miguel Zacca<small>Produto & engenharia</small></span></a><nav aria-label="Navegação do projeto"><a href="../../#projetos">← Todos os projetos</a><a class="case-header__contact" href="../../#contato">Vamos conversar ↗</a></nav></header>
  <main id="conteudo">
    <section class="case-hero case-wrap">
      <div class="case-hero__meta"><p class="case-eyebrow">${escape(project.category)}</p><span class="case-kind">${escape(kindLabel[project.kind])}</span></div>
      <h1>${escape(project.name)}<span aria-hidden="true">↗</span></h1>
      <div class="case-hero__bottom"><p class="case-lead">${escape(project.summary)}</p><a class="case-button" href="${link(project.url)}" target="_blank" rel="noopener noreferrer">${project.kind === "study" ? "Abrir exploração" : "Visitar o projeto"}<span aria-hidden="true">↗</span></a></div>
      <ul class="case-stack" aria-label="Tecnologias e plataformas">${project.stack.map((item) => `<li>${escape(item)}</li>`).join("")}</ul>
    </section>
    <figure class="case-cover case-wrap" data-enter><a href="../../${escape(project.image)}" target="_blank" rel="noopener" aria-label="Abrir imagem completa de ${escape(project.name)}"><div class="case-cover__frame"><img src="../../${escape(project.image)}" alt="${escape(project.imageAlt || `Apresentação do projeto ${project.name}`)}" fetchpriority="high" decoding="async" /></div></a><figcaption><span>${escape(project.name)} / ${project.kind === "study" ? "Exploração de interface" : "Projeto"}</span><span>${project.id === "obaoba" || project.id === "voltslab" ? "Material visual do projeto" : "Interface · captura do projeto"}</span></figcaption></figure>
    <section class="case-details" aria-labelledby="case-decisions"><div class="case-wrap">
      <div class="case-section-heading"><p class="case-eyebrow">O trabalho, pelas decisões</p><h2 id="case-decisions">O que foi<br /><em>construído.</em></h2></div>
      <div class="case-highlights">${project.highlights.map((item, index) => `<p><span>${String(index + 1).padStart(2, "0")}</span>${escape(item)}</p>`).join("")}</div>
      ${project.metrics.length ? `<div class="case-metrics">${project.metrics.map((metric) => `<div><strong>${escape(metric.value)}</strong><p>${escape(metric.label)}</p><small>${escape(metric.note)}</small></div>`).join("")}</div>` : ""}
      <div class="case-decisions">${project.sections.map((section, index) => `<article data-enter><span class="case-eyebrow">${String(index + 1).padStart(2, "0")} / Decisão</span><h3>${escape(section.title)}</h3><p>${escape(section.body)}</p></article>`).join("")}</div>
    </div></section>
    <section class="case-gallery case-wrap" aria-label="Imagens do projeto">${renderGallery(project)}</section>
    ${project.kind === "study" ? '<aside class="case-note case-wrap"><span class="case-eyebrow">Sobre esta apresentação</span><p>Exploração de interface do acervo. Conteúdos, dados e fluxos comerciais são demonstrativos; a inclusão não declara uma contratação comercial. Imagens e materiais preservam o contexto da referência.</p></aside>' : ""}
    <section class="case-next case-wrap"><p class="case-eyebrow">Continuar explorando</p><a href="../${escape(next.id)}/"><span>${escape(next.name)}</span><i aria-hidden="true">↗</i></a><div><a href="../../#projetos">← Voltar ao portfólio</a><a href="../../#contato">Conversar sobre um projeto ↗</a></div></section>
  </main>
  <footer class="case-footer case-wrap"><span>Miguel Zacca / Produto, experiência e engenharia</span><a href="${link(project.url)}" target="_blank" rel="noopener noreferrer">${escape(new URL(project.url).hostname)} ↗</a></footer>
  <script>
    (()=>{const preference=matchMedia('(prefers-reduced-motion: reduce)');if(preference.matches||!('IntersectionObserver'in window))return;const targets=[...document.querySelectorAll('[data-enter]')];const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;entry.target.classList.add('is-visible');observer.unobserve(entry.target)}},{rootMargin:'0px 0px -30px 0px'});document.documentElement.classList.add('case-motion');targets.forEach(target=>observer.observe(target));preference.addEventListener('change',()=>{document.documentElement.classList.remove('case-motion');observer.disconnect()},{once:true});window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});})();
  </script>
</body></html>\n`;
}

/** Generates project data and pages only; the caller owns root index injection. */
export async function syncProjects() {
  const projects = await readProjects();
  const serialized = JSON.stringify(projects, null, 2).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  const files = ["assets/project-data.js"];
  await writeFile(path.join(root, "assets", "project-data.js"), `/* Generated from content/projects/*.json by tools/projects.mjs. */\nexport const projects = ${serialized};\nexport default projects;\n`, "utf8");
  for (const [index, project] of projects.entries()) {
    const directory = path.join(root, "projetos", project.id);
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, "index.html"), renderProjectPage(project, projects[(index + 1) % projects.length]), "utf8");
    files.push(`projetos/${project.id}/index.html`);
  }
  return { projects, indexMarkup: renderProjectIndex(projects), files };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await syncProjects();
  console.log(`Generated ${result.projects.length} projects and ${result.files.length} files. Root index was not modified.`);
}
