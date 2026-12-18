import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { request } from "node:http";
import { readFile } from "node:fs/promises";
import { APP_STORIES } from "../src/data/app-stories.js";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";

const config = JSON.parse(await readFile("dist/build-config.json", "utf8"));
const catalog = JSON.parse(await readFile("dist/portfolio.json", "utf8"));
const prefix =
  config.basePath === "/" ? "" : config.basePath.replace(/\/$/, "");
let server,
  origin,
  output = "";
const local = (url) => origin + new URL(url).pathname;
const decode = (value) =>
  value.replaceAll("&amp;", "&").replaceAll("&quot;", '"');
const conkordProjects = [
  ["/apps/van-cranenbroek", "Van Cranenbroek"],
  ["/apps/lyzer-collect", "Lyzer"],
  ["/apps/lyzer-deliver", "Lyzer"],
  ["/experiencias#lyzer", "Lyzer"],
  ["/experiencias#ctt", "CTT"],
  ["/experiencias#ey", "EY"],
  ["/experiencias#iberdrola", "Iberdrola"],
  ["/experiencias#monchique", "Água Monchique"],
  ["/experiencias#fullsix", "Fullsix"],
  ["/experiencias#code-495", "Code 495"],
  ["/experiencias#ascendi", "Ascendi"],
];
const conkordProjectPaths = conkordProjects.map(([path]) => path);
const magRecognitionPostURL =
  "https://www.linkedin.com/feed/update/urn:li:activity:6631633718349967360/";
const routePath = (href) => {
  const url = new URL(href, origin);
  return url.pathname.replace(/\/$/, "") + url.hash;
};
const plainText = (html) =>
  decode(html.replace(/<[^>]+>/g, " "))
    .replaceAll("&#x27;", "'")
    .replace(/\s+/g, " ")
    .trim();
const experienceArticle = (html, id) => {
  const article = html.match(
    new RegExp(`<article\\b[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)<\\/article>`),
  )?.[1];
  assert.ok(article, id);
  return article;
};

