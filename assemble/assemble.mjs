#!/usr/bin/env node
/* QuantEcon dashboards build step: assemble a dashboard's deployable site.
 *
 * Run by assemble/action.yml (uses: QuantEcon/dashboards/assemble@kit-vX.Y.Z),
 * which passes its inputs as ASSEMBLE_* environment variables. It:
 *
 *   1. validates the dashboard's qe.dashboard.json against the kit's own
 *      manifest schema (kit/qe.dashboard.schema.json), before touching anything;
 *   2. copies the site, and the data directory if there is one, into out-dir;
 *   3. vendors the kit from this same checkout into out-dir/kit/, so the kit's
 *      version is the build step's tag and nothing is fetched;
 *   4. writes the manifest to out-dir/qe.dashboard.json, the address the hub reads;
 *   5. writes out-dir/_headers from kit/_headers.base, adding a CORS rule on the
 *      manifest for a public dashboard;
 *   6. reports the visibility in deploy-cloudflare's terms (team -> private).
 *
 * No dependencies: Node's standard library only. The exported functions are
 * what tests/test_assemble.mjs exercises.
 */
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const KIT_DIR = resolve(HERE, "..", "kit");
export const KIT_FILES = ["kit.css", "kit.js", "theme-early.js"];
export const HUB_ORIGIN = "https://dashboards.quantecon.org";

export class AssembleError extends Error {}

/* ---- a JSON Schema subset ----
   The manifest schema uses only the keywords below. Any other keyword is an
   error rather than a rule silently skipped, so the schema cannot grow a
   constraint this validator would not enforce. `format` is an annotation here:
   the schema's `pattern` carries the date-time shape, and validateManifest
   checks that the time exists. */
const KEYWORDS = new Set([
  "$schema", "$id", "title", "description", "format",
  "type", "const", "enum", "pattern", "minLength", "maxLength", "minimum",
  "required", "properties", "additionalProperties",
]);
const typeOf = (v) => (v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v);

export function validate(schema, value, path = "") {
  for (const k of Object.keys(schema)) {
    if (!KEYWORDS.has(k)) throw new AssembleError(`schema keyword "${k}" at ${path || "(root)"} is not supported by the build step`);
  }
  const at = path || "(root)";
  const errors = [];
  if (schema.type) {
    const actual = typeOf(value);
    if (!(schema.type === actual || (schema.type === "number" && actual === "integer"))) {
      return [`${at}: expected ${schema.type}, got ${actual}`];
    }
  }
  if (Object.hasOwn(schema, "const") && value !== schema.const) errors.push(`${at}: must be ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) {
    errors.push(`${at}: must be one of ${schema.enum.map((e) => JSON.stringify(e)).join(", ")}`);
  }
  if (typeof value === "string") {
    if (Object.hasOwn(schema, "minLength") && [...value].length < schema.minLength) errors.push(`${at}: shorter than ${schema.minLength} characters`);
    if (Object.hasOwn(schema, "maxLength") && [...value].length > schema.maxLength) errors.push(`${at}: longer than ${schema.maxLength} characters`);
    if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) errors.push(`${at}: does not match ${schema.pattern}`);
  }
  if (typeof value === "number" && Object.hasOwn(schema, "minimum") && value < schema.minimum) errors.push(`${at}: less than ${schema.minimum}`);
  if (typeOf(value) === "object") {
    /* Own properties only: with `in`, a key such as "toString" or "__proto__"
       would find Object.prototype's and pass as a declared property. */
    for (const r of schema.required || []) if (!Object.hasOwn(value, r)) errors.push(`${at}: missing "${r}"`);
    const props = schema.properties || {};
    for (const [k, v] of Object.entries(value)) {
      if (Object.hasOwn(props, k)) errors.push(...validate(props[k], v, `${path}/${k}`));
      else if (schema.additionalProperties === false) errors.push(`${at}: unexpected "${k}"`);
    }
  }
  return errors;
}

/* generated_at names a time that exists. The schema's pattern fixes only the
   shape, and Date.parse rolls 2026-02-30 over to 2 March, so the fields are
   rebuilt in UTC and must come back unchanged. That refuses a day, month, hour,
   minute or second out of range (24:00:00 and 23:59:60 included). */
export function isRealTime(t) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/.exec(t);
  if (!m) return false;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
  const dt = new Date(0);
  dt.setUTCFullYear(y, mo - 1, d);
  dt.setUTCHours(h, mi, s, 0);
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
    && dt.getUTCHours() === h && dt.getUTCMinutes() === mi && dt.getUTCSeconds() === s;
}

/* The schema's rules, plus the two it cannot state: generated_at is a real
   time, and the warning threshold comes after the good one. */
export function validateManifest(manifest, schema = JSON.parse(readFileSync(join(KIT_DIR, "qe.dashboard.schema.json"), "utf8"))) {
  const errors = validate(schema, manifest);
  if (errors.length) return errors;
  if (!isRealTime(manifest.generated_at)) errors.push(`/generated_at: ${manifest.generated_at} is not a real time`);
  const f = manifest.freshness;
  if (f.warn_days < f.good_days) errors.push("/freshness: warn_days is less than good_days");
  return errors;
}

/* _headers from the kit's baseline. The two relaxations are for a dashboard
   whose pages still carry inline scripts or style="" attributes; the CORS rule
   lets the hub read a public dashboard's manifest. */
export function buildHeaders(base, { visibility, inlineScripts = false, inlineStyles = false, hubOrigin = HUB_ORIGIN }) {
  const lines = base.split("\n");
  const csp = lines.findIndex((l) => /^\s+Content-Security-Policy:/.test(l));
  if (csp < 0) throw new AssembleError("kit/_headers.base has no Content-Security-Policy line");
  /* Only the policy line is edited, so a comment that quotes a directive is
     never the thing that changes. */
  const relax = (directive) => {
    const plain = `${directive} 'self';`;
    if (!lines[csp].includes(plain)) throw new AssembleError(`kit/_headers.base's policy has no "${plain}" to relax`);
    lines[csp] = lines[csp].replace(plain, `${directive} 'self' 'unsafe-inline';`);
  };
  if (inlineScripts) relax("script-src");
  if (inlineStyles) relax("style-src");
  let out = lines.join("\n");
  if (visibility === "public") {
    out = out.replace(/\n*$/, "\n") + `\n/qe.dashboard.json\n  Access-Control-Allow-Origin: ${hubOrigin}\n`;
  }
  return out;
}

