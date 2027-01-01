// Build the static site into dist/.
//
//   bun scripts/build.ts
//
// Every row is written into the HTML, so the list works and can be read without JavaScript.
// src/app.js then adds search, filters, sorting and the compare view.

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { allowed, readRules, type Rules } from "./gate";
import { similar } from "./similar.mjs";
import { type Lang, WORDS } from "./words";

export type Site = {
  id: string;
  title: string;
  url: string;
  // The site's own share picture (og:image), loaded from its site and never copied.
  preview?: string;
  // Listed on games.flisk.si as /play/<id>.
  games?: boolean;
  kind: string;
  website: boolean;
  made_with: string[];
  author: string;
  post: string;
  posted: string;
  views: number | null;
  likes: number | null;
  what: string;
  source: string;
  // Works on a phone or tablet, from scripts/check-mobile.ts. Left out when the check could not tell.
  mobile?: boolean;
  mobile_by_hand?: boolean;
};

type Kind = { id: string; name: string; path?: string; title?: string; about?: string };

type Catalog = {
  models: { id: string; name: string; maker: string; released: string; page: string }[];
  // A kind with a `path` has its own page at /<path>/, with `title` and `about` at the top (docs/adr/0001).
  kinds: Kind[];
  sources: { id: string; name: string; url: string; licence: string; counts_read: string; listed: string }[];
};

// A translated kind or site. What is missing stays in English.
type Translation = { kinds: Record<string, Partial<Kind>>; sites: Record<string, { title: string; what: string }> };

const root = new URL("..", import.meta.url).pathname;
export const SITE_URL = "https://websites.flisk.si";
export const GAMES_URL = "https://games.flisk.si";

// Our own picture of the site, where its own share picture is missing or does not load (docs/adr/0003).
export const shot = (id: string) => (existsSync(`${root}src/shots/${id}.jpg`) ? `${SITE_URL}/shots/${id}.jpg` : undefined);

// Where neither is there, or the picture stops loading, Flisk Ranker's daily screenshot stands in (its ADR 0014).
export const standIn = (id: string) => `https://ranker.flisk.si/preview/site-${id}.jpg`;

export function load(): { sites: Site[]; catalog: Catalog } {
  return {
    sites: (JSON.parse(readFileSync(root + "data/sites.json", "utf8")) as Site[]).map((s) => ({ ...s, preview: shot(s.id) ?? s.preview })),
    catalog: JSON.parse(readFileSync(root + "data/catalog.json", "utf8")),
  };
}

const translations: Partial<Record<Lang, Translation>> = {
  zh: JSON.parse(readFileSync(root + "data/zh.json", "utf8")),
  de: JSON.parse(readFileSync(root + "data/de.json", "utf8")),
  ko: JSON.parse(readFileSync(root + "data/ko.json", "utf8")),
};

// The list in another language. Ids, links and numbers stay the same.
export function translate(sites: Site[], c: Catalog, lang: Lang): { sites: (Site & { english?: boolean })[]; catalog: Catalog } {
  if (lang === "en") return { sites, catalog: c };
  const t = translations[lang]!;
  return {
    sites: sites.map((s) => (t.sites[s.id] ? { ...s, ...t.sites[s.id] } : { ...s, english: true })),
    catalog: { ...c, kinds: c.kinds.map((k) => ({ ...k, ...t.kinds[k.id] })) },
  };
}

// 'owner/name' for a site served by GitHub Pages, else "". Any other address does not say where its code is.
export function repoOf(url: string): string {
  const { hostname, pathname } = new URL(url);
  const owner = /^([a-z0-9-]+)\.github\.io$/i.exec(hostname)?.[1];
  if (!owner) return "";
  const name = pathname.split("/")[1] || "";
  return `${owner}/${/^[\w.-]+$/.test(name) && !/\.html?$/i.test(name) ? name : hostname}`;
}

// Up to three ids like each site: alike by the words of the English title and text, then the same kind, the most liked first.
export function alikeOf(sites: Site[]): Map<string, string[]> {
  const entries = sites.map((s) => ({ id: s.id, name: s.title, text: s.what, group: s.kind, stars: s.likes ?? 0 }));
  const find = similar(entries);
  return new Map(entries.map((e) => [e.id, find(e).map((o: { id: string }) => o.id)]));
}

const openAt = (s: Site) => (s.games ? `${GAMES_URL}/play/${s.id}` : s.url);