before(async () => {
  const socket = createServer();
  await new Promise((resolve) => socket.listen(0, "127.0.0.1", resolve));
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  origin = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server.mjs"], {
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", (data) => (output += data));
  server.stderr.on("data", (data) => (output += data));
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      if ((await fetch(`${origin}/api/health`)).ok) return;
    } catch {
      /* Wait for the isolated server to listen. */
    }
    if (server.exitCode !== null) throw new Error(output);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Node server did not start: ${output}`);
});
after(async () => {
  if (!server || server.exitCode !== null) return;
  const exited = new Promise((resolve) => server.once("exit", resolve));
  server.kill("SIGTERM");
  await exited;
});

test("all localized pages expose real content, canonical metadata and matching Markdown without JavaScript", async () => {
  for (const doc of catalog.documents) {
    const response = await fetch(local(doc.url));
    assert.equal(response.status, 200, doc.url);
    const html = await response.text();
    assert.match(html, /<main\b/);
    assert.match(
      html,
      new RegExp(`<html lang="${doc.locale === "pt" ? "pt-BR" : "en"}"`),
    );
    assert.ok(html.includes(doc.url));
    const defaultDocument = catalog.documents.find(
      (item) => item.id === doc.id && item.locale === "en",
    );
    assert.ok(
      html.includes(`hreflang="x-default" href="${defaultDocument.url}"`),
    );
    const schemaText = html.match(
      /<script id="portfolio-structured-data" type="application\/ld\+json">(.*?)<\/script>/s,
    )?.[1];
    assert.ok(schemaText, doc.path);
    assert.deepEqual(JSON.parse(schemaText), doc.schema);
    const body = html.slice(html.indexOf('<div id="root">'));
    assert.match(body, /<h[12]\b/);
    assert.ok(doc.title.includes("Leone Daher"), doc.path);
    if (doc.id === "profile" || doc.id === "apps") {
      assert.match(body, /<h1\b/);
      assert.ok(!body.includes('alt=""'), doc.path);
    }
    if (doc.id === "profile") {
      assert.match(body, /<h1[^>]*>.*Leone Daher.*<\/h1>/s);
    }
    if (doc.id === "certificates")
      assert.equal((body.match(/class="certificate-card /g) || []).length, 15);
    if (!["profile"].includes(doc.id))
      assert.ok(!body.includes('id="home"'), doc.path);
    const markdown = await fetch(local(doc.markdownUrl));
    assert.equal(markdown.status, 200);
    assert.match(markdown.headers.get("content-type"), /text\/markdown/);
    assert.equal(await markdown.text(), doc.markdown);
    assert.ok(response.headers.get("link").includes("llms.txt"));
    assert.ok(
      response.headers.get("link").includes(new URL(doc.markdownUrl).pathname),
    );
  }
});

test("personal projects expose their official links without inheriting each other's metrics", async () => {
  const promosaico = catalog.profile.featuredProjects.find(
    (project) => project.id === "radar-ofertas",
  );
  assert.equal(promosaico.kind, "personal");
  assert.equal(promosaico.href, "https://promosaico.com.br/");
  assert.equal(
    promosaico.appStoreHref,
    "https://apps.apple.com/br/app/promosaico/id6831456134",
  );
  assert.equal(
    promosaico.googlePlayHref,
    "https://play.google.com/store/apps/details?id=br.com.promosaico",
  );
  const storeLinks = [promosaico.appStoreHref, promosaico.googlePlayHref];
  for (const locale of ["en", "pt"]) {
    const doc = catalog.documents.find(
      (item) => item.id === "profile" && item.locale === locale,
    );
    const html = await (await fetch(local(doc.url))).text();
    const section = html.match(
      /<section\b[^>]*\bid="promosaico"[^>]*>([\s\S]*?)<\/section>/,
    )?.[1];
    assert.ok(section);
    const personal = locale === "pt" ? "Projeto pessoal" : "Personal project";
    const primary =
      locale === "pt"
        ? "Projeto pessoal principal"
        : "Primary personal project";
    assert.ok(plainText(section).includes(primary));
    for (const href of [promosaico.href, ...storeLinks]) {
      assert.ok(section.includes(`href="${href}"`));
      assert.ok(doc.markdown.includes(href));
    }
    const blocks = doc.markdown.split(/^## /m);
    const promosaicoBlock = blocks.find((block) =>
      block.startsWith("Promosaico\n"),
    );
    const recompBlock = blocks.find((block) =>
      block.startsWith("Recomp Center\n"),
    );
    assert.ok(promosaicoBlock.includes(primary));
    for (const [index, name] of ["App Store", "Google Play"].entries()) {
      const href = storeLinks[index];
      const markdownLink = `[${name}](${href})`;
      assert.ok(promosaicoBlock.includes(markdownLink));
      assert.equal(doc.markdown.split(`](${href})`).length - 1, 1);
      assert.equal(html.split(`href="${href}"`).length - 1, 1);
    }
    const featuredApps = locale === "pt" ? "Apps em destaque" : "Featured apps";
    const featuredIndex = blocks.findIndex((block) =>
      block.startsWith(featuredApps + "\n"),
    );
    assert.ok(blocks.indexOf(promosaicoBlock) < featuredIndex);
    assert.ok(featuredIndex < blocks.indexOf(recompBlock));
    const number = new Intl.NumberFormat(locale === "pt" ? "pt-BR" : "en")
      .format;
    const story = APP_STORIES[locale].promosaico;
    assert.deepEqual(
      story.map(({ id }) => id),
      ["scale", "cache", "queue", "recovery", "loading"],
    );
    const headings = [...promosaicoBlock.matchAll(/^### (.+)$/gm)].map(
      ([, heading]) => heading,
    );
    assert.deepEqual(
      headings,
      story.map(({ title }) => title),
    );
    for (const { title, paragraphs } of story) {
      const topic = promosaicoBlock
        .split(`### ${title}\n\n`)[1]
        .split("\n### ")[0];
      for (const paragraph of paragraphs)
        assert.ok(topic.includes(`- ${paragraph}`));
    }
    const { window24h, dailySeries, cumulative } = story.find(
      ({ id }) => id === "scale",
    );
    const windowLine = promosaicoBlock
      .split("\n")
      .find((line) => line.includes(number(window24h.writes)));
    assert.match(section, /<strong lang="en">DAILY<\/strong>/);
    assert.match(windowLine, /\bDAILY\b/);
    assert.match(windowLine, locale === "pt" ? /24 horas/ : /24 hours/);
    const end = new Intl.DateTimeFormat(locale === "pt" ? "pt-BR" : "en", {
      timeZone: "America/Sao_Paulo",
      dateStyle: "long",
      timeStyle: "short",
    }).format(new Date(window24h.end));
    assert.ok(windowLine.includes(end));
    assert.match(windowLine, /Brasília/);
    const floor = locale === "pt" ? "pelo menos" : "at least";
    assert.equal(
      windowLine.includes(`${floor} ${number(window24h.writes)}`),
      window24h.writesQualifier === "at_least",
    );
    assert.ok(
      windowLine.includes(
        `${locale === "pt" ? "pelo menos" : "at least"} ${number(window24h.prices)}`,
      ),
    );
    const totalLine = promosaicoBlock
      .split("\n")
      .find((line) => line.includes("**TOTAL**"));
    assert.ok(totalLine, "Missing cumulative summary in Markdown");
    assert.ok(
      promosaicoBlock.indexOf(windowLine) < promosaicoBlock.indexOf(totalLine),
    );
    const date = new Intl.DateTimeFormat(locale === "pt" ? "pt-BR" : "en", {
      timeZone: "UTC",
      dateStyle: "long",
    });
    const formatDate = (iso) => date.format(new Date(iso));
    assert.ok(totalLine.includes(formatDate(cumulative.asOf)));
    assert.notEqual(cumulative.writes.since, cumulative.prices.since);
    const totalHeader = section.indexOf('id="promosaico-total-period"');
    assert.ok(totalHeader > section.indexOf('id="promosaico-daily-period"'));
    const totalHtml = section.slice(
      totalHeader,
      section.indexOf("</header>", totalHeader),
    );
    assert.match(totalHtml, /\bTOTAL\b/);
    const units =
      locale === "pt"
        ? {
            writes: "escritas no banco desde",
            prices: "observações de preço desde",
          }
        : {
            writes: "database row writes since",
            prices: "price observations since",
          };
    for (const [key, unit] of Object.entries(units)) {
      const metric = cumulative[key];
      const label = `${number(metric.count)} ${unit} ${formatDate(metric.since)}`;
      const boundedLabel = `${locale === "pt" ? "pelo menos" : "at least"} ${label}`;
      assert.ok(totalLine.includes(label), label);
      assert.ok(plainText(totalHtml).includes(number(metric.count)));
      assert.ok(totalHtml.includes(metric.since));
      assert.equal(
        totalLine.includes(boundedLabel),
        metric.qualifier === "at_least",
        boundedLabel,
      );
      assert.ok(!windowLine.includes(number(metric.count)));
      assert.ok(!recompBlock.includes(number(metric.count)));
    }
    for (const row of dailySeries) {
      const day = row.reference ?? row;
      const label = row.reference ? `${row.date} (ref. ${day.date})` : row.date;
      const cells = ["writes", "prices"].map((metric) => {
        if (day[metric] === null)
          return locale === "pt" ? "Sem dados" : "No data";
        const qualifier = day[metric + "Qualifier"] === "at_least" ? "≥ " : "";
        return qualifier + number(day[metric]);
      });
      assert.ok(
        promosaicoBlock.includes(`| ${label} | ${cells.join(" | ")} |`),
      );
    }
    assert.ok(recompBlock.includes(personal));
    assert.doesNotMatch(
      promosaicoBlock,
      /Cloudflare|2[.,]460 (?:visitas|visits)|44[.,]330 (?:requisições|requests)/,
    );
    assert.match(recompBlock, /Cloudflare/);
    const projectSchema = doc.schema.hasPart.find(
      (project) => project.name === "Promosaico",
    );
    assert.equal(projectSchema.genre, personal);
    assert.equal(projectSchema.hasPart["@type"], "SoftwareApplication");
    assert.equal(projectSchema.hasPart.name, promosaico.name);
    assert.deepEqual(projectSchema.hasPart.installUrl, storeLinks);
    assert.deepEqual(projectSchema.hasPart.operatingSystem, ["iOS", "Android"]);
    for (const project of doc.schema.hasPart.filter(
      (item) => item !== projectSchema,
    )) {
      for (const href of storeLinks)
        assert.ok(!JSON.stringify(project).includes(href));
    }
  }
});

