// Build the static site into dist/.
//
//   bun scripts/build.ts
//
// Every row is written into the HTML, so the list works and can be read without JavaScript.
// src/app.js then adds search, filters, sorting and the compare view.

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { allowed, readRules, type Rules } from "./gate";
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

export function load(): { sites: Site[]; catalog: Catalog } {
  return {
    sites: (JSON.parse(readFileSync(root + "data/sites.json", "utf8")) as Site[]).map((s) => ({ ...s, preview: shot(s.id) ?? s.preview })),
    catalog: JSON.parse(readFileSync(root + "data/catalog.json", "utf8")),
  };
}

const zh: Translation = JSON.parse(readFileSync(root + "data/zh.json", "utf8"));

// The list in another language. Ids, links and numbers stay the same.
export function translate(sites: Site[], c: Catalog, lang: Lang): { sites: (Site & { english?: boolean })[]; catalog: Catalog } {
  if (lang === "en") return { sites, catalog: c };
  return {
    sites: sites.map((s) => (zh.sites[s.id] ? { ...s, ...zh.sites[s.id] } : { ...s, english: true })),
    catalog: { ...c, kinds: c.kinds.map((k) => ({ ...k, ...zh.kinds[k.id] })) },
  };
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
const NUMBERS = { en: numbers(WORDS.en.numbers), zh: numbers(WORDS.zh.numbers) };
export const host = (url: string) => new URL(url).host.replace(/^www\./, "");

function row(s: Site & { english?: boolean }, c: Catalog, lang: Lang): string {
  const w = WORDS[lang];
  const { compact, full } = NUMBERS[lang];
  const short = (n: number | null) => (n == null ? "" : compact.format(n));
  // A site that has no translation yet is marked as English, for screen readers and fonts.
  const en = s.english ? ' lang="en"' : "";
  // A game listed on games.flisk.si is opened there, never on its own site: the title, the picture and a
  // click anywhere on the row all go to its games.flisk.si page. games.flisk.si keeps the referrer.
  const open = s.games ? `${GAMES_URL}/play/${s.id}` : s.url;
  const rel = s.games ? "noopener" : "noopener noreferrer";
  const prev = `<a class="prev" href="${esc(open)}" target="_blank" rel="${rel}" data-flisk-event="open_site" tabindex="-1" aria-hidden="true">${
    s.preview
      ? `<img src="${esc(s.preview.replace(`${SITE_URL}/shots/`, "/shots/"))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="128" height="72">`
      : `<span class="blank">${w.noPicture}</span>`
  }</a>`;
  const kind = c.kinds.find((k) => k.id === s.kind)?.name ?? s.kind;
  const models = s.made_with.map((m) => c.models.find((x) => x.id === m)?.name ?? m).join(", ");
  return `
<tr id="${esc(s.id)}" data-kind="${esc(s.kind)}" data-site="${s.website ? 1 : 0}" data-mobile="${s.mobile === false ? 0 : 1}" data-made="${esc(s.made_with.join(" "))}" data-views="${s.views ?? 0}" data-likes="${s.likes ?? 0}" data-date="${esc(s.posted)}">
  <td class="c-site">${prev}<a class="t" href="${esc(open)}" target="_blank" rel="${rel}" data-flisk-event="open_site"${en}>${esc(s.title)}</a><span class="host">${esc(host(s.url))}</span><span class="what"${en}>${esc(s.what)}</span>${s.games ? `<a class="play" href="${GAMES_URL}/play/${esc(s.id)}" target="_blank" rel="noopener" data-flisk-event="play_on_games">▶ ${w.play}</a>` : ""}</td>
  <td class="c-kind"><span>${esc(kind)}</span>${s.website ? `<span class="tag">${w.website}</span>` : ""}${s.mobile === false ? `<span class="tag" title="${w.desktopOnlyWhy}">${w.desktopOnly}</span>` : ""}</td>
  <td class="c-made">${esc(models)}</td>
  <td class="c-by"><a href="${esc(s.post)}" target="_blank" rel="noopener noreferrer" title="${w.postOnX}">${esc(s.author)}</a></td>
  <td class="c-num" title="${s.views == null ? "" : w.nViews(full.format(s.views))}"><span class="lbl">${w.views} </span>${short(s.views)}</td>
  <td class="c-num" title="${s.likes == null ? "" : w.nLikes(full.format(s.likes))}"><span class="lbl">${w.likes} </span>${short(s.likes)}</td>
  <td class="c-date"><time datetime="${esc(s.posted)}">${w.day(s.posted)}</time></td>
  <td class="c-pick"><label class="pick"><input type="checkbox" value="${esc(s.id)}"><span>${w.compare}</span></label></td>
</tr>`;
}

function chip(group: string, value: string, label: string, count: number, pressed = false): string {
  return `<button type="button" class="chip" data-group="${group}" data-value="${esc(value)}" aria-pressed="${pressed}">${esc(label)} <span class="n">${count}</span></button>`;
}

// Links to the page of each kind. app.js adds the other filters to them, so a choice goes along.
function kindLinks(all: Site[], c: Catalog, lang: Lang, here?: Kind): string {
  const { base, allKinds } = WORDS[lang];
  const link = (href: string, id: string, label: string, n: number, on: boolean) =>
    `<a class="chip" href="${href}" data-kind-link="${id}"${on ? ' aria-current="page"' : ""}>${esc(label)} <span class="n">${n}</span></a>`;
  return (
    link(base, "", allKinds, all.length, !here) +
    c.kinds
      .filter((k) => k.path)
      .map((k) => link(`${base}${k.path}/`, k.id, k.name, all.filter((s) => s.kind === k.id).length, k === here))
      .join("")
  );
}

const LANG_NAMES: Record<Lang, string> = { en: "English", zh: "中文" };

// Every language of one page, for search engines. English is the default.
function alternates(path: string): { hreflang: string; href: string }[] {
  const en = SITE_URL + WORDS.en.base + path;
  return [
    { hreflang: "en", href: en },
    { hreflang: "zh", href: SITE_URL + WORDS.zh.base + path },
    { hreflang: "x-default", href: en },
  ];
}

// The whole list, or the page of one kind, in one language.
export function page(allSites: Site[], c0: Catalog, kind?: Kind, lang: Lang = "en"): string {
  const w = WORDS[lang];
  const { sites: all, catalog: c } = translate(allSites, c0, lang);
  const here = kind && c.kinds.find((k) => k.id === kind.id);
  const path = here ? `${here.path}/` : "";
  const other: Lang = lang === "en" ? "zh" : "en";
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
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f6f6f4" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0a0a0e" media="(prefers-color-scheme: dark)">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<script>try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}</script>
<link rel="stylesheet" href="https://flisk.si/assets/fonts/flisk-sans.css?v=1">
<link rel="stylesheet" href="/style.css">
<script src="/app.js" defer></script>
<script defer data-domain="websites.flisk.si" src="https://flisk.sh/a.js"></script>
</head>
<body>
<a class="skip-link" href="#main">${w.skip}</a>
<script src="https://flisk.si/assets/bar.js" data-product="Websites" data-icon="/favicon.svg" data-accent="#2563eb" data-text="${w.tagline}" defer></script>
<header class="site-header">
  <div class="wrap bar">
    <a class="brand" href="${w.base}"><img src="/favicon.svg" alt="" width="20" height="20"><span>Websites</span></a>
    <nav class="nav" aria-label="${w.siteNav}">
      <a href="#about">${w.about}</a>
      <a class="nav-extra" href="/sites.json">${w.data}</a>
      <a class="nav-extra" href="https://github.com/flisk-sh/websites" rel="noopener">GitHub</a>
      <a id="lang" href="${WORDS[other].base}${path}" hreflang="${other}" lang="${WORDS[other].htmlLang}">${LANG_NAMES[other]}</a>
      <button type="button" class="theme-toggle" id="theme-toggle" aria-label="${w.themeLabel}">${w.theme}</button>
    </nav>
  </div>
</header>

<main id="main" class="wrap">
  <div class="intro">
    <h1>${esc(here?.title ?? w.h1)}</h1>
    <p>${esc(w.intro(here?.about ?? ""))}</p>
  </div>

  <div class="toolbar" role="search">
    <label class="sr" for="q">${w.search}</label>
    <input id="q" type="search" autofocus placeholder="${w.searchHint}" autocomplete="off" spellcheck="false">
    <label class="sort"><span class="sr">${w.sortBy}</span>
      <select id="sort">
        <option value="views">${w.mostViewed}</option>
        <option value="likes">${w.mostLiked}</option>
        <option value="date">${w.newest}</option>
      </select>
    </label>
  </div>

  <div class="filters">
    <div class="group" role="group" aria-labelledby="g-made"><span class="glabel" id="g-made">${w.madeWith}</span>${modelChips}</div>
    <div class="group" role="group" aria-labelledby="g-kind"><span class="glabel" id="g-kind">${w.kind}</span>${kindLinks(all, c, lang, here)}${nSites ? chip("site", "1", w.websites, nSites) : ""}${kindChips}</div>
    <div class="group" role="group" aria-labelledby="g-dev"><span class="glabel" id="g-dev">${w.worksOn}</span>${chip("dev", "mobile", w.phone, nMobile)}${chip("dev", "desktop", w.desktop, sites.length)}</div>
  </div>

  <p class="count" id="count" aria-live="polite">${w.count(sites.length)}</p>

  <div class="table-wrap">
    <table class="cat">
      <thead><tr><th scope="col">${w.site}</th><th scope="col">${w.kind}</th><th scope="col">${w.madeWith}</th><th scope="col">${w.by}</th><th scope="col" class="c-num">${w.views}</th><th scope="col" class="c-num">${w.likes}</th><th scope="col">${w.posted}</th><th scope="col"><span class="sr">${w.compare}</span></th></tr></thead>
      <tbody id="rows">${sites.map((s) => row(s, c, lang)).join("")}
      </tbody>
    </table>
  </div>
  <div class="empty" id="empty" hidden>
    <p>${w.noMatch}</p>
    <button type="button" class="btn" id="clear-filters">${w.clearFilters}</button>
  </div>

  <nav class="more" aria-labelledby="more-h">
    <h2 id="more-h">${here ? w.otherKinds : w.lookByKind}</h2>
    <div class="group">${kindLinks(all, c, lang, here)}</div>
  </nav>

  <section class="about" id="about" aria-labelledby="about-h">
    <h2 id="about-h">${w.aboutList}</h2>
    <p>${w.about1(modelLink(astra), w.day(astra.released), modelLink(opus), w.day(opus.released))}</p>
    <p>${w.about2(esc(astra.name), sourceLink, esc(src.licence), w.day(src.counts_read), esc(opus.name), w.day(found.counts_read))}</p>
    <p>${w.about3("https://github.com/flisk-sh/websites/issues/new", "/sites.json")}</p>
  </section>
</main>

<div class="tray" id="tray" hidden>
  <div class="wrap tray-in">
    <span id="tray-n">${w.picked0}</span>
    <button type="button" class="btn btn-primary" id="open-compare">${w.compare}</button>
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

<footer class="site-footer"><div class="wrap">${w.footer(esc(src.licence))}</div></footer>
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
  const missing = sites.filter((s) => !zh.sites[s.id]).length;
  console.log(`built ${sites.length} sites into ${out}${missing ? `, ${missing} not yet in Chinese (data/zh.json)` : ""}`);
}

if (import.meta.main) build(undefined, await readRules());