// Shown by CSS while the pointer or the keyboard rests on the row.
function beside(others: Site[], lang: Lang): string {
  if (!others.length) return "";
  const links = others.map((o) => `<a href="${esc(openAt(o))}" target="_blank" rel="${o.games ? "noopener" : "noopener noreferrer"}" data-flisk-event="open_site"><span><b>${esc(o.title)}</b>${o.likes == null ? "" : `<small>♥ ${NUMBERS[lang].compact.format(o.likes)}</small>`}</span><span>${esc(o.what)}</span></a>`);
  return `\n<div class="sim"><p class="lbl">${WORDS[lang].similar}</p>${links.join("")}</div>`;
}

export function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const numbers = (locale: string) => ({
  compact: new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }),
  full: new Intl.NumberFormat(locale),
});
const NUMBERS: Record<Lang, ReturnType<typeof numbers>> = { en: numbers(WORDS.en.numbers), zh: numbers(WORDS.zh.numbers), de: numbers(WORDS.de.numbers), ko: numbers(WORDS.ko.numbers) };
export const host = (url: string) => new URL(url).host.replace(/^www\./, "");

const REPO = "https://github.com/flisk-sh/awesome-ai-built-websites";
const ISSUE = `${REPO}/issues/new`;

// The other lists, in the order of the menu of the listing template. What each is for is in words.ts, in the same order.
const LISTS = [
  { name: "Games", site: GAMES_URL },
  { name: "Skills", site: "https://skills.flisk.si" },
  { name: "Apps", site: "https://apps.flisk.si" },
  { name: "Agents", site: "https://agents.flisk.si" },
  { name: "MCP servers", site: "https://mcps.flisk.si" },
  { name: "Developer tools", site: "https://roadmap.flisk.si" },
];

// Most viewed first, the order the page opens with, so the places are right without JavaScript too.
const ranked = <T extends Site>(sites: T[]): T[] => [...sites].sort((a, b) => (b.views ?? 0) - (a.views ?? 0));

function row(s: Site & { english?: boolean }, c: Catalog, lang: Lang, place: number, others: Site[]): string {
  const w = WORDS[lang];
  const { compact, full } = NUMBERS[lang];
  const short = (n: number | null) => (n == null ? "" : compact.format(n));
  // A site that has no translation yet is marked as English, for screen readers and fonts.
  const en = s.english ? ' lang="en"' : "";
  // A game listed on games.flisk.si is opened there, never on its own site: the title, the picture and a
  // click anywhere on the row all go to its games.flisk.si page. games.flisk.si keeps the referrer.
  const open = openAt(s);
  const repo = repoOf(s.url);
  const rel = s.games ? "noopener" : "noopener noreferrer";
  const prev = `<a class="prev" href="${esc(open)}" target="_blank" rel="${rel}" data-flisk-event="open_site" tabindex="-1" aria-hidden="true">${
    `<span class="blank">${w.noPicture}</span><img src="${esc(s.preview?.replace(`${SITE_URL}/shots/`, "/shots/") ?? standIn(s.id))}" data-stand-in="${esc(standIn(s.id))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="128" height="72">`
  }</a>`;
  const kind = c.kinds.find((k) => k.id === s.kind)?.name ?? s.kind;
  const models = s.made_with.map((m) => c.models.find((x) => x.id === m)?.name ?? m).join(", ");
  return `
<li class="row" id="${esc(s.id)}" data-kind="${esc(s.kind)}" data-site="${s.website ? 1 : 0}" data-mobile="${s.mobile === false ? 0 : 1}" data-made="${esc(s.made_with.join(" "))}" data-views="${s.views ?? 0}" data-likes="${s.likes ?? 0}" data-date="${esc(s.posted)}">
<span class="n">${place}</span>${prev}
<div class="m"><h3><a class="t" href="${esc(open)}" target="_blank" rel="${rel}" data-flisk-event="open_site"${en}>${esc(s.title)}</a></h3><p class="where"><span class="host">${esc(host(s.url))}</span> &middot; <time datetime="${esc(s.posted)}">${w.day(s.posted)}</time></p>
<p class="what"${en}>${esc(s.what)}</p>
<div class="tags">${[
    s.games ? `<a class="btn p play" href="${GAMES_URL}/play/${esc(s.id)}" target="_blank" rel="noopener" data-flisk-event="play_on_games">▶ ${w.play}</a>` : "",
    `<span class="keep pill c-kind">${esc(kind)}</span>`,
    s.website ? `<span class="keep pill ok tag">${w.website}</span>` : "",
    s.mobile === false ? `<span class="keep pill tag" title="${w.desktopOnlyWhy}">${w.desktopOnly}</span>` : "",
    `<span class="keep pill c-made">${esc(models)}</span>`,
    `<a class="pill c-by" href="${esc(s.post)}" target="_blank" rel="noopener noreferrer" title="${w.postOnX}">${esc(s.author)}</a>`,
    repo ? `<button type="button" class="pill readme" data-repo="${esc(repo)}" data-name="${esc(s.title)}" hidden>README</button>` : "",
    s.likes == null ? "" : `<span class="keep pill" title="${w.nLikes(full.format(s.likes))}"><span aria-hidden="true">♥</span><span class="hidden">${w.likes}</span> ${short(s.likes)}</span>`,
  ].filter(Boolean).join(" ")}</div></div>