test("the Lyzer suite opens both published apps without JavaScript and preserves their individual identities", async () => {
  const screenshots = [
    "lyzer-collect-01.png",
    "lyzer-collect-02.png",
    "lyzer-deliver-01.png",
    "lyzer-deliver-02.png",
  ];
  const stores = [
    "https://play.google.com/store/apps/details?id=tech.lyzer.collect",
    "https://apps.apple.com/pt/app/lyzer-collect/id6738952338",
    "https://play.google.com/store/apps/details?id=tech.lyzer.deliver",
    "https://apps.apple.com/br/app/lyzer-deliver/id6748221787",
  ];
  for (const locale of ["en", "pt"]) {
    const suite = catalog.documents.find(
      (doc) => doc.id === "lyzer-collect-deliver" && doc.locale === locale,
    );
    assert.ok(suite, locale);
    const response = await fetch(local(suite.url));
    assert.equal(response.status, 200);
    const html = await response.text();
    const body = html.slice(html.indexOf('<div id="root">'));
    assert.match(body, /<h1[^>]*>Lyzer Collect \+ Deliver<\/h1>/);
    assert.match(suite.markdown, /^# Lyzer Collect \+ Deliver\n/);
    for (const screenshot of screenshots) {
      assert.ok(body.includes(`/assets/apps/${screenshot}`), screenshot);
      assert.ok(suite.markdown.includes(`/assets/apps/${screenshot}`));
    }
    for (const store of stores) {
      assert.ok(body.includes(`href="${store}"`), store);
      assert.ok(suite.markdown.includes(store));
    }
    assert.equal(suite.schema["@type"], "CreativeWork");
    assert.equal(suite.schema.hasPart.length, 2);
    assert.deepEqual(
      suite.schema.hasPart.map((part) => part.name),
      ["Lyzer Collect", "Lyzer Deliver"],
    );
    for (const part of suite.schema.hasPart) {
      const individual = catalog.documents.find(
        (doc) => doc.locale === locale && doc.schema["@id"] === part["@id"],
      );
      assert.ok(individual, part.name);
      assert.equal(part["@type"], "SoftwareApplication");
      assert.equal(individual.schema["@type"], "SoftwareApplication");
      assert.deepEqual(part.installUrl, individual.schema.installUrl);
    }
    const apps = catalog.documents.find(
      (doc) => doc.id === "apps" && doc.locale === locale,
    );
    assert.equal(apps.schema.numberOfItems, 4);
    const home = catalog.documents.find(
      (doc) => doc.id === "profile" && doc.locale === locale,
    );
    const homeHtml = await (await fetch(local(home.url))).text();
    const suitePath = new URL(suite.url).pathname.replace(/\/$/, "");
    assert.ok(homeHtml.includes(`href="${suitePath}"`));
  }
});

test("Conkord project logos and the bounded Radix internship agree in HTML, Markdown and structured data", async () => {
  for (const locale of ["en", "pt"]) {
    const localePrefix = `${prefix}${locale === "pt" ? "/pt" : ""}`;
    const experiences = catalog.documents.find(
      (doc) => doc.id === "experiences" && doc.locale === locale,
    );
    assert.equal(experiences.schema.numberOfItems, 13);
    const html = await (await fetch(local(experiences.url))).text();
    const conkordHTML = experienceArticle(html, "conkord");
    const radixHTML = experienceArticle(html, "radix");
    const entries = experiences.schema.itemListElement.map(({ item }) => item);
    const conkord = entries.find(
      (item) => new URL(item.url).hash === "#conkord",
    );
    const radix = entries.find((item) => new URL(item.url).hash === "#radix");
    assert.ok(conkord);
    assert.ok(radix);
    const markdownRecords = experiences.markdown.split(/^## /m);
    const conkordMarkdown = markdownRecords.find((record) =>
      /^[^\n]*Conkord:/i.test(record),
    );
    const radixMarkdown = markdownRecords.find((record) =>
      /^Radix:/i.test(record),
    );
    assert.ok(conkordMarkdown);
    assert.ok(radixMarkdown);
    assert.ok(plainText(conkordHTML).includes(conkord.description));
    assert.ok(conkordMarkdown.includes(conkord.description));
    assert.match(conkord.description, /mobile/i);
    assert.match(
      conkord.description,
      locale === "pt" ? /lider|coordena/i : /lead|led|coordina/i,
    );
    assert.equal(conkord["@type"], "CreativeWork");
    assert.equal(conkord.hasPart.length, 11);
    assert.equal(new Set(conkord.hasPart.map((part) => part.name)).size, 11);
    const expectedPaths = conkordProjectPaths
      .map((path) => localePrefix + path)
      .sort();
    assert.deepEqual(
      conkord.hasPart.map((part) => routePath(part.url)).sort(),
      expectedPaths,
    );
    assert.deepEqual(
      [...conkordHTML.matchAll(/href="([^"]+)"/g)]
        .map(([, href]) => routePath(decode(href)))
        .sort(),
      expectedPaths,
    );
    const markdownPaths = [
      ...conkordMarkdown.matchAll(/\]\((https?:\/\/[^)]+)\)/g),
    ].map(([, href]) => routePath(href));
    assert.deepEqual(markdownPaths.sort(), expectedPaths);
    const logoLinks = [...conkordHTML.matchAll(/<a\b[^>]*>(.*?)<\/a>/gs)];
    assert.equal(logoLinks.length, 11);
    assert.ok(logoLinks.every(([, contents]) => /<img\b/.test(contents)));
    assert.doesNotMatch(
      conkordMarkdown,
      /^### (?:Contribuição|Contribution)\n/m,
    );
    for (const part of conkord.hasPart) {
      assert.equal(part["@type"], "CreativeWork");
      assert.equal(part.about["@type"], "Organization");
      const project = conkordProjects.find(
        ([path]) => localePrefix + path === routePath(part.url),
      );
      assert.equal(part.about.name, project[1]);
      assert.notEqual(part.about.name, "Águas de Portugal");
      assert.ok(conkordMarkdown.includes(part.name), part.name);
      const response = await fetch(local(part.url));
      assert.equal(response.status, 200, part.url);
      const hash = new URL(part.url).hash;
      if (hash)
        assert.ok((await response.text()).includes(`id="${hash.slice(1)}"`));
    }
    assert.ok(plainText(radixHTML).includes(radix.description));
    assert.ok(radixMarkdown.includes(radix.description));
    for (const text of [
      plainText(radixHTML),
      radixMarkdown,
      `${radix.name} ${radix.description}`,
    ]) {
      assert.match(text, locale === "pt" ? /estágio/i : /internship/i);
      assert.match(text, locale === "pt" ? /agosto de 2015/i : /August 2015/i);
      assert.match(text, locale === "pt" ? /agosto de 2016/i : /August 2016/i);
      assert.doesNotMatch(
        text,
        /pendente|a confirmar|pending|to be confirmed/i,
      );
    }
    assert.doesNotMatch(radixHTML, /<ul\b|experience-stack|<h3\b/);
    assert.doesNotMatch(radixMarkdown, /^### |\*\*Stack:/m);
    assert.ok(!radix.text || radix.text === radix.description);
    const home = catalog.documents.find(
      (doc) => doc.id === "profile" && doc.locale === locale,
    );
    const homeHTML = await (await fetch(local(home.url))).text();
    for (const id of ["conkord", "radix", "aguas-de-portugal"])
      assert.ok(
        homeHTML.includes(`href="${localePrefix}/experiencias#${id}"`),
        id,
      );
    assert.ok(
      entries.some((item) => new URL(item.url).hash === "#aguas-de-portugal"),
    );
  }
});

test("MAG recognition publishes the verified LinkedIn source in both languages while retaining its unknown date", async () => {
  const evidence = await (
    await fetch(
      `${origin}${prefix}/assets/evidence/mag-venda-digital-reconhecimento-facial.json`,
    )
  ).json();
  assert.equal(evidence.postUrl, magRecognitionPostURL);
  assert.equal(evidence.author, "Luís Henrique Fontes de Oliveira");
  assert.equal(evidence.postDate, null);
  for (const locale of ["en", "pt"]) {
    const doc = catalog.documents.find(
      (item) => item.id === "mag-venda-digital" && item.locale === locale,
    );
    const html = await (await fetch(local(doc.url))).text();
    assert.ok(html.includes(`href="${magRecognitionPostURL}"`));
    assert.ok(doc.markdown.includes(magRecognitionPostURL));
    assert.ok(doc.markdown.includes(evidence.author));
    assert.match(
      doc.markdown,
      locale === "pt"
        ? /Data do post: não informado/
        : /Post date: not provided/,
    );
  }
});

test("legacy English routes redirect locally and retain campaign parameters", async () => {
  for (const path of [
    "/en/",
    "/en/apps/lyzer-collect/",
    "/en/ios/artigos/identidade-visual/",
    "/en/index.md",
  ]) {
    const response = await fetch(`${origin}${prefix}${path}?preview=agents`, {
      redirect: "manual",
    });
    assert.equal(response.status, 308);
    assert.equal(
      response.headers.get("location"),
      `${prefix}${path.slice(3)}?preview=agents`,
    );
    assert.equal(
      (await fetch(`${origin}${response.headers.get("location")}`)).status,
      200,
    );
  }
  for (const path of [
    "/en//example.com",
    "/en/%5C%5Cexample.com",
    "/en/a/%2e%2e/%2fexample.com",
  ]) {
    const response = await fetch(`${origin}${prefix}${path}`, {
      redirect: "manual",
    });
    const target = response.headers.get("location");
    assert.equal(response.status, 308);
    assert.ok(target.startsWith("/") && !target.startsWith("//"), target);
    assert.equal(new URL(target, origin).origin, origin);
  }
});

test("agent guide, sitemap and public data expose bounded facts and working discovery links", async () => {
  const guide = await fetch(`${origin}${prefix}/llms.txt`);
  assert.match(guide.headers.get("content-type"), /text\/plain/);
  const text = await guide.text();
  assert.match(text, /^# Leone Daher\n/);
  assert.match(text, /Latitudde\/Conkord/);
  assert.match(text, /July 2026/);
  for (const [, url] of text.matchAll(/\]\((https?:\/\/[^)]+)\)/g))
    assert.equal((await fetch(local(url))).status, 200, url);
  const map = await (await fetch(`${origin}${prefix}/sitemap.xml`)).text();
  for (const [, url] of map.matchAll(/<loc>(.*?)<\/loc>/g))
    assert.equal((await fetch(local(decode(url)))).status, 200, url);
  const json = await (await fetch(`${origin}${prefix}/portfolio.json`)).json();
  assert.equal(json.documents.length, 20);
  const lyzerDownloads = json.profile.metrics.find(
    (metric) => metric.id === "lyzer-suite-store-summary",
  );
  assert.equal(lyzerDownloads.value, 1100);
  assert.equal(lyzerDownloads.sources.length, 2);
  assert.ok(
    lyzerDownloads.sources.every((url) =>
      url.startsWith("https://play.google.com/"),
    ),
  );
  const experiences = json.documents.find(
    (doc) => doc.id === "experiences" && doc.locale === "pt",
  );
  assert.equal(experiences.schema.numberOfItems, 13);
  assert.match(experiences.markdown, /AWS EC2/);
  assert.match(experiences.markdown, /aprovação obrigatória/);
  assert.equal(
    json.profile.metrics.find((metric) => metric.id === "app-deliveries").value,
    14,
  );
  assert.ok(
    json.profile.metrics
      .find((metric) => metric.id === "app-deliveries")
      .excludes.includes("MAG Venda Digital"),
  );
  assert.match(JSON.stringify(json.profile.metrics), /2026-07/);
  const enHome = await (await fetch(`${origin}${prefix}/`)).text();
  assert.ok(enHome.includes(`href="${prefix}/apps/van-cranenbroek"`));
  const ptHome = await (await fetch(`${origin}${prefix}/pt/`)).text();
  assert.ok(ptHome.includes(`href="${prefix}/pt/apps/van-cranenbroek"`));
  assert.match(ptHome, /<html lang="pt-BR"/);
  const alias = await fetch(
    `${origin}${prefix}/en/ios/artigos/identidade-visual/`,
  );
  assert.equal(alias.status, 200);
  assert.match(await alias.text(), /<html lang="en"/);
});

