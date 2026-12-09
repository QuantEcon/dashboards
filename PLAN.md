# PLAN: the QuantEcon dashboards family

This plan implements the rulings of 2026-11-30 (@mmcky). They were made on the review in [`docs/reviews/2026-11-30-dashboards-family.md`](docs/reviews/2026-11-30-dashboards-family.md). **This file is the authoritative plan; where the review disagrees, this file wins.** In particular, the review's single-hostname path routing (`/team/*` on one origin) and its custom-domain prerequisite are superseded by rulings R6 to R8.

> **Process.** Each phase is reviewed with @mmcky before any of it is built, and each phase ends with something running. Steps marked **owner** need someone with Cloudflare, AWS (Route53) or GitHub organisation admin rights. The others can be done by pull request.

## Rulings (2026-11-30)

| # | Question | Ruling |
|---|---|---|
| R1 | Hub name and address | `QuantEcon/dashboard` is renamed to **`QuantEcon/dashboards`**, served at **`dashboards.quantecon.org`** |
| R2 | Family prefix | **`dashboard-{domain}`** (`dashboard-projects`, `dashboard-translations`, `dashboard-lectures`), through a QEP-3 amendment. Each repository is renamed in its own tracker once the amendment lands, as QEP-3's migration policy requires |
| R3 | Hub scope | **Thin.** Directory, shared kit and conventions only. Every dashboard, heavy ones included, lives in its own `dashboard-*` repository with its own secrets and deploys |
| R4 | Hub visibility | **Public.** It holds only public-safe facts: names and one-line summaries, including those of team-only dashboards |
| R5 | Visibility model | **The repository declares it, and Cloudflare Access enforces it per Worker.** No page decides who sees it, as ruling H1 in `status-projects` requires. The gated audience is called **team**: the GitHub team `dashboards`, a few named people, not the organisation's member list |
| R6 | Hosting | The **hub is on GitHub Pages** with the custom domain. **Every `dashboard-*` repository deploys its own Worker** on `quantecon.workers.dev`, and the hub links to them. A custom domain for the dashboards themselves (path routing or URL masking) is **left to infrastructure** (`QuantEcon/infrastructure#19`) and is not part of this plan |
| R7 | Worker names | **Worker name = repository name**: `dashboard-projects.quantecon.workers.dev`. A second profile built from the same repository, such as `#208`'s public export of the projects dashboard, takes a suffix that is decided when that work is picked up |
| R8 | Team dashboards on the public hub | **Listed, each with a lock** and the line "Team only: sign in with GitHub; needs the QuantEcon `dashboards` team". A visitor without access gets a GitHub sign-in followed by an Access refusal, not a 404, so the hub says so before they click |
| R9 | `status-translations`' Projects page at `status-projects#209` | It becomes a **link** to the projects dashboard's hub entry at the cut-over. **`#208`'s first public export** later restores the live list |
| R10 | Priority | The `dashboards-home` registry row moves to **proposed · next**, run beside `status-projects#23`. It does not take a focus slot |
| R11 | Where `#107` deploys | To a **new Worker, `dashboard-projects`**. The cut-over's single link sweep then points at the final URL, and `status-projects-members` is deleted afterwards |

## Architecture

```
dashboards.quantecon.org             QuantEcon/dashboards · GitHub Pages · public
│  directory: one card per dashboard, built from dashboards.yml,
│  with live freshness read from each public dashboard's qe.dashboard.json
│
├─→ dashboard-translations.quantecon.workers.dev   public     QuantEcon/dashboard-translations
├─→ dashboard-projects.quantecon.workers.dev       team, 🔒   QuantEcon/dashboard-projects
├─→ dashboard-lectures.quantecon.workers.dev       public     QuantEcon/dashboard-lectures   (later)
└─→ quantecon.github.io/data-lectures/             public     adjacent: listed, not a family member
```

