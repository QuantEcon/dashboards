// Tests for the build step: node tests/test_assemble.mjs (no dependencies).
// Each test assembles a copy of tests/fixtures/dashboard in a fresh temporary
// directory, the way the action does in a dashboard's workspace.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, parse } from "node:path";
import { fileURLToPath } from "node:url";
import { AssembleError, KIT_FILES, assemble, buildHeaders, isWithin, kitVersion, overlaps, validate, validateManifest } from "../assemble/assemble.mjs";

const FIXTURE = fileURLToPath(new URL("fixtures/dashboard", import.meta.url));
const SCRIPT = fileURLToPath(new URL("../assemble/assemble.mjs", import.meta.url));
const BASE = readFileSync(fileURLToPath(new URL("../kit/_headers.base", import.meta.url)), "utf8");
const GOOD = JSON.parse(readFileSync(join(FIXTURE, "data/qe.dashboard.json"), "utf8"));

const temps = [];
function workspace(edit = (m) => m) {
  const dir = mkdtempSync(join(tmpdir(), "assemble-"));
  temps.push(dir);
  cpSync(FIXTURE, dir, { recursive: true });
  writeFileSync(join(dir, "data/qe.dashboard.json"), JSON.stringify(edit(structuredClone(GOOD)), null, 2));
  return dir;
}
const read = (dir, p) => readFileSync(join(dir, p), "utf8");
const throwsAll = (fn, ...patterns) => {
  try { fn(); } catch (e) {
    assert.ok(e instanceof AssembleError, `expected AssembleError, got ${e}`);
    for (const p of patterns) assert.match(e.message, p);
    return e;
  }
  assert.fail("expected the build step to refuse");
};

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