test("official MCP client discovers read-only tools and reads/searches source-backed public documents", async () => {
  const client = new Client({ name: "portfolio-validation", version: "1.0.0" });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL(`${origin}${prefix}/mcp`)),
    );
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((tool) => tool.name).sort(), [
      "get_portfolio_overview",
      "read_portfolio_document",
      "search_portfolio",
    ]);
    assert.ok(
      tools.every(
        (tool) =>
          tool.annotations.readOnlyHint && !tool.annotations.destructiveHint,
      ),
    );
    const overview = await client.callTool({
      name: "get_portfolio_overview",
      arguments: { locale: "en" },
    });
    assert.equal(overview.structuredContent.profile.name, "Leone Daher");
    assert.equal(overview.structuredContent.documents.length, 10);
    const defaults = await client.callTool({
      name: "get_portfolio_overview",
      arguments: {},
    });
    assert.equal(defaults.structuredContent.documents.length, 10);
    assert.ok(
      defaults.structuredContent.documents.every(
        (document) => document.locale === "en",
      ),
    );
    const defaultSearch = await client.callTool({
      name: "search_portfolio",
      arguments: { query: "offline Flutter" },
    });
    assert.ok(
      defaultSearch.structuredContent.matches.some(
        (document) => document.id === "lyzer-collect",
      ),
    );
    assert.ok(
      defaultSearch.structuredContent.matches.every(
        (document) => document.locale === "en",
      ),
    );
    const defaultDocument = await client.callTool({
      name: "read_portfolio_document",
      arguments: { id: "profile" },
    });
    assert.equal(defaultDocument.structuredContent.locale, "en");
    const found = await client.callTool({
      name: "search_portfolio",
      arguments: { query: "offline Flutter", locale: "en" },
    });
    assert.ok(
      found.structuredContent.matches.some((doc) => doc.id === "lyzer-collect"),
    );
    const unknown = await client.callTool({
      name: "search_portfolio",
      arguments: { query: "quantum-zebrafish-unknown", locale: "pt" },
    });
    assert.equal(unknown.structuredContent.matches.length, 0);
    const full = await client.callTool({
      name: "read_portfolio_document",
      arguments: { id: "mag-venda-digital", locale: "pt" },
    });
    assert.match(full.structuredContent.markdown, /SERPRO/);
    const { resources } = await client.listResources();
    assert.equal(resources.length, 20);
    const certificate = resources.find(
      (resource) => resource.name === "en-certificates",
    );
    const read = await client.readResource({ uri: certificate.uri });
    assert.equal(
      read.contents[0].text,
      catalog.documents.find(
        (doc) => doc.id === "certificates" && doc.locale === "en",
      ).markdown,
    );
    const unavailable = await client.callTool({
      name: "read_portfolio_document",
      arguments: { id: "private-resume", locale: "en" },
    });
    assert.equal(unavailable.isError, true);
    assert.equal(unavailable.structuredContent, undefined);
  } finally {
    await client.close();
  }
});

