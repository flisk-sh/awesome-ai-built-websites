// Search, filters, sorting and the compare view. The rows are already in the HTML;
// this only hides, shows and reorders them, and keeps the state in the address so a link can be shared.
(function () {
  "use strict";

  var MAX_PICKS = 4;

  // A picture that does not load gives way to its stand-in, and that one to the words under it.
  function standIn(img) {
    var next = img.getAttribute("data-stand-in");
    if (img.getAttribute("src") !== next) img.src = next; else img.hidden = true;
  }
  document.addEventListener("error", function (e) { if (e.target.getAttribute && e.target.getAttribute("data-stand-in")) standIn(e.target); }, true);
  Array.prototype.forEach.call(document.querySelectorAll("img[data-stand-in]"), function (img) { if (img.complete && img.getAttribute("src") && !img.naturalWidth && img.loading !== "lazy") standIn(img); });
  // The words this script writes. The page itself is translated when it is built (scripts/words.ts).
  // The words this script writes, by language. The page itself is translated when it is built (scripts/words.ts).
  var LANG = document.documentElement.lang.slice(0, 2);
  var TEXT = {
    zh: {
      "Address": "网址", "Kind": "类别", "Works on": "适用设备", "Made with": "所用模型", "By": "作者",
      "Views": "浏览量", "Likes": "点赞", "Posted": "发布日期", "What it is": "简介",
      ", website": "，完整网站", ", ": "、",
      "Desktop only": "仅限电脑", "Phone, tablet and desktop": "手机、平板和电脑", "Not checked": "未检查",
      "Play on games.flisk.si": "在 games.flisk.si 上玩", "Open site": "打开网站", "Loading...": "正在加载…",
      "Could not load the list. Check your connection and try again.": "无法加载列表。请检查网络连接后重试。"
    },
    de: {
      "Address": "Adresse", "Kind": "Art", "Works on": "Funktioniert auf", "Made with": "Gebaut mit", "By": "Von",
      "Views": "Aufrufe", "Likes": "Likes", "Posted": "Veröffentlicht", "What it is": "Was es ist",
      ", website": ", vollständige Website",
      "Desktop only": "Nur Desktop", "Phone, tablet and desktop": "Handy, Tablet und Desktop", "Not checked": "Nicht geprüft",
      "Play on games.flisk.si": "Auf games.flisk.si spielen", "Open site": "Website öffnen", "Loading...": "Lädt …",
      "Could not load the list. Check your connection and try again.": "Die Liste konnte nicht geladen werden. Prüfe deine Verbindung und versuche es erneut."
    },
    ko: {
      "Address": "주소", "Kind": "종류", "Works on": "사용 기기", "Made with": "사용한 모델", "By": "작성자",
      "Views": "조회수", "Likes": "좋아요", "Posted": "게시일", "What it is": "내용",
      ", website": ", 완전한 웹사이트", ", ": ", ",
      "Desktop only": "데스크톱 전용", "Phone, tablet and desktop": "휴대폰, 태블릿, 데스크톱", "Not checked": "확인 안 함",
      "Play on games.flisk.si": "games.flisk.si에서 플레이", "Open site": "사이트 열기", "Loading...": "불러오는 중…",
      "Could not load the list. Check your connection and try again.": "목록을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요."
    }
  };
  var WORDS = TEXT[LANG] || {};
  var LOCALE = { zh: "zh-CN", de: "de-DE", ko: "ko-KR" }[LANG] || "en";
  // The count line and the tray, written per language.
  var COUNT = {
    zh: function (n, all) { return n === all ? all + " 个网站" : "共 " + all + " 个网站，显示 " + n + " 个"; },
    de: function (n, all) { return n === all ? all + " Websites" : n + " von " + all + " Websites"; },
    ko: function (n, all) { return n === all ? all + "개 웹사이트" : "총 " + all + "개 중 " + n + "개 표시"; },
    en: function (n, all) { return n === all ? all + " sites" : n + " of " + all + " sites"; }
  };
  var PICKED = {
    zh: function (n) { return "已选 " + n + " 个" + (n === 1 ? "，请再选一个" : n >= MAX_PICKS ? "（已达上限）" : ""); },
    de: function (n) { return n === 1 ? "1 gewählt, noch eine wählen" : n + " gewählt" + (n >= MAX_PICKS ? " (Höchstzahl)" : ""); },
    ko: function (n) { return n + "개 선택됨" + (n === 1 ? ", 하나 더 고르세요" : n >= MAX_PICKS ? " (최대)" : ""); },
    en: function (n) { return n === 1 ? "1 picked, pick one more" : n + " picked" + (n >= MAX_PICKS ? " (most)" : ""); }
  };
  function t(s) { return WORDS[s] || s; }
  function t(s) { return (zh && ZH[s]) || s; }
  var tbody = document.getElementById("rows");
  if (!tbody) return;
  var rows = Array.prototype.slice.call(tbody.querySelectorAll(".row"));
  // The text a search looks in: title, address, what it is, kind, model and author.
  var text = {};
  rows.forEach(function (tr) {
    text[tr.id] = Array.prototype.map.call(tr.querySelectorAll(".t, .host, .what, .play, .c-kind, .tag, .c-made, .c-by"), function (n) {
      return n.textContent;
    }).join(" ").toLowerCase();
  });
  var q = document.getElementById("q");
  var sorts = Array.prototype.slice.call(document.querySelectorAll("[data-sort]"));
  var count = document.getElementById("count");
  var empty = document.getElementById("empty");
  var tray = document.getElementById("tray");
  var trayN = document.getElementById("tray-n");
  var dialog = document.getElementById("compare");
  var body = document.getElementById("compare-body");
  var chips = Array.prototype.slice.call(document.querySelectorAll("button[data-group]"));
  var kindLinks = Array.prototype.slice.call(document.querySelectorAll("[data-kind-link]"));
  var own = document.querySelector("[data-kind-link][aria-current]");
  var langLinks = Array.prototype.slice.call(document.querySelectorAll("[data-lang-link]"));
  var ownKind = own ? own.dataset.kindLink : "";

  var state = { q: "", made: [], kind: "", site: false, dev: "", sort: "views", pick: [] };
  // The device filter starts on the visitor's own device: phones and tablets (a touch screen as the main
  // pointer) see the sites that work there. A choice in the address or a click wins, and only those go in the link.
  var devFromUrl = false;

  // Read the state from the address.
  var params = new URLSearchParams(location.search);
  state.q = params.get("q") || "";
  state.made = (params.get("made") || "").split(",").filter(Boolean);
  state.kind = params.get("kind") || "";
  state.site = params.get("websites") === "1";
  var dev = params.get("device");
  if (dev === "mobile" || dev === "desktop" || dev === "any") {
    state.dev = dev === "any" ? "" : dev;
    devFromUrl = true;
  } else {
    state.dev = window.matchMedia && matchMedia("(pointer: coarse)").matches ? "mobile" : "desktop";
  }
  state.sort = ["views", "likes", "date"].indexOf(params.get("sort")) >= 0 ? params.get("sort") : "views";
  state.pick = (params.get("pick") || "").split(",").filter(function (id) {
    return document.getElementById(id);
  }).slice(0, MAX_PICKS);

  function writeUrl() {
    var p = new URLSearchParams();
    if (state.q) p.set("q", state.q);
    if (state.made.length) p.set("made", state.made.join(","));
    if (state.kind) p.set("kind", state.kind);
    if (state.site) p.set("websites", "1");
    if (devFromUrl) p.set("device", state.dev || "any");
    if (state.sort !== "views") p.set("sort", state.sort);
    if (state.pick.length) p.set("pick", state.pick.join(","));
    var s = p.toString();
    history.replaceState(null, "", s ? "?" + s : location.pathname);
    // The other language keeps the view, but not the search: its words are in this language.
    p.delete("q");
    var toLang = p.toString();
    langLinks.forEach(function (a) { a.href = a.pathname + (toLang ? "?" + toLang : ""); });
    if (state.q) p.set("q", state.q);
    // Another page keeps the other filters. Picks go along to the whole list, which has every row, and to no other kind.
    p.delete("kind");
    var toAll = p.toString();
    p.delete("pick");
    var toKind = p.toString();
    kindLinks.forEach(function (a) {
      var keep = a.dataset.kindLink ? toKind : toAll;
      a.href = a.pathname + (keep ? "?" + keep : "");
    });
  }

  function matches(tr) {
    var d = tr.dataset;
    if (state.site && d.site !== "1") return false;
    if (state.dev === "mobile" && d.mobile === "0") return false;
    if (state.kind && d.kind !== state.kind) return false;
    if (state.made.length) {
      var made = d.made.split(" ");
      var any = state.made.some(function (m) { return made.indexOf(m) >= 0; });
      if (!any) return false;
    }
    if (state.q) {
      var words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < words.length; i++) if (text[tr.id].indexOf(words[i]) < 0) return false;
    }
    return true;
  }

  function key(tr) {
    if (state.sort === "date") return tr.dataset.date;
    return Number(tr.dataset[state.sort]) || 0;
  }

  function apply() {
    var sorted = rows.slice().sort(function (a, b) {
      var ka = key(a), kb = key(b);
      return ka < kb ? 1 : ka > kb ? -1 : 0;
    });
    var shown = 0;
    var frag = document.createDocumentFragment();
    sorted.forEach(function (tr) {
      var ok = matches(tr);
      tr.hidden = !ok;
      if (ok) tr.querySelector(".n").textContent = ++shown;
      frag.appendChild(tr);
    });
    tbody.appendChild(frag);
    // The last rows open their box of similar sites upwards. Which rows are last changes with every search, filter and order.
    var seen = sorted.filter(function (tr) { return !tr.hidden; });
    sorted.forEach(function (tr) { tr.classList.toggle("up", seen.indexOf(tr) >= Math.max(3, seen.length - 3)); });
    count.textContent = (COUNT[LANG] || COUNT.en)(shown, rows.length);
    empty.hidden = shown > 0;
    tbody.hidden = shown === 0;

    chips.forEach(function (c) {
      var g = c.dataset.group, v = c.dataset.value, on = false;
      if (g === "made") on = state.made.indexOf(v) >= 0;
      if (g === "kind") on = state.kind === v;
      if (g === "site") on = state.site;
      if (g === "dev") on = state.dev === v;
      c.setAttribute("aria-pressed", on ? "true" : "false");
    });
    // An old link such as ?kind=games filters the whole list: show that kind as the chosen one.
    kindLinks.forEach(function (a) {
      var on = state.kind ? a.dataset.kindLink === state.kind : a.dataset.kindLink === ownKind;
      if (on) a.setAttribute("aria-current", state.kind ? "true" : "page"); else a.removeAttribute("aria-current");
    });
    if (q.value !== state.q) q.value = state.q;
    sorts.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.sort === state.sort ? "true" : "false"); });
    renderPicks();
    writeUrl();
  }

  function renderPicks() {
    rows.forEach(function (tr) {
      var on = state.pick.indexOf(tr.id) >= 0;
      tr.classList.toggle("picked", on);
      var box = tr.querySelector(".pick input");
      box.checked = on;
      box.disabled = !on && state.pick.length >= MAX_PICKS;
    });
    tray.hidden = state.pick.length === 0;
    trayN.textContent = (PICKED[LANG] || PICKED.en)(state.pick.length);

    document.getElementById("open-compare").disabled = state.pick.length < 2;
  }

  chips.forEach(function (c) {
    c.addEventListener("click", function () {
      var g = c.dataset.group, v = c.dataset.value;
      if (g === "made") {
        var i = state.made.indexOf(v);
        if (i >= 0) state.made.splice(i, 1); else state.made.push(v);
      } else if (g === "kind") {
        state.kind = state.kind === v ? "" : v;
      } else if (g === "site") {
        state.site = !state.site;
      } else if (g === "dev") {
        state.dev = state.dev === v ? "" : v;
        devFromUrl = true;
      }
      apply();
    });
  });

  var typing;
  q.addEventListener("input", function () {
    clearTimeout(typing);
    typing = setTimeout(function () { state.q = q.value.trim(); apply(); }, 120);
  });
  q.form.addEventListener("submit", function (e) { e.preventDefault(); });
  sorts.forEach(function (b) { b.addEventListener("click", function () { state.sort = b.dataset.sort; apply(); }); });
  document.getElementById("clear-filters").addEventListener("click", function () {
    state.q = ""; state.made = []; state.kind = ""; state.site = false; state.dev = ""; devFromUrl = true; apply(); q.focus();
  });

  tbody.addEventListener("change", function (e) {
    var box = e.target;
    if (!box.matches || !box.matches(".pick input")) return;
    var i = state.pick.indexOf(box.value);
    if (box.checked && i < 0 && state.pick.length < MAX_PICKS) state.pick.push(box.value);
    if (!box.checked && i >= 0) state.pick.splice(i, 1);
    renderPicks();
    writeUrl();
  });
  document.getElementById("clear-picks").addEventListener("click", function () {
    state.pick = []; renderPicks(); writeUrl();
  });

  // Compare: sites as columns, facts as rows, the same way cmd.flisk.si puts tools side by side.
  var data = null;
  function loadData() {
    if (data) return Promise.resolve(data);
    return fetch("/sites.json").then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (d) { data = d; return d; });
  }

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    for (var k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }

  function link(href, text) {
    return el("a", { href: href, target: "_blank", rel: "noopener noreferrer" }, text);
  }

  var nf = new Intl.NumberFormat(LOCALE);

  function renderCompare(d) {
    var picked = state.pick.map(function (id) {
      return d.sites.find(function (s) { return s.id === id; });
    }).filter(Boolean);
    // Title, kind and description come from the row, which is in the language of the page.
    var said = function (s, sel) { return document.getElementById(s.id).querySelector(sel).textContent; };
    var models = {}; d.models.forEach(function (m) { models[m.id] = m.maker + " " + m.name; });
    var best = function (f) { return Math.max.apply(null, picked.map(function (s) { return s[f] || 0; })); };
    var bestViews = best("views"), bestLikes = best("likes");

    var table = el("table", { class: "cmp" });
    var head = el("thead"), hr = el("tr");
    hr.appendChild(el("th", { scope: "col" }, ""));
    picked.forEach(function (s) {
      var th = el("th", { scope: "col" });
      th.appendChild(link(s.url, said(s, ".t")));
      hr.appendChild(th);
    });
    head.appendChild(hr);
    table.appendChild(head);

    var tb = el("tbody");
    function line(label, cell) {
      var tr = el("tr");
      tr.appendChild(el("th", { scope: "row" }, label));
      picked.forEach(function (s) { tr.appendChild(cell(s)); });
      tb.appendChild(tr);
    }
    line(t("Address"), function (s) { return el("td", { class: "num muted" }, new URL(s.url).host.replace(/^www\./, "")); });
    line(t("Kind"), function (s) { return el("td", null, said(s, ".c-kind") + (s.website ? t(", website") : "")); });
    line(t("Works on"), function (s) { return el("td", null, t(s.mobile === false ? "Desktop only" : s.mobile ? "Phone, tablet and desktop" : "Not checked")); });
    line(t("Made with"), function (s) { return el("td", null, s.made_with.map(function (m) { return models[m] || m; }).join(t(", "))); });
    line(t("By"), function (s) { var td = el("td"); td.appendChild(link(s.post, s.author)); return td; });
    line(t("Views"), function (s) {
      return el("td", { class: "num" + (picked.length > 1 && s.views === bestViews ? " best" : "") }, s.views == null ? "" : nf.format(s.views));
    });
    line(t("Likes"), function (s) {
      return el("td", { class: "num" + (picked.length > 1 && s.likes === bestLikes ? " best" : "") }, s.likes == null ? "" : nf.format(s.likes));
    });
    line(t("Posted"), function (s) { return el("td", null, s.posted); });
    line(t("What it is"), function (s) { return el("td", { class: "muted" }, said(s, ".what")); });
    line("", function (s) {
      var td = el("td"), a = s.games ? link("https://games.flisk.si/play/" + encodeURIComponent(s.id), t("Play on games.flisk.si")) : link(s.url, t("Open site"));
      a.className = "btn";
      a.style.textDecoration = "none";
      a.style.display = "inline-block";
      td.appendChild(a);
      return td;
    });
    table.appendChild(tb);
    body.replaceChildren(table);
  }

  document.getElementById("open-compare").addEventListener("click", function () {
    body.replaceChildren(el("p", { style: "padding:1rem" }, t("Loading...")));
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", "");
    loadData().then(renderCompare).catch(function () {
      body.replaceChildren(el("p", { style: "padding:1rem" }, t("Could not load the list. Check your connection and try again.")));
    });
  });
  document.getElementById("close-compare").addEventListener("click", function () { dialog.close(); });
  dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });

  apply();
})();