/* ---- assembling ---- */
test("a public dashboard: site, data, kit, manifest and headers", () => {
  const ws = workspace();
  const r = assemble({ cwd: ws });
  assert.deepEqual([r.outDir, r.slug, r.visibility, r.kitVersion], ["dist", "fixture", "public", kitVersion()]);
  for (const p of ["index.html", "app.js", "data/latest.json", "data/qe.dashboard.json", "qe.dashboard.json", "_headers"]) {
    assert.ok(existsSync(join(ws, "dist", p)), `dist/${p}`);
  }
  for (const f of KIT_FILES) assert.equal(read(ws, `dist/kit/${f}`), readFileSync(fileURLToPath(new URL(`../kit/${f}`, import.meta.url)), "utf8"));
  assert.deepEqual(JSON.parse(read(ws, "dist/qe.dashboard.json")), GOOD);
  const h = read(ws, "dist/_headers");
  assert.match(h, /Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self';/);
  assert.match(h, /\n\/qe\.dashboard\.json\n  Access-Control-Allow-Origin: https:\/\/dashboards\.quantecon\.org\n$/);
  assert.equal(r.notes.length, 0);
});
test("a team dashboard maps to private and gets no CORS rule", () => {
  const ws = workspace((m) => ({ ...m, visibility: "team" }));
  const r = assemble({ cwd: ws });
  assert.equal(r.visibility, "private");
  assert.doesNotMatch(read(ws, "dist/_headers"), /Access-Control-Allow-Origin/);
});
test("the out-dir is rebuilt, not merged into", () => {
  const ws = workspace();
  assemble({ cwd: ws });
  writeFileSync(join(ws, "dist/stale.html"), "old");
  assemble({ cwd: ws });
  assert.ok(!existsSync(join(ws, "dist/stale.html")));
});
test("kit: false and headers: false leave those out", () => {
  const ws = workspace();
  assemble({ cwd: ws, kit: false, headers: false });
  assert.ok(!existsSync(join(ws, "dist/kit")));
  assert.ok(!existsSync(join(ws, "dist/_headers")));
  assert.ok(existsSync(join(ws, "dist/qe.dashboard.json")));
});
test("a missing data-dir is a warning, not a failure; an empty one is skipped", () => {
  const ws = workspace();
  const r = assemble({ cwd: ws, dataDir: "nowhere" });
  assert.equal(r.notes[0].level, "warning");
  assert.match(r.notes[0].message, /data-dir "nowhere" not found/);
  const r2 = assemble({ cwd: ws, dataDir: "" });
  assert.equal(r2.notes.length, 0);
  assert.ok(!existsSync(join(ws, "dist/data")));
});
test("a site without index.html is assembled with a warning", () => {
  const ws = workspace();
  rmSync(join(ws, "site/index.html"));
  assert.match(assemble({ cwd: ws }).notes.map((n) => n.message).join(" "), /no index\.html/);
});

/* ---- refusing, before anything is written ---- */
test("an invalid manifest names every problem and writes nothing", () => {
  const ws = workspace((m) => {
    delete m.title;
    return { ...m, visibility: "members", generated_at: "2026-12-07", extra: 1, freshness: { good_days: 7, warn_days: 14 } };
  });
  throwsAll(() => assemble({ cwd: ws }), /missing "title"/, /\/visibility: must be one of "public", "team"/,
    /\/generated_at: does not match/, /unexpected "extra"/);
  assert.ok(!existsSync(join(ws, "dist")));
});
test("a generated_at that is timestamp-shaped but not a real time is refused", () => {
  /* The schema's pattern passes all four; the calendar does not. */
  for (const t of ["2026-02-30T01:30:12Z", "2026-13-01T00:00:00Z", "2026-12-07T24:00:00Z", "2026-12-07T23:59:60Z"]) {
    const ws = workspace((m) => ({ ...m, generated_at: t }));
    throwsAll(() => assemble({ cwd: ws }), new RegExp(`/generated_at: ${t} is not a real time`));
    assert.ok(!existsSync(join(ws, "dist")), t);
  }
  for (const t of ["2028-02-29T23:59:59Z", "2026-12-07T01:30:12.250Z"]) {
    assert.deepEqual(validateManifest({ ...GOOD, generated_at: t }), [], t);
  }
});
test("warn_days below good_days is refused", () => {
  const ws = workspace((m) => ({ ...m, freshness: { good_days: 7, warn_days: 3 } }));
  throwsAll(() => assemble({ cwd: ws }), /warn_days is less than good_days/);
});
test("a missing or unparseable manifest is refused", () => {
  const ws = workspace();
  throwsAll(() => assemble({ cwd: ws, manifest: "data/none.json" }), /manifest "data\/none\.json" not found/);
  writeFileSync(join(ws, "data/qe.dashboard.json"), "{ not json");
  throwsAll(() => assemble({ cwd: ws }), /is not JSON/);
});
test("a manifest that is JSON but not an object, null included, is refused before anything is written", () => {
  const ws = workspace();
  for (const [txt, type] of [["null", "null"], ["[]", "array"], ['"x"', "string"], ["7", "integer"]]) {
    writeFileSync(join(ws, "data/qe.dashboard.json"), txt);
    throwsAll(() => assemble({ cwd: ws }), new RegExp(`manifest \\(root\\): expected object, got ${type}`));
  }
  assert.ok(!existsSync(join(ws, "dist")));
});
test("keys named like Object.prototype's are unexpected, not declared properties", () => {
  const txt = JSON.stringify({ ...GOOD, toString: 1, constructor: 1, freshness: { ...GOOD.freshness, hasOwnProperty: 1 } })
    .replace("{", '{"__proto__":{"x":1},');
  const errors = validateManifest(JSON.parse(txt));
  for (const k of ["__proto__", "toString", "constructor"]) assert.ok(errors.includes(`(root): unexpected "${k}"`), k);
  assert.ok(errors.includes('/freshness: unexpected "hasOwnProperty"'));
});
test("an out-dir that overlaps the workspace, site or data is refused", () => {
  const ws = workspace();
  for (const outDir of [".", "site", "site/dist", "data", ".."]) {
    throwsAll(() => assemble({ cwd: ws, outDir }), /out-dir .* overlaps/);
  }
  assert.ok(existsSync(join(ws, "site/index.html")) && existsSync(join(ws, "data/latest.json")));
});
test("the guard refuses every directory above the workspace, the filesystem root included", () => {
  /* On the guard alone: a regression here must never hand the root to rmSync. */
  const ws = workspace();
  const [site, data] = [join(ws, "site"), join(ws, "data")];
  for (const out of [parse(ws).root, dirname(ws), ws]) assert.ok(overlaps({ cwd: ws, site, data, out }), out);
  assert.ok(!overlaps({ cwd: ws, site, data, out: join(ws, "dist") }));
  assert.ok(isWithin(join(ws, "..dist"), ws), "a name that starts with .. is not the parent");
  assert.ok(!overlaps({ cwd: ws, site, data, out: join(ws, "..dist") }));
});
test("an out-dir that overlaps the site through a symlink is refused", () => {
  const ws = workspace();
  symlinkSync(join(ws, "site"), join(ws, "source"));
  throwsAll(() => assemble({ cwd: ws, siteDir: "source", outDir: "site" }), /out-dir .* overlaps/);
  symlinkSync(join(ws, "site"), join(ws, "linked"));
  for (const outDir of ["linked", "linked/dist"]) throwsAll(() => assemble({ cwd: ws, outDir }), /out-dir .* overlaps/);
  assert.ok(existsSync(join(ws, "site/index.html")));
});
test("a missing or empty site-dir is refused", () => {
  const ws = workspace();
  throwsAll(() => assemble({ cwd: ws, siteDir: "nowhere" }), /site-dir "nowhere" is not a directory/);
});
test("a site with its own _headers is refused unless headers is false", () => {
  const ws = workspace();
  writeFileSync(join(ws, "site/_headers"), "/*\n  X-Test: 1\n");
  throwsAll(() => assemble({ cwd: ws }), /has its own _headers/);
  assemble({ cwd: ws, headers: false });
  assert.equal(read(ws, "dist/_headers"), "/*\n  X-Test: 1\n");
});

/* ---- headers ---- */
test("the inline relaxations add 'unsafe-inline' to exactly their directive", () => {
  const h = buildHeaders(BASE, { visibility: "team", inlineScripts: true, inlineStyles: true });
  assert.match(h, /script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';/);
  const s = buildHeaders(BASE, { visibility: "team", inlineScripts: true });
  assert.match(s, /script-src 'self' 'unsafe-inline'; style-src 'self';/);
  assert.equal(buildHeaders(BASE, { visibility: "team" }), BASE);
});
test("only the policy line is relaxed, never a comment that quotes a directive", () => {
  const base = "# keep script-src 'self'; as it is\n/*\n  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'\n";
  const h = buildHeaders(base, { visibility: "team", inlineScripts: true });
  assert.match(h, /^# keep script-src 'self'; as it is$/m);
  assert.match(h, /Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline';/);
});

/* ---- the schema subset ---- */
test("the validator refuses a schema keyword it does not implement", () => {
  assert.throws(() => validate({ type: "object", patternProperties: {} }, {}), /schema keyword "patternProperties"/);
});
test("the validator agrees with the schema on the fixture and on type errors", () => {
  assert.deepEqual(validateManifest(GOOD), []);
  assert.deepEqual(validateManifest({ ...GOOD, schema_version: 2 }), ["/schema_version: must be 1"]);
  assert.deepEqual(validateManifest({ ...GOOD, freshness: { good_days: 1.5, warn_days: 3 } }), ["/freshness/good_days: expected integer, got number"]);
  assert.deepEqual(validateManifest([]), ["(root): expected object, got array"]);
});

/* ---- the action's entry point ---- */
test("main() reads the action's environment and writes its outputs", () => {
  const ws = workspace((m) => ({ ...m, visibility: "team" }));
  const out = join(ws, "outputs.txt");
  writeFileSync(out, "");
  const run = spawnSync(process.execPath, [SCRIPT], {
    cwd: ws, encoding: "utf8",
    env: { ...process.env, GITHUB_OUTPUT: out, ASSEMBLE_OUT_DIR: "public", ASSEMBLE_ALLOW_INLINE_SCRIPTS: "true" },
  });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.equal(read(ws, "outputs.txt"), `out-dir=public\nslug=fixture\nvisibility=private\nkit-version=${kitVersion()}\n`);
  assert.match(read(ws, "public/_headers"), /script-src 'self' 'unsafe-inline'/);
});
test("main() fails with one ::error:: per problem and a non-zero status", () => {
  const ws = workspace((m) => ({ ...m, visibility: "members", slug: "Bad Slug" }));
  const run = spawnSync(process.execPath, [SCRIPT], { cwd: ws, encoding: "utf8", env: { ...process.env, GITHUB_OUTPUT: "" } });
  assert.equal(run.status, 1);
  assert.equal(run.stdout.match(/^::error::/gm).length, 2, run.stdout);
});
test("main() refuses a flag that is not true or false", () => {
  const ws = workspace();
  const run = spawnSync(process.execPath, [SCRIPT], { cwd: ws, encoding: "utf8", env: { ...process.env, ASSEMBLE_KIT: "yes" } });
  assert.equal(run.status, 1);
  assert.match(run.stdout, /::error::kit must be true or false, not "yes"/);
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log(`ok    ${name}`); }
  catch (e) { failed++; console.log(`FAIL  ${name}\n      ${String(e.message).split("\n")[0]}`); }
}
for (const t of temps) rmSync(t, { recursive: true, force: true });
console.log(`\n${tests.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
