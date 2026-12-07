/* QuantEcon dashboards kit — v1.1.0. Applies the reader's colour theme before
 * first paint. Load it in <head>, before the stylesheets, as a plain blocking
 * script (a file rather than an inline script, so the page's Content Security
 * Policy needs no hash for it):
 *
 *   <script src="kit/theme-early.js" data-legacy="sp-theme"></script>
 *
 * The theme is, in order: a `?theme=` handed over by a link from another
 * dashboard of the family; the family's one stored key, `qe-dashboard-theme`;
 * or, once, the site's own older key named in `data-legacy` (space-separated),
 * copied into the family key so a reader's earlier choice survives the move to
 * the kit. The mode it settles on is also recorded as data-qe-mode on <html>,
 * so kit.js agrees with what is on screen even when storage could be read but
 * not written. kit.js removes `?theme=` from the address.
 */
(function () {
  "use strict";
  var KEY = "qe-dashboard-theme";
  var MODES = ["system", "light", "dark"];
  var script = document.currentScript;
  var theme = null;
  var handed = null;
  try { handed = new URLSearchParams(location.search).get("theme"); } catch (e) { /* no URLSearchParams */ }
  if (MODES.indexOf(handed) >= 0) {
    theme = handed;
    try { localStorage.setItem(KEY, handed); } catch (e) { /* storage blocked: the hand-off still applies */ }
  } else {
    try {
      theme = localStorage.getItem(KEY);
      if (MODES.indexOf(theme) < 0) {
        theme = null;
        var legacy = ((script && script.getAttribute("data-legacy")) || "").split(/\s+/);
        for (var i = 0; i < legacy.length && theme === null; i++) {
          var v = legacy[i] ? localStorage.getItem(legacy[i]) : null;
          if (MODES.indexOf(v) >= 0) { theme = v; localStorage.setItem(KEY, v); }
        }
      }
    } catch (e) { /* private mode throws: follow the system */ }
  }
  var root = document.documentElement;
  if (theme === "light" || theme === "dark") root.dataset.theme = theme;
  root.dataset.qeMode = theme || "system";
})();
