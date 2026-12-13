/* QuantEcon dashboards kit — v1.1.1. The behaviour every dashboard shares,
 * exposed as the global `QEKit`:
 *
 *   QEKit.renderChrome(header, options)   family bar, masthead, tabs, theme switch
 *   QEKit.bindThemeToggle(button)         the three-state theme switch on its own
 *   QEKit.freshness(generatedAt, thresholds)  the freshness badge (HTML)
 *   QEKit.dateline({ generatedAt, thresholds, extra })  "Data as of … · badge"
 *   QEKit.themed(href)                    a link that carries the reader's theme
 *   QEKit.esc, QEKit.dateOf, QEKit.daysSince
 *
 * Load kit/theme-early.js in <head> first; then kit.css, the site's own CSS,
 * and this file at the end of <body>. kit/README.md has the details.
 */
const QEKit = (() => {
  "use strict";
  const VERSION = "1.1.1";
  const HUB = "https://dashboards.quantecon.org/";

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---- dates ----
     Ages are whole UTC calendar days, not elapsed 24-hour periods, so a badge
     agrees with the YYYY-MM-DD printed beside it: data stamped yesterday reads
     "1 day ago" all day. */
  const DAY = 86400000;
  const dateOf = (iso) => String(iso ?? "").slice(0, 10);
  const utcDay = (ms) => Math.floor(ms / DAY);
  function daysSince(iso, now = Date.now()) {
    const t = Date.parse(iso);
    return Number.isNaN(t) ? null : Math.max(0, utcDay(now) - utcDay(t));
  }

  /* ---- freshness ----
     Thresholds are the dashboard's own (its qe.dashboard.json), because they
     follow its collection cadence: green up to good_days, orange up to
     warn_days, red beyond. A page that passes none gets the nightly rule from
     docs/conventions.md, 2 / 7. */
  const NIGHTLY = { good_days: 2, warn_days: 7 };
  function freshnessClass(days, thresholds) {
    const { good_days: good = NIGHTLY.good_days, warn_days: warn = NIGHTLY.warn_days } = thresholds || {};
    return days > warn ? "crit" : days > good ? "warn" : "good";
  }
  function freshness(generatedAt, thresholds, now = Date.now()) {
    const days = daysSince(generatedAt, now);
    if (days === null) {
      return '<span class="freshness crit" title="The collection time could not be read">collection time unreadable</span>';
    }
    const { good_days: good = NIGHTLY.good_days, warn_days: warn = NIGHTLY.warn_days } = thresholds || {};
    const label = days === 0 ? "collected today" : days === 1 ? "collected 1 day ago" : `collected ${days} days ago`;
    const tip = `Age of the latest collection in whole UTC days: green up to ${good}, orange up to ${warn}, red beyond.`;
    return `<span class="freshness ${freshnessClass(days, thresholds)}" title="${esc(tip)}">${label}</span>`;
  }
  function dateline({ generatedAt, thresholds, extra = "" } = {}) {
    if (!generatedAt) return "Loading…";
    return `Data as of <b>${esc(dateOf(generatedAt))}</b><span class="sep">·</span>${freshness(generatedAt, thresholds)}` +
      (extra ? `<span class="sep">·</span>${extra}` : "");
  }

  /* ---- theme ----
     One key for the whole family. Each dashboard is its own origin, so storage
     alone cannot carry a choice between them: links between dashboards carry it
     as ?theme=, which theme-early.js applies before paint and this file then
     removes from the address. The mode lives in memory and storage only
     remembers it, so the switch still works where localStorage throws. */
  const THEME_KEY = "qe-dashboard-theme";
  const MODES = ["system", "light", "dark"];
  const modeLabel = { system: "◐ Auto", light: "☀ Light", dark: "☾ Dark" };
  const modeName = { system: "automatic, following your system", light: "light", dark: "dark" };
  function handedTheme(search) {
    try { const v = new URLSearchParams(search).get("theme"); return MODES.includes(v) ? v : null; }
    catch (e) { return null; }
  }
  /* The starting mode is what theme-early.js recorded on <html> (data-qe-mode),
     which is what the reader sees even if storage could not be written; then
     the stored key; then the system preference. */
  let mode = null;
  function currentMode() {
    if (mode === null) {
      const root = typeof document !== "undefined" ? document.documentElement : null;
      let v = root && root.dataset ? root.dataset.qeMode : null;
      if (!MODES.includes(v)) {
        v = null;
        try { v = localStorage.getItem(THEME_KEY); } catch (e) { /* private mode throws */ }
      }
      mode = MODES.includes(v) ? v : "system";
    }
    return mode;
  }
  function applyMode(m) {
    const root = document.documentElement;
    if (m === "light" || m === "dark") root.dataset.theme = m;
    else delete root.dataset.theme;
    root.dataset.qeMode = m;
  }
  function setMode(m) {
    mode = m;
    try { localStorage.setItem(THEME_KEY, m); } catch (e) { /* best effort */ }
    applyMode(m);
  }
  function cycleMode() {
    setMode(MODES[(MODES.indexOf(currentMode()) + 1) % MODES.length]);
    return mode;
  }
  /* The accessible name carries the current mode: a fixed aria-label would hide
     it from screen readers, since it overrides the button's visible text. */
  function bindThemeToggle(btn) {
    const show = (m) => {
      btn.textContent = modeLabel[m];
      btn.setAttribute("aria-label", `Colour theme: ${modeName[m]}. Activate to change.`);
    };
    show(currentMode());
    btn.addEventListener("click", () => show(cycleMode()));
  }
  /* A link to another dashboard (or the hub) that carries the reader's theme. */
  function themed(href, m = currentMode(), base = (typeof location !== "undefined" ? location.href : HUB)) {
    const u = new URL(href, base);
    u.searchParams.set("theme", m);
    return u.toString();
  }
  /* Adopt a handed-over theme, then take ?theme= out of the address so it is
     not bookmarked or shared. */
  (function adoptHandoff() {
    if (typeof location === "undefined") return;
    const h = handedTheme(location.search);
    if (!h) return;
    setMode(h);
    try {
      const u = new URL(location.href);
      u.searchParams.delete("theme");
      history.replaceState(history.state, "", u.pathname + u.search + u.hash);
    } catch (e) { /* the address keeps ?theme=, which is harmless */ }
  })();

  /* ---- chrome ---- */
  function tabsHtml(tabs, current, secondaryLabel) {
    if (!tabs || !tabs.length) return "";
    const tab = (t) => `<a href="${esc(t.href)}"${t.id === current ? ' class="active" aria-current="page"' : ""}>${esc(t.label)}</a>`;
    const primary = tabs.filter((t) => !t.secondary).map(tab).join("");
    const secondary = tabs.filter((t) => t.secondary);
    const tail = secondary.length
      ? `<span class="tabs-secondary">` +
        (secondaryLabel ? `<span class="secondary-label" aria-hidden="true">${esc(secondaryLabel)}</span>` +
          `<span class="visually-hidden">${esc(secondaryLabel)} pages: </span>` : "") +
        secondary.map(tab).join("") + `</span>`
      : "";
    return `<nav class="tabs" aria-label="Dashboard pages">${primary}${tail}</nav>`;
  }

  /* The family bar: a link home to the hub, then one link per live dashboard
     from the hub's family.json, the current one (by slug) marked. Links carry
     the reader's theme at the moment they are followed. If family.json cannot
     be fetched, the bar keeps its link home alone. */
  function familyBar(slug, familyUrl) {
    const nav = document.createElement("nav");
    nav.className = "qe-family";
    nav.setAttribute("aria-label", "QuantEcon dashboards");
    nav.innerHTML = `<a class="qe-home" href="${esc(HUB)}" data-qe-base="${esc(HUB)}">QuantEcon Dashboards</a>`;
    const retheme = (e) => {
      const a = e.target.closest && e.target.closest("a[data-qe-base]");
      if (a) a.href = themed(a.dataset.qeBase);
    };
    nav.addEventListener("pointerdown", retheme);
    nav.addEventListener("focusin", retheme);
    nav.addEventListener("click", retheme);
    fetch(familyUrl, { cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((doc) => {
        const live = (doc.dashboards || []).filter((d) => d.family && d.url);
        nav.insertAdjacentHTML("beforeend", live.map((d) =>
          `<a href="${esc(d.url)}" data-qe-base="${esc(d.url)}"${d.slug === slug ? ' aria-current="page"' : ""}>${esc(d.title)}` +
          (d.visibility === "team" ? '<span class="qe-team" title="Team only">team</span>' : "") + `</a>`).join(""));
      })
      .catch(() => { /* the link home is enough */ });
    return nav;
  }

  /* renderChrome(header, {
       slug,            this dashboard's slug in the hub's dashboards.yml
       eyebrow, title, lede,          masthead text (lede optional)
       dateline,        HTML for the dateline, e.g. QEKit.dateline({...})
       tabs, current, secondaryLabel, the page tabs and the current tab's id
       family = true,   false to omit the family bar (the hub itself)
       familyUrl,       defaults to the hub's family.json
     })
     Fills <header>, puts the family bar just before it, and binds the toggle. */
  function renderChrome(header, o = {}) {
    header.innerHTML =
      `<div class="mast"><div class="grow">` +
        (o.eyebrow ? `<p class="eyebrow">${esc(o.eyebrow)}</p>` : "") +
        `<h1>${esc(o.title || "")}</h1>` +
        (o.lede ? `<p class="lede">${o.lede}</p>` : "") +
        (o.dateline !== undefined ? `<p class="dateline">${o.dateline}</p>` : "") +
      `</div><button type="button" class="theme-toggle"></button></div>` +
      tabsHtml(o.tabs, o.current, o.secondaryLabel);
    bindThemeToggle(header.querySelector(".theme-toggle"));
    if (o.family !== false) {
      const prev = header.previousElementSibling;
      if (prev && prev.classList.contains("qe-family")) prev.remove();
      header.before(familyBar(o.slug, o.familyUrl || HUB + "family.json"));
    }
  }

  return {
    VERSION, HUB, esc, dateOf, daysSince, freshness, freshnessClass, dateline,
    currentMode, bindThemeToggle, themed, handedTheme, renderChrome,
  };
})();