<div class="end">${s.views == null ? "" : `<span class="g" title="${w.nViews(full.format(s.views))}">${short(s.views)}<small>${w.views}</small></span>`}<label class="pick"><input type="checkbox" value="${esc(s.id)}"><span>${w.compare}</span></label></div>${beside(others, lang)}
</li>`;
}

function chip(group: string, value: string, label: string, count: number, pressed = false): string {
  return `<button type="button" class="pill" data-group="${group}" data-value="${esc(value)}" aria-pressed="${pressed}">${esc(label)} <span class="n">${count}</span></button>`;
}

// Links to the page of each kind. app.js adds the other filters to them, so a choice goes along.
function kindLinks(all: Site[], c: Catalog, lang: Lang, here?: Kind): string {
  const { base, allKinds } = WORDS[lang];
  const link = (href: string, id: string, label: string, n: number, on: boolean) =>
    `<a class="pill" href="${href}" data-kind-link="${id}"${on ? ' aria-current="page"' : ""}>${esc(label)} <span class="n">${n}</span></a>`;
  return (
    link(base, "", allKinds, all.length, !here) +
    c.kinds
      .filter((k) => k.path)
      .map((k) => link(`${base}${k.path}/`, k.id, k.name, all.filter((s) => s.kind === k.id).length, k === here))
      .join("")
  );
}

const LANG_NAMES: Record<Lang, string> = { en: "English", zh: "中文", de: "Deutsch", ko: "한국어" };

// Every language of one page, for search engines. English is the default.
function alternates(path: string): { hreflang: string; href: string }[] {
  const en = SITE_URL + WORDS.en.base + path;
  return [
    ...(Object.keys(WORDS) as Lang[]).map((l) => ({ hreflang: l, href: SITE_URL + WORDS[l].base + path })),
    { hreflang: "x-default", href: en },
  ];
}

// What Flisk Ranker's daily scan found (docs/adr/0008). src/finds.js fills it; with no answer it stays hidden.
const trends = (w: (typeof WORDS)[Lang]) => `<section class="finds" id="finds" hidden data-says="${esc(w.trendSays)}" data-talk="${esc(w.trendTalk)}">
<div data-list="items" hidden><h2 class="lbl">${w.trendMade}</h2><ul></ul></div>
<div data-list="more" hidden><h2 class="lbl">${w.trendCool}</h2><ul></ul></div>
<p class="note">${w.trendNote}</p>
</section>`;

// The whole list, or the page of one kind, in one language.
export function page(allSites: Site[], c0: Catalog, kind?: Kind, lang: Lang = "en"): string {
  const w = WORDS[lang];
  const { sites: all, catalog: c } = translate(allSites, c0, lang);
  const here = kind && c.kinds.find((k) => k.id === kind.id);
  const path = here ? `${here.path}/` : "";
  const others = (Object.keys(WORDS) as Lang[]).filter((l) => l !== lang);
  const alike = alikeOf(allSites);
  const inThisLanguage = new Map(all.map((s) => [s.id, s]));
  const sites = here ? all.filter((s) => s.kind === here.id) : all;
  const src = c.sources[0];
  const [astra, opus] = c.models;
  const found = c.sources[1];
  // Kinds with too few sites for a page of their own stay filters of the whole list.
  const kindChips = here ? "" : c.kinds
    .filter((k) => !k.path)
    .map((k) => ({ k, n: sites.filter((s) => s.kind === k.id).length }))
    .filter((x) => x.n > 0)
    .map((x) => chip("kind", x.k.id, x.k.name, x.n))
    .join("");
  const modelChips = c.models
    .map((m) => chip("made", m.id, `${m.maker} ${m.name}`, sites.filter((s) => s.made_with.includes(m.id)).length))
    .join("");
  const nSites = sites.filter((s) => s.website).length;
  const nMobile = sites.filter((s) => s.mobile !== false).length;
  const address = SITE_URL + w.base + path;
  const title = here ? `${here.title} | Flisk Websites` : w.docTitle;
  const desc = here ? w.kindDesc(here.about!, sites.length) : w.desc(sites.length, `${astra.maker} ${astra.name}`, `${opus.maker} ${opus.name}`);
  const modelLink = (m: Catalog["models"][number]) => `<a href="${esc(m.page)}" rel="noopener">${esc(m.maker)} ${esc(m.name)}</a>`;
  const sourceLink = `<a href="${esc(src.url)}" rel="noopener">${esc(src.name)}</a>`;

  return `<!doctype html>