- **Each dashboard is its own origin.** None can read another's data, and the cross-dashboard leak risk from a shared origin, raised in the review, does not arise.
- **Team Workers** are gated as a whole. On the Worker's Access tab, "All traffic" is protected by the policy `QuantEcon Dashboards`: GitHub organisation `QuantEcon`, team `dashboards`. `status-projects#35` proved this route. The refusal message (`infrastructure#18`) serves every team dashboard.
- **Public Workers** have no Access application. `deploy-cloudflare` proves both cases on every deploy (`visibility: public` or `private`).
- **The hub never fetches anything from a team dashboard.** It shows a lock instead of freshness.

### Contracts

**`dashboards.yml`** (in the hub) is the directory registry and the only hand-kept list of dashboards. It is validated against `schema/dashboards.schema.json` and published as `family.json`.

| Field | Meaning |
|---|---|
| `slug` | stable identifier and anchor on the hub page (`#projects`) |
| `title`, `summary` | display name and one public sentence |
| `repo` | `QuantEcon/dashboard-projects` |
| `url` | where the dashboard is served |
| `visibility` | `public` or `team` |
| `family` | `true` for a `dashboard-*` member; `false` for adjacent dashboards such as `data-lectures` |
| `owner`, `programme` | the lead, and the `status-projects` programme slug |
| `cadence` | for example "twice daily, and on registry merges" |
| `manifest` | the URL of the dashboard's `qe.dashboard.json`; public dashboards only |

**`qe.dashboard.json`** sits at each dashboard's site root and is written by its collector on every run. It follows the `qe.*.json` convention from `status-lectures`' PLAN.

```jsonc
{
  "schema_version": 1,
  "slug": "translations",
  "title": "Translation progress",
  "repo": "QuantEcon/dashboard-translations",
  "visibility": "public",                     // public | team — the repository's declaration (R5)
  "generated_at": "2026-11-30T03:17:00Z",
  "freshness": { "good_days": 2, "warn_days": 7 }    // set by cadence: nightly 2 / 7, twice daily 1 / 3
}
```

For a public dashboard, the Worker serves the manifest with `Access-Control-Allow-Origin: https://dashboards.quantecon.org`, set through the static-assets `_headers` file. That lets the hub read the dashboard's freshness without copying any of its numbers.

## Shared building blocks

