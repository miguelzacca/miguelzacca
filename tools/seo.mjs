import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import domino from "@mixmark-io/domino";
import TurndownService from "turndown";
import { seoRoutes } from "./seo-routes.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const generatedFiles = ["index.md", "llms.txt", "llms-full.txt", "profile.jsonld", "sitemap.xml"];
const start = "<!-- BEGIN GENERATED SEO -->";
const end = "<!-- END GENERATED SEO -->";
const readmeStart = "<!-- BEGIN GENERATED PROFILE -->";
const readmeEnd = "<!-- END GENERATED PROFILE -->";

const escapeHtml = (value) =>
  value.replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char],
  );
const ref = (url) => ({ "@id": url });

export function structuredData(profile) {
  const { url, language, person, product, socialImage, title, description, updated } = profile;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": `${url}#person`,
        name: person.name,
        url,
        jobTitle: person.jobTitle,
        description: person.bio,
        mainEntityOfPage: ref(`${url}#webpage`),
        sameAs: [person.github, person.instagram],
        email: person.email,
        telephone: person.telephone,
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "Contato profissional",
          url: person.whatsapp,
          email: person.email,
          telephone: person.telephone,
          availableLanguage: language,
        },
        knowsAbout: person.knowsAbout,
        worksFor: [ref(`${url}#empresa-conectei`), ref(`${url}#volts-lab`)],
      },
      {
        "@type": "WebSite",
        "@id": `${url}#website`,
        url,
        name: "Miguel Zacca — Portfólio",
        description,
        inLanguage: language,
        author: ref(`${url}#person`),
        publisher: ref(`${url}#person`),
      },
      {
        "@type": "ProfilePage",
        "@id": `${url}#webpage`,
        url,
        name: title,
        description,
        inLanguage: language,
        dateModified: updated,
        isPartOf: ref(`${url}#website`),
        mainEntity: ref(`${url}#person`),
        about: [ref(`${url}#person`), ref(`${url}#conectei`)],
        primaryImageOfPage: {
          "@type": "ImageObject",
          url: socialImage.url,
          width: socialImage.width,
          height: socialImage.height,
          caption: socialImage.alt,
        },
        hasPart: [
          { "@type": "WebPageElement", "@id": `${url}#empresas`, name: "Empresas de Miguel Zacca" },
          { "@type": "WebPageElement", "@id": `${url}#sobre`, name: "Sobre Miguel Zacca" },
          { "@type": "WebPageElement", "@id": `${url}#contato`, name: "Contatos profissionais" },
        ],
      },
      {
        "@type": "Organization",
        "@id": `${url}#empresa-conectei`,
        name: product.name,
        url: product.url,
        founder: ref(`${url}#person`),
        sameAs: [product.instagram, product.github],
      },
      {
        "@type": "Organization",
        "@id": `${url}#volts-lab`,
        ...profile.volts,
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${url}#conectei`,
        name: product.name,
        url: product.url,
        applicationCategory: "BusinessApplication",
        applicationSubCategory: "Plataforma de inteligência e operação imobiliária",
        operatingSystem: "Web, PWA",
        inLanguage: language,
        description: product.description,
        creator: ref(`${url}#person`),
        featureList: product.features,
        publisher: ref(`${url}#empresa-conectei`),
        subjectOf: product.documentation,
      },
    ],
  };
}