<html lang="${w.htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${address}">
${alternates(path).map((a) => `<link rel="alternate" hreflang="${a.hreflang}" href="${a.href}">`).join("\n")}
<meta property="og:type" content="website">
<meta property="og:site_name" content="Websites">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${address}">
<meta property="og:image" content="${SITE_URL}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#000">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<script src="/theme.js"></script>
<link rel="stylesheet" href="https://flisk.si/assets/fonts/flisk-sans.css?v=1">
<link rel="stylesheet" href="/look.css" data-flisk-bar-font>
<link rel="stylesheet" href="/site.css">
<script src="/app.js" defer></script>
<script src="/readme.js" defer></script>
<script src="/finds.js" defer></script>
<script src="/look.js" defer></script>
<script defer data-domain="websites.flisk.si" src="https://flisk.sh/a.js"></script>
</head>
<body>
<a class="skip" href="#main">${w.skip}</a>
<script src="https://flisk.si/assets/bar.js" data-product="Websites" data-icon="/favicon.svg" data-accent="#2563eb" data-text="${w.tagline}" defer></script>
<div class="w">
<nav aria-label="${w.siteNav}"><a class="l" href="${w.base}">Websites</a><div class="nav-links"><a href="${w.base}" aria-current="${here ? "true" : "page"}">Websites</a>${LISTS.map((l) => `<a href="${l.site}">${l.name}</a>`).join("")}<a href="https://ranker.flisk.si">Ranker</a></div>
<div class="side">${others.map((o) => `<a class="lang" data-lang-link="${o}" href="${WORDS[o].base}${path}" hreflang="${o}" lang="${WORDS[o].htmlLang}">${LANG_NAMES[o]}</a>`).join("")}<button type="button" class="theme" id="theme" aria-label="${w.themeLabel}" aria-pressed="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button><a class="cta" href="${ISSUE}" rel="noopener">${w.addYours}</a></div></nav>

<main id="main" tabindex="-1">
<header class="hero"><div class="t"><p class="lbl">Websites &middot; ${w.count(sites.length)}</p>
<h1>${esc(here?.title ?? w.h1)}</h1>
<p class="sub">${esc(w.intro(here?.about ?? ""))}</p>
<form class="srch" role="search"><label class="hidden" for="q">${w.search}</label><input id="q" type="search" autofocus placeholder="${w.searchHint}" autocomplete="off" spellcheck="false"></form></div>
<canvas id="globe" width="220" height="220" aria-hidden="true"></canvas></header>

${here ? "" : trends(w)}
<div class="filters">
<div class="group" role="group" aria-labelledby="g-made"><span class="lbl" id="g-made">${w.madeWith}</span>${modelChips}</div>
<div class="group" role="group" aria-labelledby="g-kind"><span class="lbl" id="g-kind">${w.kind}</span>${kindLinks(all, c, lang, here)}${nSites ? chip("site", "1", w.websites, nSites) : ""}${kindChips}</div>
<div class="group" role="group" aria-labelledby="g-dev"><span class="lbl" id="g-dev">${w.worksOn}</span>${chip("dev", "mobile", w.phone, nMobile)}${chip("dev", "desktop", w.desktop, sites.length)}</div>
</div>

<div class="cols"><section class="a" aria-label="${w.aList}">
<div class="bar"><p class="note" id="count" aria-live="polite">${w.count(sites.length)}</p>
<div class="pills" role="group" aria-label="${w.sortBy}"><button type="button" class="pill" data-sort="views" aria-pressed="true">${w.mostViewed}</button><button type="button" class="pill" data-sort="likes" aria-pressed="false">${w.mostLiked}</button><button type="button" class="pill" data-sort="date" aria-pressed="false">${w.newest}</button></div></div>
<ol class="rows" id="rows">${ranked(sites).map((s, i) => row(s, c, lang, i + 1, alike.get(s.id)!.map((id) => inThisLanguage.get(id)!))).join("")}
</ol>
<div class="empty" id="empty" hidden><p>${w.noMatch}</p><button type="button" class="btn" id="clear-filters">${w.clearFilters}</button></div>
</section>
<aside class="b" aria-label="${w.aboutList}">
<section class="box"><h2 class="lbl">${w.addYours}</h2><p>${w.addHow}</p>
<p class="acts"><a class="btn p" href="${ISSUE}" rel="noopener">${w.addSite}</a> <a class="btn" href="#about">${w.howMade}</a></p></section>
<section class="box blue"><h2 class="lbl">${w.moreLists}</h2><ul>${LISTS.map((l, i) => `<li><a href="${l.site}">${l.name}</a> ${w.lists[i]}</li>`).join("")}</ul></section>
<section class="box"><h2 class="lbl">${w.data}</h2><p class="acts"><a class="btn" href="/sites.json">sites.json</a> <a class="btn" href="${REPO}" rel="noopener">GitHub</a></p></section>
</aside></div>

