# QuantEcon Dashboards

The home of every QuantEcon dashboard: the directory at **[dashboards.quantecon.org](https://dashboards.quantecon.org)**, the shared kit the dashboards are built with, and the conventions they follow.

This repository holds no dashboard itself. Each dashboard is its own `dashboard-{name}` repository (today still named `status-*`) with its own collector, data, site and deploy, and this page links to it. [`PLAN.md`](PLAN.md) records the rulings and the phases, and [#1](https://github.com/QuantEcon/dashboards/issues/1) tracks the work. The repository was `QuantEcon/dashboard` until 2026-12-07, when it was renamed after QEP-3 v4 ([QuantEcon/qeps#59](https://github.com/QuantEcon/qeps/pull/59)) reserved the name `dashboards` for it. GitHub redirects the old name, and the custom domain kept the site's address.

## Layout

| Path | What |
|---|---|
| `dashboards.yml` | The directory: one entry per dashboard, and the only hand-kept list of them. Its rules are in the file's header |
| `schema/dashboards.schema.json` | The structural rules for `dashboards.yml`. `scripts/build.py` adds the cross-field ones |
| `scripts/build.py` | Validates `dashboards.yml` and assembles `dist/` (the site, the kit, and a generated `family.json`). `--check` validates only. Needs `pyyaml` and `jsonschema` |
| `site/` | The directory page: `index.html`, `hub.js` and `hub.css` |
| `kit/` | The shared kit, v1: tokens, masthead and tabs, the family bar, theme switch, freshness badge and dateline, tiles, tables and notices, the manifest schema and the CSP baseline. Dashboards vendor it at a pinned tag. [`kit/README.md`](kit/README.md) explains how, and `kit/demo.html` shows every component |
| `assemble/` | The build step, `uses: QuantEcon/dashboards/assemble@kit-v1.1.0`. It assembles a dashboard's site with the kit vendored from the same tag, its validated manifest and the kit's `_headers`. [`assemble/README.md`](assemble/README.md) explains it |
| `tests/` | `test_kit.mjs` and `test_assemble.mjs`, both run with Node and no dependencies, and the fixture dashboard the build step is tested on |
| `docs/conventions.md` | The rules every dashboard follows: names, data, visibility and freshness |
| `docs/reviews/` | The review the plan came from |
| `.github/workflows/publish.yml` | Validates every pull request that touches the hub; deploys to GitHub Pages on a push to `main` |

## Working on it

```bash
pip install pyyaml jsonschema
```

```bash
python3 scripts/build.py
```

```bash
node tests/test_kit.mjs
```

```bash
node tests/test_assemble.mjs
```

```bash
python3 -m http.server -d dist 8000
```

## Adding a dashboard

Add an entry to `dashboards.yml` by pull request. The `publish` check validates it, and the hub lists it on merge. The rest of the steps, including the dashboard's own Worker and access, are in [`docs/conventions.md`](docs/conventions.md#adding-a-dashboard).

## One-time owner setup

Steps 1 and 3–5 were done by 2026-12-07 ([#3](https://github.com/QuantEcon/dashboards/issues/3), step 5) and are kept here for the record. Two items are still open:

- **Step 2 is unconfirmed.** The domain verification cannot be seen from outside the organisation's settings, so check it under the organisation's *Pages* settings.
- **The repository's description**, under *About*, still reads "Curated status dashboards…" from before R3.

The steps:

1. **Make the repository public** (ruling R4). It holds only public-safe facts.
2. **Verify `quantecon.org` for GitHub Pages** in the organisation's settings, using a TXT record in Route53. Do this before the CNAME exists: without it, a CNAME pointing at GitHub Pages can be claimed by someone else's site.
3. **Settings → Pages → Source: GitHub Actions.** Then run `publish` (merge to `main`, or run it by hand).
4. **Add the CNAME in Route53:** `dashboards.quantecon.org` → `quantecon.github.io`.
5. **Settings → Pages → Custom domain:** `dashboards.quantecon.org`. Enforce HTTPS once the certificate is issued. An Actions deploy ignores a `CNAME` file, so the domain is set here.
