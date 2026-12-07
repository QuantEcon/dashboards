/* QuantEcon dashboards kit — v0. The behaviour every dashboard shares: the
 * three-state theme switch, the freshness badge and HTML escaping.
 * kit v1 (QuantEcon/dashboard#4) adds the family header and the ?theme=
 * hand-off between dashboards.
 *
 * Each page also carries this inline head script, so a stored choice is
 * applied before first paint:
 *   <script>try{var t=localStorage.getItem("qe-dashboard-theme");
 *   if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}</script>
 */
const QEKit = (() => {
  "use strict";

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---- theme ---- */
  const THEME_KEY = "qe-dashboard-theme";
  const MODES = ["system", "light", "dark"];
  const modeLabel = { system: "◐ Auto", light: "☀ Light", dark: "☾ Dark" };
  const modeName = { system: "automatic, following your system", light: "light", dark: "dark" };
  /* The mode lives in memory and storage only remembers it, so the switch still
     cycles through all three where localStorage throws (some private modes). */
  let mode = null;
  function currentMode() {
    if (mode === null) {
      let v = null;
      try { v = localStorage.getItem(THEME_KEY); } catch (e) { /* private mode throws */ }
      mode = MODES.includes(v) ? v : "system";
    }
    return mode;
  }
  function applyMode(mode) {
    const root = document.documentElement;
    if (mode === "light" || mode === "dark") root.dataset.theme = mode;
    else delete root.dataset.theme;
  }
  function cycleMode() {
    const next = MODES[(MODES.indexOf(currentMode()) + 1) % MODES.length];
    mode = next;
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* best effort */ }
    applyMode(next);
    return next;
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

  /* ---- freshness ----
     generated_at is an RFC 3339 UTC timestamp. Thresholds are the dashboard's
     own, from its qe.dashboard.json, because they follow its collection cadence:
     green up to good_days, orange up to warn_days, red beyond. */
  function daysSince(ts) {
    const t = Date.parse(ts);
    if (Number.isNaN(t)) return null;
    return Math.max(0, Math.floor((Date.now() - t) / 86400000));
  }
  function freshness(generatedAt, thresholds) {
    const days = daysSince(generatedAt);
    if (days === null) return '<span class="freshness crit">collection time unreadable</span>';
    const { good_days: good = 7, warn_days: warn = 14 } = thresholds || {};
    const cls = days > warn ? "crit" : days > good ? "warn" : "good";
    const label = days === 0 ? "collected today" : days === 1 ? "collected 1 day ago" : `collected ${days} days ago`;
    const tip = `Age of the latest collection in whole days: green up to ${good}, orange up to ${warn}, red beyond.`;
    return `<span class="freshness ${cls}" title="${esc(tip)}">${label}</span>`;
  }

  return { esc, bindThemeToggle, freshness, daysSince };
})();