<nav class="more" aria-labelledby="more-h"><div><h2 class="lbl" id="more-h">${here ? w.otherKinds : w.lookByKind}</h2>
<div class="group">${kindLinks(all, c, lang, here)}</div></div></nav>

<section class="about" id="about" aria-labelledby="about-h"><h2 class="lbl" id="about-h">${w.aboutList}</h2>
<p>${w.about1(modelLink(astra), w.day(astra.released), modelLink(opus), w.day(opus.released))}</p>
<p>${w.about2(esc(astra.name), sourceLink, esc(src.licence), w.day(src.counts_read), esc(opus.name), w.day(found.counts_read))}</p>
<p>${w.about3(ISSUE, "/sites.json")}</p></section>
<p class="legal">${w.footer(esc(src.licence))}</p>
</main>
</div>

<div class="tray" id="tray" hidden>
  <div class="tray-in">
    <span id="tray-n">${w.picked0}</span>
    <button type="button" class="btn p" id="open-compare">${w.compare}</button>
    <button type="button" class="btn" id="clear-picks">${w.clear}</button>
  </div>
</div>

<dialog id="compare" aria-labelledby="compare-h">
  <div class="dlg-head">
    <h2 id="compare-h">${w.compare}</h2>
    <button type="button" class="btn" id="close-compare">${w.close}</button>
  </div>
  <div class="dlg-body" id="compare-body"></div>
</dialog>

<script src="https://flisk.si/assets/footer.js" defer></script>
</body>
</html>
`;
}

export function build(out = root + "dist/", rules?: Rules): void {
  const { sites: all, catalog } = load();
  const sites = allowed(all, rules);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(root + "src/", out, { recursive: true });
  const kindPages = catalog.kinds.filter((k) => k.path);
  const paths = ["", ...kindPages.map((k) => `${k.path}/`)];
  for (const lang of Object.keys(WORDS) as Lang[]) {
    for (const k of [undefined, ...kindPages]) {
      const dir = out + WORDS[lang].base.slice(1) + (k ? `${k.path}/` : "");
      mkdirSync(dir, { recursive: true });
      writeFileSync(`${dir}index.html`, page(sites, catalog, k, lang));
    }
  }
  writeFileSync(out + "sites.json", JSON.stringify({ models: catalog.models, kinds: catalog.kinds, sources: catalog.sources, sites }, null, 1) + "\n");
  writeFileSync(out + "robots.txt", `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`);
  writeFileSync(
    out + "sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${paths
      .flatMap((p) => {
        const links = alternates(p).map((a) => `<xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}"/>`).join("");
        return (Object.keys(WORDS) as Lang[]).map((l) => `<url><loc>${SITE_URL}${WORDS[l].base}${p}</loc>${links}</url>`);
      })
      .join("")}</urlset>\n`,
  );
  writeFileSync(
    out + "llms.txt",
    `# Websites\n\n> ${sites.length} live sites made with AI models, each with its author's post, views and likes.\n\n- Data as JSON: ${SITE_URL}/sites.json\n- Description of the data, OpenAPI 3.1: ${SITE_URL}/openapi.json\n- In Chinese: ${SITE_URL}/zh/\n- Source list: ${catalog.sources[0].url} (${catalog.sources[0].licence})\n${kindPages.map((k) => `- ${k.name}: ${SITE_URL}/${k.path}/\n`).join("")}- Claude Opus 5.6 sites come from posts on X, linked next to each site.\n`,
  );
  const gaps = (Object.keys(translations) as Lang[]).map((l) => `${sites.filter((s) => !translations[l]!.sites[s.id]).length} not yet in data/${l}.json`);
  console.log(`built ${sites.length} sites into ${out}${gaps.some((g) => !g.startsWith("0 ")) ? ", " + gaps.join(", ") : ""}`);
}

if (import.meta.main) build(undefined, await readRules());
