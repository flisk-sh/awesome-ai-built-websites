// Fills the "Found today" band from Flisk Ranker's daily scan (docs/adr/0008). The words are other people's,
// so they go in as text, never as markup, and only https addresses are used.
"use strict";

const RANKER = "https://ranker.flisk.si/api/v1/websites";
const safe = (v) => (typeof v === "string" && v.startsWith("https://") ? v : "");

function element(tag, props, ...children) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...children);
  return e;
}

function card(site, box) {
  const picture = element("div", { className: "shot" }, element("span", { textContent: String(site.title).slice(0, 1) }));
  if (safe(site.image)) {
    const img = element("img", { src: site.image, alt: "", loading: "lazy", referrerPolicy: "no-referrer" });
    img.onerror = () => img.remove();
    picture.append(img);
  }
  const out = { target: "_blank", rel: "noopener noreferrer" };
  const open = element("a", { className: "go", href: safe(site.url), ...out }, picture, element("b", { textContent: site.title }), element("span", { textContent: site.made ? box.dataset.says.replace("{m}", site.made) : site.about || site.by }));
  open.dataset.fliskEvent = "open_find";
  const talk = safe(site.discuss) ? element("a", { className: "talk", href: site.discuss, textContent: `${box.dataset.talk} · ▲ ${Number(site.points) || 0}`, ...out }) : "";
  return element("li", {}, open, talk);
}

async function fill() {
  const box = document.getElementById("finds");
  if (!box) return;
  const res = await fetch(RANKER, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) return;
  const found = await res.json();
  for (const part of box.querySelectorAll("[data-list]")) {
    const sites = (found[part.dataset.list] || []).filter((s) => safe(s.url) && s.title).slice(0, 8);
    if (!sites.length) continue;
    part.querySelector("ul").append(...sites.map((s) => card(s, box)));
    part.hidden = box.hidden = false;
  }
}

fill().catch(() => {});