Extract only what two members already do (the review's "rule of two"). Collectors, data schemas, page layouts and governance stay with each dashboard.

1. **The kit.** It lives in the hub's `kit/` folder and is tagged `kit-vX.Y.Z`. It is vendored into each build at a pinned tag, never loaded from the hub at runtime, so a hub deploy cannot restyle or break a dashboard.
   - `kit.css` holds the tokens (light and dark), base typography, the chip and table vocabulary, the freshness badge and the lock marker. It is taken from `status-projects/site/style.css`, which has the newer accessibility pass. Domain styles (stage ramp, health dots, coverage cells) stay in their own sites.
   - `kit.js` covers:
     - the three-state theme switch, with one key, `qe-dashboard-theme`;
     - a `?theme=` hand-off on family links, so a reader's explicit theme choice follows them across origins;
     - the family header, fetched at runtime from `https://dashboards.quantecon.org/family.json`, which falls back to a single "All dashboards" link if the fetch fails;
     - the dateline and freshness badge, with thresholds read from the manifest;
     - the footer, tooltip, `esc` and date helpers.
   - `_headers.base` holds the baseline CSP: `default-src 'self'; connect-src 'self' https://dashboards.quantecon.org`. There are no third-party scripts or fonts, so `status-projects`' `architecture.html` drops its Google Fonts load.
2. **The manifest schema**, `kit/qe.dashboard.schema.json`.
3. **The build step, `assemble/`**, a composite action in this repository beside the kit, used as `uses: QuantEcon/dashboards/assemble@kit-vX.Y.Z`. It ships under the kit's own tag, so the kit it vendors always matches. (It was first planned as `assemble-dashboard` in `QuantEcon/actions`. The owner ruled on 2026-12-07 that it lives here.) It:
   - validates `qe.dashboard.json` against the kit's schema before writing anything;
   - copies `site/` and `data/` into `dist/`;
   - vendors the kit from its own checkout;
   - writes the manifest at the site root, and `_headers` (the CSP baseline, plus CORS on the manifest for public dashboards);
   - outputs `visibility` mapped to `deploy-cloudflare`'s vocabulary (`team` becomes `private`), so a workflow passes the repository's own declaration straight through.

   Its README also writes down once the collect → commit → deploy seam: a `GITHUB_TOKEN` push triggers no workflow, so the collecting job deploys itself. Both dashboards carry hand-kept copies of that today.
4. **`deploy-cloudflare`** is used as it is (v0.12.0 or later). It needs no change for `workers.dev`.
5. **Later, not now:** `template-dashboard` (a QEP-3 `template-*` repository), once three members share the kit; and a public-export guard step taken from `status-projects#104`, when `#208` needs it.

---

## Phases

Phases 1, 2 and 4 can run at the same time. Phase 3 needs the hub (phase 2), and its last step needs `#107` (phase 4). Phase 5's renames need the amendment (phase 1).

### Phase 0: record the rulings

- [x] 0.1 This PLAN and the review, on this repository's working branch, then merged (done 2026-12-07 as #7).
- [x] 0.2 Rewrite `QuantEcon/dashboard#1` as this project's tracker (done 2026-11-30: typed `Project`, stamped, with #2–#6 as sub-issues and four blocked-by edges):
  - goal, plan table and gates from this file;
  - a `## Where we stand (verified 2026-MM-DD)` stamp;
  - the `Project` issue type;
  - phases 1 to 5 as native sub-issues in order, with blocked-by edges matching the dependencies above.
- [x] 0.3 A `status-projects` PR for the `dashboards-home` row (opened 2026-11-30 as QuantEcon/status-projects#261 and merged 2026-12-07; the row moved on to `active` the same day in QuantEcon/status-projects#267):
  - `idea` → `proposed`, `priority: next`, `stage_since: 2026-11-30`;
  - `tracker: QuantEcon/dashboard#1`;
  - summary and deliverables rewritten to match R3 and R6, dropping "visibility by visitor";
  - fix `NEXT-STEPS.md`'s bullet on the dashboard's address.
- [x] 0.4 Post the rulings as dated comments where they change a plan (done 2026-11-30):
  - `status-projects#23`, `#107` (R11), `#209` (R9 and the link target) and `#208` (R7, R9);
  - `#29`, which gets the kit and the theme key;
  - `dashboard#1`, which records that the 2026-09-08 directory ruling on `status-projects#2` is superseded by the hub.

**Done when** the tracker, the registry and the affected issues all say what this file says.

### Phase 1: the QEP-3 amendment

The amendment gates the renames only. Nothing else waits on it. It is open as a draft, [QuantEcon/qeps#59](https://github.com/QuantEcon/qeps/pull/59) (2026-12-07). This plan names it by that PR rather than by a version: it was planned as v2, and other QEP-3 amendments merged first twice, so it is now v4.

- [x] 1.1 Open a PR on `QuantEcon/qeps` against `qep-0003-repository-naming-and-types.md`, with the subject `QEP-3 v4: dashboard- type and dashboards singleton` (the number moves if another QEP-3 amendment lands first). It makes these changes:
  - **Type registry:** replace the `status-{domain}` row with `dashboard-{domain}`. Meaning: "machine-updated dashboard of facts about a domain: collector + versioned data + static site". Visibility: either. Lifecycle: domain-scoped, outliving any project. How a dashboard declares its audience stays with rulings R5–R7, not in QEP-3: it is a hosting rule, not a naming one.
  - **Operations introduction and boundary rules:** `status-*` measures → `dashboard-*` measures, in the numbers-versus-narrative rule and the machines-versus-rubric rule. The promise is unchanged: re-run the collector and get the same number, and adjudicated numbers stay in `compliance-*`. Adjudicated numbers never appear on a `dashboard-*` site.
  - **Examples:** `status-translations` → `dashboard-translations` in grammar rules 2 and 5.
  - **Reserved names:** `dashboard` → `dashboards`.
  - **New sentence:** shared dashboard tooling never takes the `dashboard-` prefix. The hub is `dashboards`, the starter is `template-dashboard`, and the actions live in `QuantEcon/actions`.
  - **Declared facts:** facts a person declares, such as the list of what is measured, may sit beside the numbers as configuration changed only by review, but are never shown as measured.
  - **Migration policy:** a prefix QEP-3 renames is a rename, not a change of type. Its repositories take the new prefix under the opportunistic-rename policy and keep the old one until then, and `status-*` is named as the former `dashboard-*`.
  - **Alternatives considered:** keeping `status-*`, and naming the directory by its domain under *Exemptions*, each with why it was not chosen.
  - **Version:** `version: 3` → `version: 4`, in the frontmatter and the header table.
- [x] 1.2 Acceptance under QEP-1: no objection outstanding, and an approving review from a Core Maintainer other than the author (for example @jstac). Squash-merge. (Merged 2026-12-07 as QEP-3 v4.)
- [x] 1.3 The manual's repository-conventions page follows, as QEP-3 says it will. (Moved to #3, step 7, on 2026-12-07, beside 2.7.)

**Done when** QuantEcon/qeps#59 is merged.

### Phase 2: the hub on GitHub Pages

- [x] 2.1 Clean the repository. Remove `projects/internationalization/`: it is superseded by `status-translations`, and git history keeps it. Rewrite the README and the repository description, which still reads "Curated status dashboards…", around R3. Then check the repository's single earlier commit for anything private.
- [x] 2.2 `dashboards.yml` and its schema, with today's entries at today's addresses: `status-translations` (Pages, public), `status-projects` (Pages, public until phase 4), `data-lectures` (adjacent), and `status-lectures` (not yet live, listed as planned).
- [x] 2.3 The directory page, `site/index.html`. It is static and rendered client-side from `family.json`, styled with the kit (phase 3's v0 to start: a straight copy of `status-projects`' tokens). It shows:
  - one card per dashboard;
  - a lock and the R8 line for team dashboards;
  - live freshness for public dashboards that publish a manifest;
  - an "about" block with the family's conventions.
- [x] 2.4 `publish.yml`: validate `dashboards.yml`, generate `family.json`, and deploy with `actions/deploy-pages`.
- [ ] 2.5 **owner:** (steps 1, 3 and 4 done by 2026-12-07. Step 2, the domain verification, is still to confirm: it is not visible from outside the organisation's settings, so check it in the organisation's Pages settings and tick this then.)
  1. Make the repository public.
  2. In the organisation settings, verify `quantecon.org` for GitHub Pages (a TXT record in Route53), which prevents a subdomain takeover.
  3. In Route53, add the CNAME `dashboards.quantecon.org` → `quantecon.github.io`.
  4. In Settings → Pages, set the custom domain (an Actions deploy ignores a `CNAME` file) and enforce HTTPS.
- [x] 2.6 Rename the repository to `QuantEcon/dashboards` once the QEP-3 amendment (QuantEcon/qeps#59) merges. GitHub redirects the old name, and the custom domain means the site's URL does not change. (Done 2026-12-07.)
- [x] 2.7 Turn the manual's [Dashboards page](https://manual.quantecon.org/stats/dashboards.html) into a pointer to `dashboards.quantecon.org`, and move its Conventions section to `docs/conventions.md` here. (The conventions moved in #8. The manual's pointer merged as QuantEcon/QuantEcon.manual#157 on 2026-12-08, from the patches in #12, with the repository-naming page following QEP-3 v4 in the same pull request.)

**Done when** `dashboards.quantecon.org` serves the directory over HTTPS, it lists every dashboard with team-only ones labelled, and the manual points at it.

### Phase 3: kit v1, the manifest and the build step

- [x] 3.1 Agree the token set and the theme key `qe-dashboard-theme`. This is the last open item on `status-projects#29`. Proposed in kit v1 (`qe-dashboard-theme`, with each site's old key migrated once by `theme-early.js`); agreed when that pull request merged.
- [x] 3.2 Extract the kit from `status-projects/site` into `kit/` (section *Shared building blocks*), add the manifest schema, and tag `kit-v1.0.0`. Switch the hub page to it. Done by the kit v1 pull request, which also adds `theme-early.js`, a demo page and `tests/test_kit.mjs`. Tagged `kit-v1.0.0` on e48e331 (2026-12-07).
- [x] 3.3 The build step, `assemble/`, in this repository beside the kit (ruled 2026-12-07, rather than `QuantEcon/actions`), with tests and a workflow that runs the action itself. Merged as #11 and tagged `kit-v1.1.0` on 9d42726 (2026-12-07).
- [x] 3.4 Adopt it in `status-translations`. Its collector writes `qe.dashboard.json` (7 / 14 days); the site uses the vendored kit and reads the old `st-theme` key once to migrate it; the workflows assemble with the action. The site stays on Pages until phase 5, which ignores `_headers`, and Pages already sends permissive CORS. The hub reads its freshness live. (Done 2026-12-08: the manifest in QuantEcon/status-translations#22, the kit in QuantEcon/status-translations#23, deployed with `kit-v1.1.0`, and the hub reads the manifest at the site root from #14.)
- [ ] 3.5 Adopt it in `status-projects` **after `#107`** (phase 4), so its deploy runs the build step → `deploy-cloudflare`. Its collector writes the manifest (1 / 3 days) with `visibility: team`; it reads `sp-theme` once to migrate it; and `architecture.html` loses its Google Fonts load.

**Done when** both dashboards load the kit at a pinned tag and write manifests, a theme choice carries between them through the family links, and `#29` closes.

### Phase 4: the projects dashboard cut-over

This phase is inside `status-projects#23`, whose order is unchanged. It adds R9 and R11.

- [ ] 4.1 **owner:** Create the Worker `dashboard-projects`.
  1. Deploy a one-page placeholder with no data, using `wrangler deploy` and the `workers.dev` route on.
  2. Turn Access on: "All traffic", policy `QuantEcon Dashboards`.
  3. Mint an account-owned token with *Individual Workers Editor* on `dashboard-projects` only.
  4. Store it and the account ID as the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in `status-projects`.
  5. Check that a logged-out request answers `302` to `quantecon.cloudflareaccess.com`.
- [ ] 4.2 `infrastructure#18`, the refusal message, is unchanged and still gates `#107`. Its text should name the requirement (the `dashboards` team) and a contact, to match the hub's R8 line.
- [ ] 4.3 `#107` deploys with `worker-name: dashboard-projects`, `visibility: private` and `team-domain: quantecon.cloudflareaccess.com`. It runs from `collect.yml` after the data commit, and from `publish.yml` on a site change.
- [x] 4.4 **Before `#209`:** `status-translations/site/projects.html` stops fetching `quantecon.github.io/status-projects/data/latest.json` and shows a card linking to `https://dashboards.quantecon.org/#projects` instead. (Done 2026-12-08 in QuantEcon/status-translations#24, deployed and live.)
- [ ] 4.5 `#209`:
  1. Tag `public-site-final`.
  2. Remove the Pages steps and disable Pages.
  3. Re-point the old URL's 77 references to `https://dashboards.quantecon.org/#projects`, not the manual page, since the hub entry is name-independent.
  4. Update the hub's `projects` entry (Worker URL, `visibility: team`, `manifest: null`) at the same time as step 2. Once Pages is off the old manifest is gone, and the hub reads no manifest from a team dashboard.
  5. Update the registry's `status_page` links for the projects rows.
- [ ] 4.6 **owner:** Delete the `status-projects-members` Worker and its Access application, and revoke its token.
- [ ] 4.7 `#105`, `#106` and `#108` continue as `#23` plans them.

**Done when** `#209`'s criteria hold, nothing in the organisation reads the retired URL at runtime, and the hub lists the projects dashboard as team-only at its Worker.

### Phase 5: translations onto its Worker, and the renames

- [ ] 5.1 **owner:** Create the Worker `dashboard-translations` (public, no Access application), with a token scoped to it as the repository secrets in `status-translations`.
- [ ] 5.2 Replace the Pages deploy in `publish.yml`, `collect.yml` and `textstrata.yml` with the build step → `deploy-cloudflare` (`visibility: public`). Tag the last Pages commit. Update the hub entry, the registry's `translation` programme `status_page` and the eight project rows that link it, the README, and the manual.
- [ ] 5.3 Optionally, for a deprecation window, keep Pages serving redirect stubs: `index.html`, `rollout.html`, `sync.html` and `projects.html`, each refreshing to the matching Worker page. GitHub Pages cannot redirect on its own, and the stubs stop working at the rename in 5.4.
- [ ] 5.4 After the QEP-3 amendment (QuantEcon/qeps#59) merges, rename each repository, each proposed in its own repository's tracker as QEP-3 requires:
  - **`status-translations` → `dashboard-translations`.** Check its workflows, README and the hub entry.
  - **`status-projects` → `dashboard-projects`.** Update `.claude/skills/update-dashboard/SKILL.md`, the README, `site/flow.svg`'s label, and the 25 `QuantEcon/status-projects` references in `projects.yml`. **Verify first** whether `collector/github.py`'s GraphQL batcher resolves a renamed repository's old name. If it does not, rewrite the references in the same PR, or every tracker in this repository reads as unreadable on the next run. Also confirm that the org App secrets' selected-repository list follows the rename.
  - **`status-lectures` → `dashboard-lectures`** when its build is picked up. QEP-3 renames ride on active maintenance.

**Done when** both live dashboards are served from Workers named for their repositories, the repositories carry the `dashboard-` names, and nothing links to a retired Pages address without saying it has moved.

### Phase 6: growing the family (later; each item becomes its own project when picked up)

- `#208`: the public export of the projects dashboard, on its own suffixed Worker (R7). Its first export, the `translation` programme with public fields only, restores `dashboard-translations`' live Projects list (R9).
- `dashboard-lectures`, per `status-lectures`' PLAN. Consider folding build telemetry (`meta#328`) in as a second page.
- Audience analytics (`meta#329`) and team-only boards such as grants and fundraising, as new `dashboard-*` repositories on the same pattern.
- `template-dashboard`, once three members share the kit.
- A custom domain for the dashboards themselves, if infrastructure provides one (`infrastructure#19`). `dashboards.yml` and the manifests make that a configuration change for the family.

---

## Owner and infrastructure steps at a glance

| Step | Phase | Where |
|---|---|---|
| Make the repository public (done 2026-12-07) | 2.5 | GitHub repository settings |
| Verify `quantecon.org` for Pages (to confirm); set the Pages custom domain and enforce HTTPS (done) | 2.5 | GitHub organisation and repository settings, plus a TXT record in Route53 |
| CNAME `dashboards.quantecon.org` → `quantecon.github.io` (done) | 2.5 | Route53 |
| Approving review of the QEP-3 amendment, QuantEcon/qeps#59 (a Core Maintainer other than the author) (done 2026-12-07) | 1.2 | `QuantEcon/qeps` |
| Worker `dashboard-projects`: placeholder, Access, scoped token, repository secrets | 4.1 | Cloudflare, `status-projects` secrets |
| Refusal message | 4.2 | Cloudflare Zero Trust (`infrastructure#18`) |
| Delete `status-projects-members`, its Access application and its token | 4.6 | Cloudflare |
| Worker `dashboard-translations` and its token, repository secrets | 5.1 | Cloudflare, `status-translations` secrets |
| Repository renames | 2.6, 5.4 | GitHub repository settings |

## To verify along the way

- Whether the `status-projects` collector's GraphQL reads resolve a renamed repository's old name (5.4).
- Whether organisation secrets restricted to selected repositories follow a rename (5.4).
- `_headers` on an assets-only Worker: CORS on the manifest and the CSP baseline (3.3). Cloudflare documents `_headers` for static assets; confirm it on the first deploy.
- That the hub's runtime fetch of `family.json` from Pages works under each dashboard's CSP (3.2).
- The Zero Trust free tier's 50-user ceiling, which matters only if a funder profile is ever gated (phase 6).

## Not in this plan

- A custom domain, path routing or URL masking for the dashboards (R6; `infrastructure#19`).
- Changes to any collector beyond writing `qe.dashboard.json`.
- The projects dashboard's feature work: `#69` (focus and dependencies) and `#89` (overview and lens).
