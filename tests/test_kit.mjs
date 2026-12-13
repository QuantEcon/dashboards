// Tests for the dashboards kit: node tests/test_kit.mjs (no dependencies).
// The kit's two scripts run in a vm context with a minimal stand-in for the
// browser: location, history, localStorage (working or throwing) and the
// document's root element. What needs a real page (renderChrome, the family
// bar's fetch) is checked in a browser, not here.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (p) => readFileSync(new URL(`../kit/${p}`, import.meta.url), "utf8");
const EARLY = read("theme-early.js");
const KIT = read("kit.js");

function browser({ url = "https://dash.example/page", store = {}, blocked = false, readOnly = false, legacy = "" } = {}) {
  const u = new URL(url);
  const data = { ...store };
  const localStorage = {
    getItem: (k) => { if (blocked) throw new Error("blocked"); return k in data ? data[k] : null; },
    setItem: (k, v) => { if (blocked || readOnly) throw new Error("blocked"); data[k] = String(v); },
  };
  const history = { state: null, replaced: null, replaceState(s, t, to) { this.replaced = to; } };
  const root = { dataset: {} };
  const ctx = vm.createContext({
    URL, URLSearchParams, Date, Math, Number, String, Object, Array, Error, console,
    location: { href: u.href, search: u.search, pathname: u.pathname, hash: u.hash },
    history,
    localStorage,
    document: { documentElement: root, currentScript: { getAttribute: (n) => (n === "data-legacy" ? legacy : null) } },
  });
  return { ctx, data, history, root, run: (src) => vm.runInContext(src, ctx) };
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

/* ---- theme-early.js ---- */
test("early: a handed-over theme applies and is stored", () => {
  const b = browser({ url: "https://dash.example/p?theme=dark" });
  b.run(EARLY);
  assert.equal(b.root.dataset.theme, "dark");
  assert.equal(b.data["qe-dashboard-theme"], "dark");
});
test("early: the family key wins over a legacy key", () => {
  const b = browser({ store: { "qe-dashboard-theme": "light", "sp-theme": "dark" }, legacy: "sp-theme" });
  b.run(EARLY);
  assert.equal(b.root.dataset.theme, "light");
});
test("early: a legacy key is migrated once into the family key", () => {
  const b = browser({ store: { "st-theme": "dark" }, legacy: "sp-theme st-theme" });
  b.run(EARLY);
  assert.equal(b.root.dataset.theme, "dark");
  assert.equal(b.data["qe-dashboard-theme"], "dark");
});
test("early: a hand-off still applies when storage throws", () => {
  const b = browser({ url: "https://dash.example/p?theme=light", blocked: true });
  b.run(EARLY);
  assert.equal(b.root.dataset.theme, "light");
});
test("early: system, or nothing stored, leaves the system preference in charge", () => {
  for (const store of [{ "qe-dashboard-theme": "system" }, {}]) {
    const b = browser({ store });
    b.run(EARLY);
    assert.equal(b.root.dataset.theme, undefined);
  }
});
test("early: an unknown ?theme= value is ignored", () => {
  const b = browser({ url: "https://dash.example/p?theme=neon", store: { "qe-dashboard-theme": "dark" } });
  b.run(EARLY);
  assert.equal(b.root.dataset.theme, "dark");
});

test("early + kit: a migrated theme reaches kit.js even when storage cannot be written", () => {
  const b = browser({ store: { "st-theme": "dark" }, legacy: "st-theme", readOnly: true });
  b.run(EARLY);
  assert.equal(b.root.dataset.theme, "dark");
  b.run(KIT);
  assert.equal(b.run("QEKit.currentMode()"), "dark");
  assert.equal(new URL(b.run(`QEKit.themed("https://other.example/")`)).searchParams.get("theme"), "dark");
});

/* ---- kit.js: theme ---- */
test("kit: a hand-off sets the mode and leaves the address clean", () => {
  const b = browser({ url: "https://dash.example/p?x=1&theme=dark#sync" });
  b.run(KIT);
  assert.equal(b.run("QEKit.currentMode()"), "dark");
  assert.equal(b.data["qe-dashboard-theme"], "dark");
  assert.equal(b.history.replaced, "/p?x=1#sync");
});
test("kit: no hand-off leaves the address alone", () => {
  const b = browser({ store: { "qe-dashboard-theme": "light" } });
  b.run(KIT);
  assert.equal(b.run("QEKit.currentMode()"), "light");
  assert.equal(b.history.replaced, null);
});
test("kit: blocked storage falls back to system without throwing", () => {
  const b = browser({ blocked: true });
  b.run(KIT);
  assert.equal(b.run("QEKit.currentMode()"), "system");
});
test("kit: themed() carries the mode and keeps the query and fragment", () => {
  const b = browser();
  b.run(KIT);
  const out = new URL(b.run(`QEKit.themed("https://other.example/x/?y=2#h", "dark")`));
  assert.equal(out.searchParams.get("theme"), "dark");
  assert.equal(out.searchParams.get("y"), "2");
  assert.equal(out.hash, "#h");
  assert.equal(out.pathname, "/x/");
});

/* ---- kit.js: dates and freshness ---- */
test("kit: ages are whole UTC calendar days", () => {
  const b = browser();
  b.run(KIT);
  const now = Date.parse("2026-12-07T00:01:00Z");
  assert.equal(b.run(`QEKit.daysSince("2026-12-06T23:59:00Z", ${now})`), 1);
  assert.equal(b.run(`QEKit.daysSince("2026-12-07T00:00:30Z", ${now})`), 0);
  assert.equal(b.run(`QEKit.daysSince("not a date", ${now})`), null);
});
test("kit: freshness classes follow the dashboard's own thresholds", () => {
  const b = browser();
  b.run(KIT);
  const cls = (d, t) => b.run(`QEKit.freshnessClass(${d}, ${JSON.stringify(t)})`);
  const twiceDaily = { good_days: 1, warn_days: 3 };
  assert.deepEqual([0, 1, 2, 3, 4].map((d) => cls(d, twiceDaily)), ["good", "good", "warn", "warn", "crit"]);
  // No thresholds: the nightly rule from docs/conventions.md.
  assert.deepEqual([2, 3, 7, 8].map((d) => cls(d, undefined)), ["good", "warn", "warn", "crit"]);
  assert.deepEqual([2, 3, 7, 8].map((d) => cls(d, {})), ["good", "warn", "warn", "crit"]);
});
test("kit: the freshness badge and dateline", () => {
  const b = browser();
  b.run(KIT);
  const now = Date.parse("2026-12-07T12:00:00Z");
  const badge = b.run(`QEKit.freshness("2026-12-04T03:00:00Z", { good_days: 1, warn_days: 3 }, ${now})`);
  assert.match(badge, /class="freshness warn"/);
  assert.match(badge, /collected 3 days ago/);
  assert.match(b.run(`QEKit.freshness("garbage")`), /collection time unreadable/);
  const line = b.run(`QEKit.dateline({ generatedAt: "2026-12-07T03:17:00Z" })`);
  assert.match(line, /Data as of <b>2026-12-07<\/b>/);
  const fallback = b.run(`QEKit.freshness("2026-12-04T03:00:00Z", undefined, ${now})`);
  assert.match(fallback, /class="freshness warn"/);
  assert.match(fallback, /green up to 2, orange up to 7, red beyond/);
  assert.equal(b.run("QEKit.dateline()"), "Loading…");
});
test("kit: esc escapes markup and quotes", () => {
  const b = browser();
  b.run(KIT);
  assert.equal(b.run(`QEKit.esc("<a href=\\"x\\">'&'</a>")`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  assert.equal(b.run("QEKit.esc(null)"), "");
});
test("kit: the version matches every file's header", () => {
  const b = browser();
  b.run(KIT);
  const v = b.run("QEKit.VERSION");
  for (const f of ["kit.css", "kit.js", "theme-early.js", "_headers.base"]) {
    assert.match(read(f), new RegExp(`v${v.replace(/\./g, "\\.")}`), `${f} names kit v${v}`);
  }
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log(`ok    ${name}`); }
  catch (e) { failed++; console.log(`FAIL  ${name}\n      ${e.message.split("\n")[0]}`); }
}
console.log(`\n${tests.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
