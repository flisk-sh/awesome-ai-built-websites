import { describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { alikeOf, build, esc, load, page, repoOf } from "../scripts/build";

const { sites, catalog } = load();

describe("data", () => {
  test("every site has a live https link, a post on X and a model we know", () => {
    const models = new Set(catalog.models.map((m) => m.id));
    const kinds = new Set(catalog.kinds.map((k) => k.id));
    const sources = new Set(catalog.sources.map((s) => s.id));
    for (const s of sites) {
      expect(new URL(s.url).protocol).toBe("https:");
      expect(s.post).toMatch(/^https:\/\/x\.com\/[^/]+\/status\/\d+$/);
      expect(s.author).toMatch(/^@\S+$/);
      expect(s.made_with.length).toBeGreaterThan(0);
      for (const m of s.made_with) expect(models.has(m)).toBe(true);
      expect(kinds.has(s.kind)).toBe(true);
      expect(sources.has(s.source)).toBe(true);
      expect(s.posted).toMatch(/^2026-\d\d-\d\d$/);
      expect(s.title.length).toBeLessThanOrEqual(80);
    }
  });

  test("ids and links are unique, and no tracking tags are left in links", () => {
    expect(new Set(sites.map((s) => s.id)).size).toBe(sites.length);
    expect(new Set(sites.map((s) => s.url)).size).toBe(sites.length);
    for (const s of sites) expect(s.url).not.toContain("utm_");
  });

  test("no cover pictures are copied: they belong to the people who posted them", () => {
    const raw = readFileSync(new URL("../data/sites.json", import.meta.url), "utf8");
    expect(raw).not.toContain("twimg.com");
    expect(raw).not.toContain('"cover"');
  });

  test("the copy has no em-dashes", () => {
    const html = page(sites, catalog);
    expect(html).not.toContain("—");
    for (const s of sites) expect(s.title + s.what).not.toContain("—");
  });
});

describe("page", () => {
  const html = page(sites, catalog);

  test("every site is in the HTML, so the list works without JavaScript", () => {
    for (const s of sites) {
      expect(html).toContain(`id="${esc(s.id)}"`);
      // A game opens on games.flisk.si, every other site on its own address.
      expect(html).toContain(s.games ? `href="https://games.flisk.si/play/${s.id}"` : `href="${esc(s.url)}"`);
    }
  });

  test("there is a Made with filter for OpenAI GPT-6.3 Astra, counting every Astra site", () => {
    const n = sites.filter((s) => s.made_with.includes("gpt-6.3-astra")).length;
    expect(html).toMatch(new RegExp(`data-group="made" data-value="gpt-6.3-astra"[^>]*>OpenAI GPT-6.3 Astra <span class="n">${n}</span>`));
  });

  test("there is a Made with filter for Anthropic Claude Opus 5.6, counting every Opus 5.6 site", () => {
    const n = sites.filter((s) => s.made_with.includes("claude-opus-5-6")).length;
    expect(n).toBeGreaterThan(0);
    expect(html).toMatch(new RegExp(`data-group="made" data-value="claude-opus-5-6"[^>]*>Anthropic Claude Opus 5.6 <span class="n">${n}</span>`));
  });

  test("links to other people's sites open safely", () => {
    const outside = html.match(/<a [^>]*target="_blank"[^>]*>/g) ?? [];
    expect(outside.length).toBeGreaterThanOrEqual(sites.length * 2);
    for (const a of outside) {
      // Our own games.flisk.si keeps the referrer, so its analytics can see visits came from here.
      if (a.includes('href="https://games.flisk.si/')) expect(a).toContain('rel="noopener"');
      else expect(a).toContain('rel="noopener noreferrer"');
    }
  });

  test("it loads the shared Flisk bar and footer", () => {
    expect(html).toContain('src="https://flisk.si/assets/bar.js"');
    expect(html).toContain('src="https://flisk.si/assets/footer.js"');
  });

  test("adding a site opens an issue in this repository under its current name", () => {
    expect(html).toContain("https://github.com/flisk-sh/awesome-ai-built-websites/issues/new");
  });

  test("text from the list is escaped", () => {
    expect(esc(`<img src=x onerror="a">`)).toBe("&lt;img src=x onerror=&quot;a&quot;&gt;");
  });
});

test("build writes the site and an open copy of the data", () => {
  const out = mkdtempSync(join(tmpdir(), "websites-")) + "/";
  try {
    build(out);
    const data = JSON.parse(readFileSync(out + "sites.json", "utf8"));
    expect(data.sites.length).toBe(sites.length);
    expect(data.models[0].name).toBe("GPT-6.3 Astra");
    expect(readFileSync(out + "robots.txt", "utf8")).toContain("https://websites.flisk.si/sitemap.xml");
    expect(readFileSync(out + "app.js", "utf8")).toContain("MAX_PICKS");
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

describe("analytics", () => {
  test("the list and the 404 page load the Flisk Analytics tracker for websites.flisk.si", () => {
    const tag = '<script defer data-domain="websites.flisk.si" src="https://flisk.sh/a.js"></script>';
    expect(page(sites, catalog)).toContain(tag);
    expect(readFileSync(new URL("../src/404.html", import.meta.url), "utf8")).toContain(tag);
  });
});

describe("previews and games.flisk.si", () => {
  test("a preview is the site's own https picture, and every game is on games.flisk.si", () => {
    for (const s of sites) {
      if (s.preview !== undefined) expect(new URL(s.preview).protocol).toBe("https:");
      if (s.kind === "games") expect(s.games).toBe(true);
    }
  });

  test("a game row shows its preview and a counted Play on games.flisk.si button", () => {
    const html = page(sites, catalog);
    const g = sites.find((s) => s.games && s.preview)!;
    expect(html).toContain(`referrerpolicy="no-referrer"`);
    expect(html).toContain(`src="${esc(g.preview!)}"`);
    expect(html).toContain(`href="https://games.flisk.si/play/${g.id}" target="_blank" rel="noopener" data-flisk-event="play_on_games">▶ Play on games.flisk.si</a>`);
    const other = sites.find((s) => !s.games)!;
    const row = html.slice(html.indexOf(`<li class="row" id="${other.id}"`), html.indexOf("</li>", html.indexOf(`<li class="row" id="${other.id}"`)));
    expect(row).not.toContain("games.flisk.si/play");
  });
});

describe("device filter", () => {
  const html = page(sites, catalog);

  test("there is a Works on group with Phone and tablet and Desktop", () => {
    const n = sites.filter((s) => s.mobile !== false).length;
    expect(html).toMatch(new RegExp(`data-group="dev" data-value="mobile"[^>]*>Phone and tablet <span class="n">${n}</span>`));
    expect(html).toMatch(new RegExp(`data-group="dev" data-value="desktop"[^>]*>Desktop <span class="n">${sites.length}</span>`));
  });

  test("desktop-only sites are marked in the row and hidden from the phone filter", () => {
    const off = sites.filter((s) => s.mobile === false);
    expect(off.length).toBeGreaterThan(0);
    for (const s of off) {
      const row = html.match(new RegExp(`<li class="row" id="${esc(s.id)}"[\\s\\S]*?</li>`))![0];
      expect(row).toContain('data-mobile="0"');
      expect(row).toContain("Desktop only");
    }
    const unknown = sites.find((s) => s.mobile === undefined);
    if (unknown) expect(html).toMatch(new RegExp(`<li class="row" id="${esc(unknown.id)}"[^>]*data-mobile="1"`));
  });

  test("the checker: touch controls mean phone, keyboard-only games mean desktop", async () => {
    const { judge } = await import("../scripts/check-mobile");
    const vp = '<meta name="viewport" content="width=device-width">';
    expect(judge(vp, ["addEventListener('touchstart',f)"], "games")).toBe(true);
    expect(judge(vp, ["addEventListener('keydown',f);addEventListener('pointerdown',g)"], "games")).toBe(false);
    expect(judge(vp, ["addEventListener('pointerdown',g)"], "3d")).toBe(true);
    expect(judge(vp, ["addEventListener('keydown',closeOnEsc)"], "ui")).toBe(true);
    expect(judge("", [], "games")).toBe(null);
  });
});

test("every site has its picture, or says that there is none (docs/adr/0003)", () => {
  const html = page(sites, catalog);
  for (const s of sites) {
    const row = html.match(new RegExp(`<li class="row" id="${esc(s.id)}"[\\s\\S]*?</li>`))![0];
    expect(row).toContain('class="prev"');
    if (!s.preview) expect(row).toContain('<span class="blank">No picture</span>');
    else expect(row).not.toContain('class="blank"');
  }
});

test("our own pictures belong to a site, are served from here, and are named in full in the open data", () => {
  const ids = new Set(sites.map((s) => s.id));
  const files = readdirSync(new URL("../src/shots", import.meta.url));
  expect(files.length).toBeGreaterThan(0);
  const html = page(sites, catalog);
  for (const f of files) {
    const id = f.replace(/\.jpg$/, "");
    expect([f, ids.has(id)]).toEqual([f, true]);
    expect(sites.find((s) => s.id === id)!.preview).toBe(`https://websites.flisk.si/shots/${f}`);
    expect(html).toContain(`src="/shots/${f}"`);
  }
});

test("a click anywhere on a row opens the site, and the other links stay on top", () => {
  const read = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
  const [look, own] = [read("look.css"), read("site.css")];
  expect(look).toMatch(/\.row \{ position: relative;/);
  expect(look).toContain('.row h3 a::after { content: ""; position: absolute; inset: 0; }');
  // The author, the picture, the play button and the Compare box.
  expect(look).toMatch(/\.row a\.pill[^{]*\{ position: relative; z-index: 1; \}/);
  for (const part of [".prev", ".row .btn.play", ".pick"]) expect(own).toContain(`${part} { position: relative; z-index: 1;`);
});

test("a game on games.flisk.si never links to its own site: title, picture and row all open games.flisk.si", () => {
  const html = page(sites, catalog);
  for (const s of sites.filter((x) => x.games)) {
    const row = html.match(new RegExp(`<li class="row" id="${esc(s.id)}"[\\s\\S]*?</li>`))![0];
    expect(row).not.toContain(`href="${esc(s.url)}"`);
    expect(row).toContain(`<a class="t" href="https://games.flisk.si/play/${s.id}" target="_blank" rel="noopener" data-flisk-event="open_site">`);
    expect(row).toContain(`<a class="prev" href="https://games.flisk.si/play/${s.id}"`);
  }
  const other = sites.find((x) => !x.games)!;
  expect(html).toContain(`<a class="t" href="${esc(other.url)}" target="_blank" rel="noopener noreferrer" data-flisk-event="open_site">`);
});

describe("typeface", () => {
  const LINK = '<link rel="stylesheet" href="https://flisk.si/assets/fonts/flisk-sans.css?v=1">';
  const css = readFileSync(new URL("../src/look.css", import.meta.url), "utf8");

  test("the list and the 404 page link the Flisk Sans stylesheet, and no other font host is loaded", () => {
    const pages = [page(sites, catalog), readFileSync(new URL("../src/404.html", import.meta.url), "utf8")];
    for (const html of pages) {
      expect(html).toContain(LINK);
      expect(html).not.toMatch(/fontshare|fonts\.googleapis|fonts\.gstatic/);
    }
  });

  test("the stylesheet puts Flisk Sans first, with headlines at 450", () => {
    expect(css).toMatch(/--sans: "Flisk Sans"/);
    expect(css).not.toMatch(/Satoshi|JetBrains|DM Sans/);
    expect(css).toMatch(/h1 \{[^}]*font-weight: 450;[^}]*letter-spacing: -\.016em/);
  });

  test("the page says GitHub gets the visitor's IP address for the font", () => {
    expect(page(sites, catalog)).toMatch(/Flisk Sans loads from GitHub[^<]*IP address/);
  });
});

describe("a page for each kind (docs/adr/0001)", () => {
  const paged = catalog.kinds.filter((k) => k.path);
  const rows = (html: string) => (html.match(/<li class="row" id="/g) ?? []).length;

  test("it has only the sites of that kind, its own title and its own address", () => {
    expect(paged.length).toBeGreaterThan(3);
    for (const k of paged) {
      const html = page(sites, catalog, k);
      const n = sites.filter((s) => s.kind === k.id).length;
      expect([k.id, n >= 5, rows(html)]).toEqual([k.id, true, n]);
      expect(html).toContain(`<h1>${esc(k.title!)}</h1>`);
      expect(html).toContain(`<link rel="canonical" href="https://websites.flisk.si/${k.path}/">`);
      expect(html).toContain(`<a class="pill" href="/${k.path}/" data-kind-link="${k.id}" aria-current="page">`);
      expect(html).not.toContain("—");
    }
  });

  test("every page links to every kind and to the whole list", () => {
    for (const html of [page(sites, catalog), ...paged.map((k) => page(sites, catalog, k))]) {
      for (const p of ["/", ...paged.map((k) => `/${k.path}/`)]) expect(html).toContain(`<a class="pill" href="${p}"`);
    }
  });

  test("the build writes the pages and names them in the sitemap and llms.txt", () => {
    const out = mkdtempSync(join(tmpdir(), "websites-")) + "/";
    try {
      build(out);
      for (const k of paged) {
        expect(readFileSync(`${out}${k.path}/index.html`, "utf8")).toContain(k.title!);
        for (const f of ["sitemap.xml", "llms.txt"]) expect(readFileSync(out + f, "utf8")).toContain(`https://websites.flisk.si/${k.path}/`);
      }
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });

  test("a kind with too few sites stays a filter of the whole list", () => {
    const small = catalog.kinds.filter((k) => !k.path && sites.some((s) => s.kind === k.id));
    for (const k of small) expect(page(sites, catalog)).toContain(`data-group="kind" data-value="${k.id}"`);
  });
});

describe("Chinese (docs/adr/0002)", () => {
  const paged = catalog.kinds.filter((k) => k.path);
  const zh = JSON.parse(readFileSync(new URL("../data/zh.json", import.meta.url), "utf8"));
  const HAN = /[\u4e00-\u9fff]/;

  test("every page names itself, its other language and English as the default", () => {
    for (const k of [undefined, ...paged]) {
      const p = k ? `${k.path}/` : "";
      for (const lang of ["en", "zh"] as const) {
        const html = page(sites, catalog, k, lang);
        const base = lang === "zh" ? "zh/" : "";
        expect(html).toContain(`<link rel="canonical" href="https://websites.flisk.si/${base}${p}">`);
        expect(html).toContain(`<link rel="alternate" hreflang="en" href="https://websites.flisk.si/${p}">`);
        expect(html).toContain(`<link rel="alternate" hreflang="zh" href="https://websites.flisk.si/zh/${p}">`);
        expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="https://websites.flisk.si/${p}">`);
      }
      expect(page(sites, catalog, k)).toContain(`data-lang-link="zh" href="/zh/${p}"`);
      expect(page(sites, catalog, k, "zh")).toContain(`data-lang-link="en" href="/${p}"`);
      expect(page(sites, catalog, k, "de")).toContain(`data-lang-link="en" href="/${p}"`);
    }
  });

  test("the Chinese page has every site, links to Chinese pages, and is marked as Chinese", () => {
    const html = page(sites, catalog, undefined, "zh");
    expect(html).toContain('<html lang="zh-Hans">');
    for (const s of sites) expect(html).toContain(`<li class="row" id="${esc(s.id)}"`);
    for (const k of paged) expect(html).toContain(`<a class="pill" href="/zh/${k.path}/"`);
    expect(html).not.toContain("—");
  });

  test("translations belong to a site or kind in the list and are in Chinese", () => {
    const ids = new Set(sites.map((s) => s.id));
    for (const [id, t] of Object.entries<{ title: string; what: string }>(zh.sites)) {
      expect([id, ids.has(id), HAN.test(t.title + t.what)]).toEqual([id, true, true]);
    }
    for (const k of catalog.kinds) expect(zh.kinds[k.id]?.name).toBeTruthy();
    for (const k of paged) expect([HAN.test(zh.kinds[k.id].title), HAN.test(zh.kinds[k.id].about)]).toEqual([true, true]);
  });

  test("a new site with no translation yet shows in English and is marked as English", () => {
    const html = page([{ ...sites[0], id: "not-translated" }], catalog, undefined, "zh");
    expect(html).toContain(`rel="noopener" data-flisk-event="open_site" lang="en">${esc(sites[0].title)}</a>`);
  });

  test("the build writes the Chinese pages and puts them in the sitemap", () => {
    const out = mkdtempSync(join(tmpdir(), "websites-")) + "/";
    try {
      build(out);
      for (const p of ["", ...paged.map((k) => `${k.path}/`)]) {
        expect(readFileSync(`${out}zh/${p}index.html`, "utf8")).toContain('lang="zh-Hans"');
        expect(readFileSync(out + "sitemap.xml", "utf8")).toContain(`<loc>https://websites.flisk.si/zh/${p}</loc>`);
      }
      expect(readFileSync(out + "zh/404.html", "utf8")).toContain('href="/zh/"');
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});

test("the front page names Flisk and has a share image of 1200x630, in both languages", () => {
  for (const lang of ["en", "zh"] as const) {
    const html = page(sites, catalog, undefined, lang);
    expect(html).toMatch(/<title>[^<]*Flisk/);
    expect(html).toContain('<meta property="og:image" content="https://websites.flisk.si/og.png">');
  }
  const png = readFileSync(new URL("../src/og.png", import.meta.url));
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});

describe("similar sites and READMEs (docs/adr/0005)", () => {
  test("each row offers at most three other sites, never itself", () => {
    const alike = alikeOf(sites);
    for (const s of sites) {
      const ids = alike.get(s.id)!;
      expect(ids.length).toBeLessThanOrEqual(3);
      expect(ids).not.toContain(s.id);
    }
    expect(page(sites, catalog)).toContain('<div class="sim">');
  });

  test("only a site on GitHub Pages names a repository", () => {
    expect(repoOf("https://someone.github.io/thing/")).toBe("someone/thing");
    expect(repoOf("https://someone.github.io/")).toBe("someone/someone.github.io");
    expect(repoOf("https://someone.github.io/index.html")).toBe("someone/someone.github.io");
    expect(repoOf("https://example.com/thing")).toBe("");
  });
});

describe("German (docs/adr/0006)", () => {
  const de = JSON.parse(readFileSync(new URL("../data/de.json", import.meta.url), "utf8"));
  const paged = catalog.kinds.filter((k) => k.path);

  test("every page names itself in German, with the German hreflang and English as the default", () => {
    for (const k of [undefined, ...paged]) {
      const p = k ? `${k.path}/` : "";
      const html = page(sites, catalog, k, "de");
      expect(html).toContain('<html lang="de">');
      expect(html).toContain(`<link rel="canonical" href="https://websites.flisk.si/de/${p}">`);
      expect(html).toContain(`<link rel="alternate" hreflang="de" href="https://websites.flisk.si/de/${p}">`);
      expect(html).toContain(`<link rel="alternate" hreflang="en" href="https://websites.flisk.si/${p}">`);
      expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="https://websites.flisk.si/${p}">`);
      expect(html).not.toContain("—");
    }
  });

  test("the German page has every site, and the English page links to it", () => {
    const html = page(sites, catalog, undefined, "de");
    for (const s of sites) expect(html).toContain(`<li class="row" id="${esc(s.id)}"`);
    expect(page(sites, catalog)).toContain('data-lang-link="de" href="/de/"');
  });

  test("every translated site and kind is in German, with no em-dashes", () => {
    const ids = new Set(sites.map((s) => s.id));
    for (const [id, t] of Object.entries<{ title: string; what: string }>(de.sites)) {
      expect([id, ids.has(id), t.title.includes("—") || t.what.includes("—")]).toEqual([id, true, false]);
    }
    for (const k of catalog.kinds) expect(de.kinds[k.id]?.name).toBeTruthy();
  });

  test("the build writes the German pages, their 404 page and their sitemap entries", () => {
    const out = mkdtempSync(join(tmpdir(), "websites-")) + "/";
    try {
      build(out);
      for (const p of ["", ...paged.map((k) => `${k.path}/`)]) {
        expect(readFileSync(`${out}de/${p}index.html`, "utf8")).toContain('lang="de"');
        expect(readFileSync(out + "sitemap.xml", "utf8")).toContain(`<loc>https://websites.flisk.si/de/${p}</loc>`);
      }
      expect(readFileSync(out + "de/404.html", "utf8")).toContain('href="/de/"');
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});

describe("Korean (docs/adr/0007)", () => {
  const ko = JSON.parse(readFileSync(new URL("../data/ko.json", import.meta.url), "utf8"));
  const paged = catalog.kinds.filter((k) => k.path);

  test("every page names itself in Korean, with the Korean hreflang and English as the default", () => {
    for (const k of [undefined, ...paged]) {
      const p = k ? `${k.path}/` : "";
      const html = page(sites, catalog, k, "ko");
      expect(html).toContain('<html lang="ko">');
      expect(html).toContain(`<link rel="canonical" href="https://websites.flisk.si/ko/${p}">`);
      expect(html).toContain(`<link rel="alternate" hreflang="ko" href="https://websites.flisk.si/ko/${p}">`);
      expect(html).toContain(`<link rel="alternate" hreflang="en" href="https://websites.flisk.si/${p}">`);
      expect(html).toContain(`<link rel="alternate" hreflang="x-default" href="https://websites.flisk.si/${p}">`);
      expect(html).not.toContain("—");
    }
  });

  test("the Korean page has every site, and the English page links to it", () => {
    const html = page(sites, catalog, undefined, "ko");
    for (const s of sites) expect(html).toContain(`<li class="row" id="${esc(s.id)}"`);
    expect(page(sites, catalog)).toContain('data-lang-link="ko" href="/ko/"');
  });

  test("every translated site and kind is in German, with no em-dashes", () => {
    const ids = new Set(sites.map((s) => s.id));
    for (const [id, t] of Object.entries<{ title: string; what: string }>(ko.sites)) {
      expect([id, ids.has(id), t.title.includes("—") || t.what.includes("—")]).toEqual([id, true, false]);
    }
    for (const k of catalog.kinds) expect(ko.kinds[k.id]?.name).toBeTruthy();
  });

  test("the build writes the Korean pages, their 404 page and their sitemap entries", () => {
    const out = mkdtempSync(join(tmpdir(), "websites-")) + "/";
    try {
      build(out);
      for (const p of ["", ...paged.map((k) => `${k.path}/`)]) {
        expect(readFileSync(`${out}ko/${p}index.html`, "utf8")).toContain('lang="ko"');
        expect(readFileSync(out + "sitemap.xml", "utf8")).toContain(`<loc>https://websites.flisk.si/ko/${p}</loc>`);
      }
      expect(readFileSync(out + "ko/404.html", "utf8")).toContain('href="/ko/"');
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});