function metadata(profile, graph) {
  const { url, title, description, person, socialImage } = profile;
  const meta = (attribute, name, value) =>
    `    <meta ${attribute}="${name}" content="${escapeHtml(String(value))}" />`;
  return [
    `    ${start}`,
    `    <title>${escapeHtml(title)}</title>`,
    meta("name", "description", description),
    meta("name", "author", person.name),
    meta(
      "name",
      "robots",
      "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    ),
    `    <link rel="canonical" href="${url}" />`,
    `    <link rel="alternate" type="text/markdown" href="${url}index.md" title="Portfólio completo em Markdown" />`,
    `    <link rel="describedby" type="text/plain" href="${url}llms.txt" title="Guia de conteúdo para agentes" />`,
    `    <link rel="describedby" type="application/ld+json" href="${url}profile.jsonld" title="Dados estruturados do portfólio" />`,
    meta("property", "og:type", "website"),
    meta("property", "og:locale", "pt_BR"),
    meta("property", "og:site_name", person.name),
    meta("property", "og:title", title),
    meta("property", "og:description", description),
    meta("property", "og:url", url),
    meta("property", "og:image", socialImage.url),
    meta("property", "og:image:type", "image/png"),
    meta("property", "og:image:width", socialImage.width),
    meta("property", "og:image:height", socialImage.height),
    meta("property", "og:image:alt", socialImage.alt),
    meta("name", "twitter:card", "summary_large_image"),
    meta("name", "twitter:title", title),
    meta("name", "twitter:description", description),
    meta("name", "twitter:image", socialImage.url),
    meta("name", "twitter:image:alt", socialImage.alt),
    '    <script type="application/ld+json">',
    JSON.stringify(graph, null, 2)
      .replace(/</g, "\\u003c")
      .split("\n")
      .map((line) => `      ${line}`)
      .join("\n"),
    "    </script>",
    `    ${end}`,
  ].join("\n");
}

function contacts(profile) {
  const { person, product } = profile;
  return [
    `- WhatsApp Business / contato direto com Miguel: [${person.telephone}](${person.whatsapp})`,
    `- E-mail / Miguel e Conectei: [${person.email}](mailto:${person.email})`,
    `- GitHub pessoal: [${person.name}](${person.github})`,
    `- Instagram pessoal: [@${new URL(person.instagram).pathname.split("/")[1]}](${person.instagram})`,
    `- Instagram da Conectei: [@${new URL(product.instagram).pathname.split("/")[1]}](${product.instagram})`,
    `- Produto: [${product.name}](${product.url})`,
    `- [${profile.volts.name}](${profile.volts.url})`,
    `- GitHub da Conectei: [conecteimob](${product.github})`,
  ].join("\n");
}

export function landingMarkdown(html, url) {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1];
  if (!main) throw new Error("Landing main content is missing.");
  const converter = new TurndownService({
    headingStyle: "atx",
    bulletListMarker: "-",
    codeBlockStyle: "fenced",
  });
  converter.addRule("absoluteLinks", {
    filter: (node) => node.nodeName === "A" && node.hasAttribute("href"),
    replacement: (content, node) =>
      ` [${content.trim() || node.getAttribute("href")}](${new URL(node.getAttribute("href"), url).href}) `,
  });
  converter.addRule("images", {
    filter: "img",
    replacement: (_content, node) =>
      node.parentNode.nodeName === "H3"
        ? node.getAttribute("alt")
        : node.getAttribute("alt")
          ? `![${node.getAttribute("alt")}](${new URL(node.getAttribute("src"), url).href})`
          : "",
  });
  converter.addRule("inlineSpacing", {
    filter: ["span", "strong", "em"],
    replacement: (content, node) => {
      const delimiter = node.nodeName === "STRONG" ? "**" : node.nodeName === "EM" ? "_" : "";
      return content.trim() ? ` ${delimiter}${content.trim()}${delimiter} ` : "";
    },
  });
  converter.addRule("decorativeContent", {
    filter: (node) =>
      ["SVG", "CANVAS", "SCRIPT", "STYLE", "BUTTON", "DIALOG", "NAV"].includes(
        node.nodeName.toUpperCase(),
      ) ||
      node.hasAttribute("hidden") ||
      node.getAttribute("aria-hidden") === "true",
    replacement: () => "",
  });
  return converter
    .turndown(main)
    .replace(/^(#{1,5}) /gm, "$1# ")
    .replace(/(?<=\S) {2,}(?=\S)/g, " ")
    .replace(/^ +(?=\S)/gm, "")
    .replace(/ +([,.;:!?])(?=\s|$)/g, "$1")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n");
}

export async function renderSeo() {
  const profile = JSON.parse(await readFile(path.join(root, "content/profile.json"), "utf8"));
  const originalHtml = await readFile(path.join(root, "index.html"), "utf8");
  const originalReadme = await readFile(path.join(root, "README.md"), "utf8");
  const vercel = JSON.parse(await readFile(path.join(root, "vercel.json"), "utf8"));
  const seoPaths = new Set(seoRoutes.map((route) => route.src));
  vercel.routes = [...vercel.routes.filter((route) => !seoPaths.has(route.src)), ...seoRoutes];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(profile.updated))
    throw new Error("Set the reviewed content date in content/profile.json.");
  const { url, person, product, links } = profile;
  if (!links || links.url !== `${url}links/` || !/^\d{4}-\d{2}-\d{2}$/.test(links.updated))
    throw new Error("Set the links URL and reviewed date in content/profile.json.");
  const linksHtml = await readFile(path.join(root, "links/index.html"), "utf8");
  const directoryPage = domino.createDocument(linksHtml);
  if (directoryPage.querySelector('link[rel="canonical"]')?.getAttribute("href") !== links.url)
    throw new Error("Links page and public profile disagree.");
  const publicBody = originalHtml.slice(originalHtml.indexOf("<body>"));
  for (const link of [
    person.github,
    person.instagram,
    person.whatsapp,
    `mailto:${person.email}`,
    product.instagram,
    product.url,
    profile.volts.url,
    product.documentation,
  ]) {
    if (!publicBody.includes(`href="${link}"`))
      throw new Error(`Profile and visible landing disagree: ${link}`);
  }
  if (person.telephone !== `+${new URL(person.whatsapp).pathname.slice(1)}`)
    throw new Error("Phone and WhatsApp disagree.");
  if (!publicBody.includes("20 anos") || !publicBody.includes("Empresário"))
    throw new Error("Business profile is missing.");
  const list = Array.from(directoryPage.querySelectorAll("#links a.link-item"), (link, i) => {
    const name = link.querySelector("strong")?.textContent.trim();
    const href = link.getAttribute("href");
    if (!name || !href) throw new Error(`Missing link name or URL at position ${i+1}.`);
    return { "@type": "ListItem", position: i+1, name, url: new URL(href,links.url).href };
  });
  if (!list.length) throw new Error("Empty directory.");
  const directory = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    url: links.url,
    name: "Links de Miguel Zacca",
    numberOfItems: list.length,
    itemListElement: list,
  };
  const linkedData = /<script type="application\/ld\+json">[\s\S]*?<\/script>/;
  if (!linkedData.test(linksHtml)) throw new Error("Missing directory structured data.");
  const directoryJson = JSON.stringify(directory, null, 2)
    .replace(/</g, "\\u003c")
    .split("\n")
    .map((line) => "      " + line)
    .join("\n");
  const directoryHtml = linksHtml.replace(
    linkedData,
    () => `<script type="application/ld+json">\n${directoryJson}\n    </script>`,
  );
  const graph = structuredData(profile);
  const generatedHead = metadata(profile, graph);
  const markerPattern = /    <!-- BEGIN GENERATED SEO -->[\s\S]*?    <!-- END GENERATED SEO -->/;
  if (!markerPattern.test(originalHtml)) throw new Error("SEO markers are missing from index.html.");
  const html = originalHtml.replace(markerPattern, () => generatedHead);
  const profileSection = `${readmeStart}\n## ${profile.title}\n\n${person.bio}\n\n${person.background}\n\n### Contatos e links oficiais\n\n${contacts(profile)}\n\n- [Portfólio na Surface Web](${url})\n- [Portfólio em Markdown](${url}index.md)\n- [Diretório de links](${links.url})\n- [Guia para agentes](${url}llms.txt)\n- [Conteúdo completo para agentes](${url}llms-full.txt)\n- [Dados estruturados JSON-LD](${url}profile.jsonld)\n\nAtualização deste perfil: ${profile.updated}.\n${readmeEnd}`;
  const readmePattern = /<!-- BEGIN GENERATED PROFILE -->[\s\S]*?<!-- END GENERATED PROFILE -->/;
  const readme = readmePattern.test(originalReadme)
    ? originalReadme.replace(readmePattern, () => profileSection)
    : `${profileSection}\n\n---\n\n${originalReadme}`;
  const intro = `# ${profile.title}\n\n> ${profile.description}\n\nURL canônica: ${url}\nIdioma: ${profile.language}\nÚltima revisão do perfil: ${profile.updated}\n\n## Quem é Miguel Zacca?\n\n${person.bio}\n\n## Quais são as empresas de Miguel Zacca?\n\n${person.background}\n\n## O que é a Conectei?\n\n${product.description}\n\n## Como entrar em contato?\n\n${contacts(profile)}\n\n## Fontes públicas\n\n- [Landing e portfólio de Miguel](${url})\n- [Diretório de links](${links.url})\n- [Produto Conectei](${product.url})\n- [Documentação pública da Conectei](${url}README.md)\n- [Repositório original](https://github.com/miguelzacca/miguelzacca)\n\nPerfil publicado pelo próprio Miguel Zacca. As informações sobre a cobertura da Conectei vêm do site oficial da plataforma.\n\n## Portfólio\n\n`;
  const markdown = `${intro}${landingMarkdown(html, url)}\n`;
  const llms = `# Miguel Zacca\n\n> ${profile.description}\n\n${person.bio}\n\n${person.background}\n\nFonte principal: ${url}\nIdioma: ${profile.language}. Perfil revisado em ${profile.updated}.\n\n## Conteúdo\n\n- [Portfólio completo em Markdown](${url}index.md): biografia, empresas, visão de negócio e contato.\n- [Conteúdo completo para agentes](${url}llms-full.txt): portfólio e documentação pública detalhada da Conectei em um arquivo.\n- [Diretório de links](${links.url}): contato, empresas e canais públicos.\n- [README público](${url}README.md): funcionalidades, jornadas, integrações e engenharia da Conectei.\n- [Dados estruturados](${url}profile.jsonld): Person, ProfilePage, WebSite, Organization e SoftwareApplication.\n\n## Contatos oficiais\n\n${contacts(profile)}\n\n## Contexto das fontes\n\nO portfólio descreve o trabalho do próprio autor. A Conectei é o produto criado por Miguel; seus perfis sociais são distintos dos perfis pessoais.\n`;
  const absoluteReadme = readme.replace(/(["'(])\.\/assets\//g, `$1${url}assets/`);
  return {
    "links/index.html": directoryHtml,
    "index.html": html,
    "README.md": readme,
    "vercel.json": `${JSON.stringify(vercel, null, 2)}\n`,
    "index.md": markdown,
    "llms.txt": llms,
    "llms-full.txt": `${markdown}\n---\n\n# Documentação pública da Conectei\n\nFonte: https://github.com/miguelzacca/miguelzacca\n\n${absoluteReadme}\n`,
    "profile.jsonld": `${JSON.stringify(graph, null, 2)}\n`,
    "sitemap.xml": `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${url}</loc>\n    <lastmod>${profile.updated}</lastmod>\n  </url>\n  <url>\n    <loc>${links.url}</loc>\n    <lastmod>${links.updated}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>\n</urlset>\n`,
  };
}

export async function syncSeo({ check = false } = {}) {
  const files = await renderSeo();
  const stale = [];
  for (const [filename, expected] of Object.entries(files)) {
    const current = await readFile(path.join(root, filename), "utf8").catch(() => null);
    if (current === expected) continue;
    if (check) stale.push(filename);
    else await writeFile(path.join(root, filename), expected);
  }
  if (stale.length)
    throw new Error(`Generated SEO is out of date: ${stale.join(", ")}. Run npm run seo:generate.`);
  return files;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await syncSeo({ check: process.argv.includes("--check") });
  console.log("Public profile, Markdown, JSON-LD and metadata are synchronized.");
}