test("LinkedIn sees the Recomp logo in the initial HTML, independently of the profile", async () => {
  for (const locale of ["", "/pt"]) {
    const route = `${prefix}${locale}/in/recomp-center/`;
    const response = await fetch(origin + route);
    assert.equal(response.status, 200);
    const html = await response.text();
    const image = new URL(
      `${prefix}/assets/brand/recomp-center.png`,
      config.siteOrigin,
    );
    assert.ok(
      html.includes(
        `property="og:url" content="${new URL(route, config.siteOrigin)}"`,
      ),
    );
    assert.ok(html.includes('property="og:title" content="Recomp Center"'));
    assert.ok(html.includes(`property="og:image" content="${image}"`));
    assert.ok(html.includes(`name="twitter:image" content="${image}"`));
    assert.ok(html.includes(`href="${prefix}${locale}/?ref=in#recomp-center"`));
    assert.doesNotMatch(html, /http-equiv="refresh"|Icon-squircle/);
    const png = await fetch(local(image));
    assert.equal(png.headers.get("content-type"), "image/png");
    const data = Buffer.from(await png.arrayBuffer());
    assert.equal(data.readUInt32BE(16), 1200);
    assert.equal(data.readUInt32BE(20), 630);
  }
});

test("public migration preserves social previews, install icons and social redirects without JavaScript", async () => {
  for (const doc of catalog.documents) {
    const html = await (await fetch(local(doc.url))).text();
    assert.ok(html.includes(`<meta name="twitter:title" content=`));
    assert.ok(html.includes(`<meta name="twitter:card" content="summary"`));
    assert.ok(
      html.includes(
        `property="og:type" content="${doc.id === "visual-identity" ? "article" : "website"}"`,
      ),
    );
    assert.ok(
      html.includes(
        `property="og:locale:alternate" content="${doc.locale === "pt" ? "en_US" : "pt_BR"}"`,
      ),
    );
    const image = html.match(/property="og:image" content="([^"]+)"/)?.[1];
    assert.ok(image, doc.path);
    assert.equal((await fetch(local(decode(image)))).status, 200);
  }
  for (const locale of ["", "/pt"]) {
    for (const channel of ["in", "ig", "fb"]) {
      const html = await (
        await fetch(`${origin}${prefix}${locale}/${channel}/`)
      ).text();
      const target = `${prefix}${locale}/?ref=${channel}`;
      assert.match(html, /name="robots" content="noindex"/);
      assert.ok(html.includes(`content="0;url=${target}"`));
      assert.ok(html.includes(`href="${target}"`));
      assert.equal((await fetch(origin + target)).status, 200);
    }
  }
  const manifest = await (
    await fetch(`${origin}${prefix}/manifest-squircle.json`)
  ).json();
  for (const icon of manifest.icons) {
    assert.equal((await fetch(`${origin}${prefix}/${icon.src}`)).status, 200);
  }
  assert.equal(
    (await fetch(`${origin}${prefix}/apple-touch-icon-squircle.png`)).status,
    200,
  );
  const worker = await (
    await fetch(`${origin}${prefix}/flutter_service_worker.js`)
  ).text();
  assert.match(worker, /registration\.unregister/);
  assert.match(worker, /client\.navigate\(client\.url\)/);
});

