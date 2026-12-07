# The dashboards build step

`assemble` turns a dashboard's repository into one directory, ready to deploy. It is a composite GitHub Action that lives beside the kit, so the kit it vendors is always the one from the same tag:

```yaml
- uses: QuantEcon/dashboards/assemble@kit-v1.1.0
```

It runs Node's standard library only, with nothing to install.

## What it does

1. **Validates the manifest first.** The dashboard's `qe.dashboard.json` is checked against [`kit/qe.dashboard.schema.json`](../kit/qe.dashboard.schema.json), plus two rules the schema cannot state: `generated_at` must be a time that exists (the schema's pattern accepts `2026-02-30T01:30:12Z`), and `warn_days` may not be less than `good_days`. It reports every problem at once, as one error annotation each, and writes nothing.
2. **Copies the site, then the data.** `site-dir` is copied as it is, and `data-dir` keeps its own name, so `data/` becomes `dist/data/`. `out-dir` is deleted and rebuilt on every run.
3. **Vendors the kit** (`kit.css`, `kit.js`, `theme-early.js`) into `dist/kit/` from this action's own checkout. A hub deploy can therefore never restyle a dashboard: it changes only when the dashboard moves its pinned tag.
4. **Publishes the manifest at the site root** as `dist/qe.dashboard.json`, where the hub reads a public dashboard's freshness.
5. **Writes `dist/_headers`** from [`kit/_headers.base`](../kit/_headers.base): a strict Content Security Policy, `nosniff` and a referrer policy. A public dashboard also gets a CORS rule letting the hub read its manifest. Workers' static assets apply the file; GitHub Pages ignores it.
6. **Reports the visibility in `deploy-cloudflare`'s terms.** `public` stays `public`, and `team` becomes `private`.

## Use

A dashboard's collect job, after it commits its data:

```yaml
      - uses: actions/checkout@v7
        with:
          ref: main
      - id: assemble
        uses: QuantEcon/dashboards/assemble@kit-v1.1.0
        with:
          allow-inline-scripts: 'true'   # until the pages' inline scripts move to files
      - uses: quantecon/actions/deploy-cloudflare@v0
        with:
          cloudflare-api-token: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          cloudflare-account-id: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          worker-name: dashboard-translations
          account-subdomain: quantecon
          visibility: ${{ steps.assemble.outputs.visibility }}
          build-dir: ${{ steps.assemble.outputs.out-dir }}
```

For a team dashboard, `deploy-cloudflare` also needs `team-domain: quantecon.cloudflareaccess.com`. It refuses a private site without it, and a public site with it.

Passing the manifest's own visibility through means a repository declares who may see its site in exactly one place.

### Where it runs: in the job that commits the data

A push made with `GITHUB_TOKEN` does not trigger other workflows. So when a collect job commits fresh data, no separate publish workflow wakes up to deploy it. The collecting job therefore assembles and deploys itself, in a second job that checks out `main` after the data commit, as above.

A dashboard's publish workflow runs the same two steps on a push that changes the site. Both paths then deploy the same way, and neither needs a token that can trigger the other.

## Inputs

| Input | Default | What |
|---|---|---|
| `site-dir` | `site` | The site's own files. Required, and must not be empty |
| `data-dir` | `data` | Copied under its own name. Empty to copy none; one that does not exist is skipped with a warning |
| `manifest` | `data/qe.dashboard.json` | The dashboard's manifest, as its collector writes it |
| `out-dir` | `dist` | Rebuilt on every run. It may not be the workspace or a directory above it, nor overlap `site-dir` or `data-dir`, with symlinks resolved |
| `kit` | `true` | `false` leaves the site to provide its own kit |
| `headers` | `true` | `false` writes no `_headers`. A site with its own `_headers` must set this |
| `allow-inline-scripts` | `false` | Adds `'unsafe-inline'` to `script-src`, for pages that still carry inline `<script>` blocks |
| `allow-inline-styles` | `false` | Adds `'unsafe-inline'` to `style-src`, for markup with `style=""` attributes |
| `hub-origin` | `https://dashboards.quantecon.org` | The origin allowed to read a public dashboard's manifest |

## Outputs

| Output | What |
|---|---|
| `out-dir` | The assembled site, for `deploy-cloudflare`'s `build-dir` |
| `visibility` | `public` or `private`, for `deploy-cloudflare`'s `visibility` |
| `slug` | The dashboard's slug, from its manifest |
| `kit-version` | The kit version vendored into the site |

## Tests

- **`node tests/test_assemble.mjs`** runs the script against a copy of [`tests/fixtures/dashboard`](../tests/fixtures/dashboard) for each case. It covers assembling, every refusal, header editing, the schema subset and the action's entry point.
- **The `test-assemble` workflow** runs the action itself through `uses: ./assemble` on the same fixture, and checks its outputs and files.

The manifest check implements only the JSON Schema keywords the manifest schema uses. A keyword it does not know is an error, so the schema cannot grow a rule the build step would silently skip.
