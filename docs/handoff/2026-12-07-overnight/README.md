# Overnight handoff, 2026-12-07

Changes prepared for repositories this session could read but not push to: patches for **status-translations** and **QuantEcon.manual**, and the link inventory for QuantEcon/status-projects#209. Each patch is a commit made with `git format-patch`, so `git am` applies it with its message intact.

| Folder | What | When to apply |
|---|---|---|
| [`status-translations/`](status-translations/) | Three commits: the manifest, the kit, and the Projects page (R9) | 0001 now; 0002 once `kit-v1.1.0` is tagged; 0003 before QuantEcon/status-projects#209 |
| [`quantecon-manual/`](quantecon-manual/) | Two commits: the Dashboards page points to the hub; the repository-types page takes QEP-3 v4's `dashboard-*` type | Any time |
| [`link-inventory.md`](link-inventory.md) | Every public reference to `quantecon.github.io/status-projects`, with what to do with it | At QuantEcon/status-projects#209 |
| [`screenshots/`](screenshots/) | status-translations before and after | — |

## status-translations

All three patches apply cleanly to `main` at `aa358ff` (data: collection 2026-12-07).

```bash
git am docs/handoff/2026-12-07-overnight/status-translations/0001-*.patch
```

Run each `git am` from a status-translations checkout, with the path to this folder in place of `docs/handoff/2026-12-07-overnight/`.

### 0001: the manifest

`collector/collect.py` writes `data/qe.dashboard.json` on every run: slug `translations`, `visibility: public`, thresholds 7 and 14 days, stamped with the run's start as a full UTC timestamp. `latest.json`'s `generated_at` stays a date. The manifest passes the build step's schema check.

**No prerequisites.** After it merges, run `collect` by dispatch once, so the manifest exists before 0002 needs it. Then the hub's `dashboards.yml` can set `manifest: https://quantecon.github.io/status-translations/data/qe.dashboard.json` for `translations`, and the hub shows its freshness.

### 0002: the kit

The pages load the kit, and `app.js` draws the masthead, tabs, theme switch and freshness badge through `QEKit`. That adds the family bar. All three deploy jobs (in `publish.yml`, `collect.yml` and the monthly `textstrata.yml`) replace their `cp` commands with the build step, `QuantEcon/dashboards/assemble@kit-v1.1.0`, which vendors the kit into the site. Each job deploys the whole site, so one left on `cp` would publish pages that cannot find `QEKit`.

**Prerequisites:**
- QuantEcon/dashboards#11 is merged and the tag `kit-v1.1.0` is pushed. The build step does not exist at any tag before that, so all three deploy jobs would fail.
- `data/qe.dashboard.json` exists on `main` (0001, then one collection). The build step refuses to run without it.

**What a reader sees: nothing new but the family bar.** Kit v1 took its base styles from the projects dashboard where the two sites differed, and five of those differences show on this site: tabular figures throughout, underlined links in prose, table headings that do not wrap, a border on badges, and the `<code>` font. On a narrow screen the tabs also wrap differently. The patch adds one commented block to `style.css` that puts this site's rules back. With it, all four pages render **pixel-identical** to today in both themes, at 1280px and at 390px, apart from the family bar. That was checked with the bar hidden, against today's site, in Chromium.

**Decision for you:** keep that block, which preserves the site's look, or delete it to take the family's look. Either is a one-block change. The kit README's claim that adopting the kit "changes nothing a reader would notice except the family bar" holds only with the block.

Also checked on the assembled site:
- A theme saved under the old `st-theme` key carries over to `qe-dashboard-theme` on the first visit.
- The switch cycles through its three states.
- `?theme=light` is applied and then removed from the address.
- The family bar marks *Translation progress* as current.
- No console errors.

The build step allows inline scripts and `style=""` attributes in the Content Security Policy it writes, because the pages still carry inline `<script>` blocks and the meters set their widths inline. That policy matters only on a Worker, since Pages ignores `_headers`.

| Before | After |
|---|---|
| ![Overview before](screenshots/before-index-light.jpg) | ![Overview after](screenshots/after-index-light.jpg) |

More views: [dark](screenshots/after-index-dark.jpg), [phone](screenshots/after-index-phone.jpg).

### 0003: the Projects page (R9)

The page stops fetching `https://quantecon.github.io/status-projects/data/latest.json` and shows a card linking to `https://dashboards.quantecon.org/#projects`. The link carries the reader's theme, and the README's two links to the old address move to the hub. The card's styles stay, ready for the live list's return with QuantEcon/status-projects#208.

**Apply after 0002**, since the card uses `QEKit.themed`, and **before QuantEcon/status-projects#209 disables Pages**. Otherwise the page's fetch fails on every view.

[Screenshot](screenshots/after-r9-projects-light.jpg)

## QuantEcon.manual

Both patches apply to `main` at `91a8faa`. `jb build manual` finishes with the same three warnings before and after.

- **0001, `stats/dashboards.md`.** The page drops its own table and points to the hub. It explains where things live, what a dashboard is (visibility, freshness, history), and how to add one through `dashboards.yml`. It also drops the paragraph about the retired private `QuantEcon/dashboard` repository.
- **0002, `styleguide/repos.md`.** `status-{domain}` becomes `dashboard-{domain}` throughout. The page says existing `status-*` repositories keep their names until each is renamed. It adds the manifest and the kit to the anatomy, and replaces the reserved name `dashboard` with `dashboards`. The page's other types (`workflow-*`, the dotted `audit.` form) also differ from QEP-3 v4, but those differences are outside this change and left alone.

## The link inventory

[`link-inventory.md`](link-inventory.md) lists the **public** references only, because this repository is public. The search found 144 files in 15 repositories. Ten of the files are public or published, and the inventory covers all ten. One public file reads the old site at runtime, the one 0003 fixes.
