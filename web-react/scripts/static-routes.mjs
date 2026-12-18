import { readFile, writeFile, mkdir } from "node:fs/promises";
import { renderRoute } from "../.prerender/entry-server.js";
import { writeAgentContent, markdownPath } from "./agent-content.mjs";
import { normalizeBasePath } from "../content/catalog.mjs";
import projects from "../src/data/project-highlights.generated.json" with { type: "json" };

const basePath = normalizeBasePath(process.env.VITE_BASE_PATH || "/");
const siteOrigin = process.env.SITE_ORIGIN || "https://leonedaher.com";
const catalog = await writeAgentContent({ basePath, siteOrigin });
const template = await readFile("dist/index.html", "utf8");
const { certificates } = JSON.parse(
  await readFile("public/assets/certificates/catalog.json", "utf8"),
);
const escape = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const publicUrl = (path) =>
  new URL(`${basePath}${path.replace(/^\//, "")}`, siteOrigin).href;

function pageHtml(document, path = document.path) {
  const localizedPath = path.replace(/^\/pt(?=\/|$)/, "") || "/";
  const translations = catalog.documents.filter(
    (item) => item.id === document.id,
  );
  const metadata = [
    `<meta name="description" content="${escape(document.description)}" />`,
    `<meta property="og:title" content="${escape(document.title)}" />`,
    `<meta property="og:description" content="${escape(document.description)}" />`,
    `<meta property="og:url" content="${escape(document.url)}" />`,
    `<meta property="og:type" content="${document.id === "visual-identity" ? "article" : "website"}" />`,
    `<meta property="og:locale" content="${document.locale === "pt" ? "pt_BR" : "en_US"}" />`,
    `<meta property="og:locale:alternate" content="${document.locale === "pt" ? "en_US" : "pt_BR"}" />`,
    `<meta property="og:image" content="${escape(publicUrl("/icons/Icon-squircle-512.png?v=20261015-2"))}" />`,
    `<meta property="og:image:width" content="512" />`,
    `<meta property="og:image:height" content="512" />`,
    `<meta property="og:image:alt" content="Leone Daher LD monogram" />`,
    `<meta name="twitter:title" content="${escape(document.title)}" />`,
    `<meta name="twitter:description" content="${escape(document.description)}" />`,
    `<meta name="twitter:image" content="${escape(publicUrl("/icons/Icon-squircle-512.png?v=20261015-2"))}" />`,
    `<meta name="twitter:image:alt" content="Leone Daher LD monogram" />`,
    `<link rel="canonical" href="${escape(document.url)}" />`,
    `<link rel="alternate" type="text/markdown" href="${escape(basePath + markdownPath(document.path).slice(1))}" />`,
    `<link rel="describedby" type="text/plain" href="${escape(basePath)}llms.txt" />`,
    ...translations.map(
      (item) =>
        `<link rel="alternate" hreflang="${item.locale === "pt" ? "pt-BR" : "en"}" href="${escape(item.url)}" />`,
    ),
    `<link rel="alternate" hreflang="x-default" href="${escape(translations.find((item) => item.locale === "en").url)}" />`,
    `<script id="portfolio-structured-data" type="application/ld+json">${JSON.stringify(document.schema).replaceAll("<", "\\u003c")}</script>`,
  ].join("\n");
  const markup = renderRoute(localizedPath, {
    locale: document.locale,
    certificates,
  });
  return template
    .replace(
      /<html[^>]*>/,
      `<html lang="${document.locale === "pt" ? "pt-BR" : "en"}" data-theme="dark">`,
    )
    .replace(/<title>.*?<\/title>/s, `<title>${escape(document.title)}</title>`)
    .replace(
      /<meta\s+(?:name="description"|property="og:(?:title|description|type)")[^>]*>/g,
      "",
    )
    .replace("</head>", `${metadata}\n</head>`)
    .replace('<div id="root"></div>', `<div id="root">${markup}</div>`);
}
for (const document of catalog.documents) {
  const directory = `dist${document.path === "/" ? "" : document.path.replace(/\/$/, "")}`;
  await mkdir(directory, { recursive: true });
  await writeFile(`${directory}/index.html`, pageHtml(document));
}
for (const alias of [
  "ios",
  "pt/ios",
  "ios/artigos/identidade-visual",
  "pt/ios/artigos/identidade-visual",
]) {
  const locale = alias.startsWith("pt/") ? "pt" : "en";
  const id = alias.includes("artigos") ? "visual-identity" : "profile";
  const document = catalog.documents.find(
    (item) => item.id === id && item.locale === locale,
  );
  await mkdir(`dist/${alias}`, { recursive: true });
  await writeFile(`dist/${alias}/index.html`, pageHtml(document));
}
// Fragments never reach link crawlers. Give the project its own URL and keep
// the generic LinkedIn shortcut and the rest of the portfolio independent.
function projectPreview(project, locale, url) {
  const image = escape(publicUrl(`/assets/brand/${project.id}.png`));
  const name = escape(project.name);
  const description = escape(project.description[locale]);
  return `<meta property="og:type" content="website" />
<meta property="og:url" content="${escape(url)}" />
<meta property="og:title" content="${name}" />
<meta property="og:description" content="${description}" />
<meta property="og:image" content="${image}" />
<meta property="og:image:type" content="image/png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${name}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${name}" />
<meta name="twitter:description" content="${description}" />
<meta name="twitter:image" content="${image}" />
<meta name="twitter:image:alt" content="${name}" />`;
}
function redirectHtml(target, canonical, locale = "en", ref, project) {
  return `<!doctype html>
<html lang="${locale === "pt" ? "pt-BR" : "en"}"><head>
<meta charset="UTF-8" />
<meta name="robots" content="noindex" />
${project ? projectPreview(project, locale, canonical) : `<meta http-equiv="refresh" content="0;url=${escape(target)}" />`}
<link rel="canonical" href="${escape(canonical)}" />
<title>${escape(project?.name ?? "Leone Daher — Portfolio")}</title>
<script>const destination=new URL(${JSON.stringify(target).replaceAll("<", "\\u003c")},window.location.href);destination.search=window.location.search;${ref ? `destination.searchParams.set("ref",${JSON.stringify(ref)});try{document.cookie="portfolio_attribution_ref="+${JSON.stringify(ref)}+"; Path=/; SameSite=Lax"+(window.location.protocol==="https:"?"; Secure":"");}catch{}` : ""}destination.hash=destination.hash||window.location.hash;window.location.replace(destination.pathname+destination.search+destination.hash);</script>
</head><body><a href="${escape(target)}">${locale === "pt" ? "Continuar para o portfólio" : "Continue to the portfolio"}</a></body></html>`;
}
const recomp = projects.find((project) => project.id === "recomp-center");
for (const locale of ["en", "pt"]) {
  const localizedRoot = locale === "pt" ? "pt/" : "";
  const projectRoute = `${localizedRoot}in/${recomp.id}/`;
  await mkdir(`dist/${projectRoute}`, { recursive: true });
  await writeFile(
    `dist/${projectRoute}index.html`,
    redirectHtml(
      `${basePath}${localizedRoot}?ref=in#${recomp.id}`,
      publicUrl(projectRoute),
      locale,
      "in",
      recomp,
    ),
  );
  for (const channel of ["in", "ig", "fb"]) {
    const route = `${localizedRoot}${channel}`;
    const target = `${basePath}${localizedRoot}?ref=${channel}`;
    await mkdir(`dist/${route}`, { recursive: true });
    await writeFile(
      `dist/${route}/index.html`,
      redirectHtml(target, publicUrl(`/${localizedRoot}`), locale, channel),
    );
  }
}
for (const document of catalog.documents.filter(
  (item) => item.locale === "en",
)) {
  const route = `en${document.path === "/" ? "" : document.path}`;
  await mkdir(`dist/${route}`, { recursive: true });
  await writeFile(
    `dist/${route}/index.html`,
    redirectHtml(new URL(document.url).pathname, document.url),
  );
  await writeFile(`dist/${route}/index.md`, document.markdown);
}
for (const alias of [
  "ios",
  "ios/artigos/identidade-visual",
  "in",
  "ig",
  "fb",
]) {
  await mkdir(`dist/en/${alias}`, { recursive: true });
  const canonical = catalog.documents.find(
    (item) =>
      item.locale === "en" &&
      item.id === (alias.includes("artigos") ? "visual-identity" : "profile"),
  ).url;
  const channel = ["in", "ig", "fb"].includes(alias) ? alias : undefined;
  const target = channel
    ? `${basePath}?ref=${channel}`
    : `${basePath}${alias}/`;
  await writeFile(
    `dist/en/${alias}/index.html`,
    redirectHtml(target, canonical, "en", channel),
  );
}
await writeFile(
  "dist/404.html",
  template.replace(
    '<div id="root"></div>',
    `<div id="root">${renderRoute("/not-found")}</div>`,
  ),
);
await writeFile(
  "dist/build-config.json",
  JSON.stringify({ basePath, siteOrigin }),
);
console.log(
  `Static HTML: ${catalog.documents.length} localized pages, Markdown, structured data and crawl maps.`,
);