test("legacy MCP handshake works and unsafe origins, malformed requests and oversized bodies are rejected", async () => {
  const endpoint = `${origin}${prefix}/mcp`;
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  const initialize = {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-11-25",
      capabilities: {},
      clientInfo: { name: "legacy-check", version: "1.0.0" },
    },
  };
  const initialized = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(initialize),
  });
  assert.equal(initialized.status, 200);
  assert.match(await initialized.text(), /leone-portfolio/);
  assert.equal(
    (
      await fetch(endpoint, {
        method: "POST",
        headers: { ...headers, Origin: "https://untrusted.example" },
        body: JSON.stringify(initialize),
      })
    ).status,
    403,
  );
  assert.equal(
    await new Promise((resolve, reject) => {
      const probe = request(
        endpoint,
        {
          method: "POST",
          headers: { ...headers, Host: "untrusted.example" },
        },
        (response) => {
          response.resume();
          response.once("end", () => resolve(response.statusCode));
        },
      );
      probe.once("error", reject);
      probe.end(JSON.stringify(initialize));
    }),
    403,
  );
  assert.equal(
    (await fetch(endpoint, { method: "POST", headers, body: "{invalid" }))
      .status,
    400,
  );
  assert.equal(
    (
      await fetch(endpoint, {
        method: "POST",
        headers,
        body: "x".repeat(65537),
      })
    ).status,
    413,
  );
  assert.equal(
    (
      await fetch(endpoint, {
        method: "POST",
        headers: { ...headers, "Content-Type": "text/plain" },
        body: JSON.stringify(initialize),
      })
    ).status,
    415,
  );
});