export function kitVersion(kitDir = KIT_DIR) {
  const m = readFileSync(join(kitDir, "kit.js"), "utf8").match(/const VERSION = "([0-9]+\.[0-9]+\.[0-9]+)"/);
  if (!m) throw new AssembleError("kit/kit.js declares no VERSION");
  return m[1];
}

/* child is parent or inside it. relative() rather than a prefix test, which
   misses everything under the filesystem root ("/" + sep is "//"). */
export function isWithin(child, parent) {
  const rel = relative(parent, child);
  return rel === "" || (rel !== ".." && !rel.startsWith(".." + sep) && !isAbsolute(rel));
}

/* The path with every symlink resolved, through the deepest part of it that
   exists, so a link cannot make two directories look apart. */
function physical(p) {
  const rest = [];
  let at = p;
  while (!existsSync(at) && dirname(at) !== at) {
    rest.unshift(basename(at));
    at = dirname(at);
  }
  return join(realpathSync(at), ...rest);
}

/* out-dir is deleted and rebuilt, so it must not be the workspace, an
   ancestor of it, or overlap the site or the data, compared as physical paths. */
export function overlaps({ cwd, site, data, out }) {
  const [w, s, d, o] = [cwd, site, data, out].map((p) => p && physical(p));
  return isWithin(w, o) || isWithin(s, o) || isWithin(o, s) || Boolean(d && (isWithin(d, o) || isWithin(o, d)));
}

/* assemble({ siteDir, dataDir, manifest, outDir, ... }) — paths relative to cwd.
   Returns { outDir, slug, visibility, kitVersion, notes }; throws AssembleError
   with every problem it found before writing anything. */
export function assemble({
  siteDir = "site", dataDir = "data", manifest = "data/qe.dashboard.json", outDir = "dist",
  kit = true, headers = true, inlineScripts = false, inlineStyles = false, hubOrigin = HUB_ORIGIN,
  cwd = process.cwd(),
} = {}) {
  const notes = [];
  const site = resolve(cwd, siteDir);
  const out = resolve(cwd, outDir);
  const data = dataDir ? resolve(cwd, dataDir) : null;
  const manifestPath = resolve(cwd, manifest);
  const problems = [];

  if (!existsSync(site) || !statSync(site).isDirectory()) problems.push(`site-dir "${siteDir}" is not a directory`);
  else if (!readdirSync(site).length) problems.push(`site-dir "${siteDir}" is empty`);
  if (overlaps({ cwd: resolve(cwd), site, data, out })) {
    problems.push(`out-dir "${outDir}" overlaps the workspace, the site or the data (symlinks resolved); it is deleted and rebuilt, so it must be a directory of its own`);
  }
  if (!/^https:\/\/[a-z0-9.-]+$/.test(hubOrigin)) problems.push(`hub-origin "${hubOrigin}" is not an https origin`);

  let doc;
  if (!existsSync(manifestPath)) {
    problems.push(`manifest "${manifest}" not found: the dashboard's collector writes qe.dashboard.json (kit/qe.dashboard.schema.json)`);
  } else {
    /* A flag, not a sentinel value: the file may hold any JSON value, null included. */
    let parsed = false;
    try { doc = JSON.parse(readFileSync(manifestPath, "utf8")); parsed = true; } catch (e) { problems.push(`manifest "${manifest}" is not JSON: ${e.message}`); }
    if (parsed) problems.push(...validateManifest(doc).map((m) => `manifest ${m}`));
  }
  if (headers && existsSync(site) && existsSync(join(site, "_headers"))) {
    problems.push(`site-dir has its own _headers; set headers: false to keep it, or remove it to use the kit's baseline`);
  }
  if (problems.length) throw new AssembleError(problems.join("\n"));

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(site, out, { recursive: true });
  if (data) {
    if (existsSync(data)) cpSync(data, join(out, basename(data)), { recursive: true });
    else notes.push({ level: "warning", message: `data-dir "${dataDir}" not found; the site is assembled without it` });
  }
  if (!existsSync(join(out, "index.html"))) notes.push({ level: "warning", message: "the assembled site has no index.html, so its root will answer 404" });

  const version = kitVersion();
  if (kit) {
    if (existsSync(join(site, "kit"))) notes.push({ level: "notice", message: "site-dir has its own kit/; the vendored kit replaces its files of the same name" });
    mkdirSync(join(out, "kit"), { recursive: true });
    for (const f of KIT_FILES) cpSync(join(KIT_DIR, f), join(out, "kit", f));
  }
  writeFileSync(join(out, "qe.dashboard.json"), JSON.stringify(doc, null, 2) + "\n");
  if (headers) {
    const base = readFileSync(join(KIT_DIR, "_headers.base"), "utf8");
    writeFileSync(join(out, "_headers"), buildHeaders(base, { visibility: doc.visibility, inlineScripts, inlineStyles, hubOrigin }));
  }
  return {
    outDir: relative(cwd, out) || ".",
    slug: doc.slug,
    visibility: doc.visibility === "team" ? "private" : "public",
    kitVersion: version,
    notes,
  };
}

/* ---- the action's entry point ---- */
function flag(name, fallback) {
  const v = (process.env[name] ?? "").trim();
  if (v === "") return fallback;
  if (v === "true" || v === "false") return v === "true";
  throw new AssembleError(`${name.replace(/^ASSEMBLE_/, "").toLowerCase().replace(/_/g, "-")} must be true or false, not "${v}"`);
}

export function main(env = process.env) {
  const cmd = (level, message) => console.log(`::${level}::${String(message).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A")}`);
  try {
    const result = assemble({
      siteDir: env.ASSEMBLE_SITE_DIR || "site",
      dataDir: env.ASSEMBLE_DATA_DIR ?? "data",
      manifest: env.ASSEMBLE_MANIFEST || "data/qe.dashboard.json",
      outDir: env.ASSEMBLE_OUT_DIR || "dist",
      kit: flag("ASSEMBLE_KIT", true),
      headers: flag("ASSEMBLE_HEADERS", true),
      inlineScripts: flag("ASSEMBLE_ALLOW_INLINE_SCRIPTS", false),
      inlineStyles: flag("ASSEMBLE_ALLOW_INLINE_STYLES", false),
      hubOrigin: env.ASSEMBLE_HUB_ORIGIN || HUB_ORIGIN,
    });
    for (const n of result.notes) cmd(n.level, n.message);
    const outputs = { "out-dir": result.outDir, slug: result.slug, visibility: result.visibility, "kit-version": result.kitVersion };
    if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, Object.entries(outputs).map(([k, v]) => `${k}=${v}\n`).join(""));
    console.log(`Assembled ${result.slug} into ${result.outDir}/ with kit v${result.kitVersion} (visibility: ${result.visibility}).`);
    return 0;
  } catch (e) {
    if (!(e instanceof AssembleError)) throw e;
    for (const line of e.message.split("\n")) cmd("error", line);
    return 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main());
