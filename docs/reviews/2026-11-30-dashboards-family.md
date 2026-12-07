# QuantEcon dashboards as one family: a review and a plan

*2026-11-30. A review of `QuantEcon/dashboard` and the `status-*` repositories (`status-projects`, `status-translations`, `status-lectures`), with a plan to turn them into one family of dashboards for QuantEcon reporting, served from `dashboards.quantecon.org`. This is a proposal for ruling: nothing below has been actioned, and section 6 lists the decisions it needs.*

> **Ruled 2026-11-30 (@mmcky). [`PLAN.md`](../../PLAN.md) records the rulings and is authoritative.** Upheld: the hub is `QuantEcon/dashboards` (public, thin, at `dashboards.quantecon.org`), the family is `dashboard-{domain}` through QEP-3 v3, every dashboard runs on Workers, and decision D6 (the Projects page). **Changed from this review:** the hub is served from GitHub Pages; each dashboard keeps its own `<repo>.quantecon.workers.dev` hostname, and the repository declares its visibility; the gated audience is called *team*, not *members*. So section 3's single-hostname path routing and its custom-domain prerequisite are superseded. The dashboards' own custom domain is left to infrastructure (`infrastructure#19`).

## Summary

1. **The hub is `QuantEcon/dashboards`, at `dashboards.quantecon.org`.** Rename this repository from `dashboard`. Keep the hub thin. It holds the directory, the shared kit, the routing and the access policy. It does not hold any dashboard's code or data.
2. **The family is `dashboard-{domain}`**: `dashboard-projects`, `dashboard-translations`, `dashboard-lectures`. The prefix is singular and the hub plural, as with `lecture-*` and `lectures` or `action-*` and `actions`. QEP-3 has to be amended first, because `status-` is a registered type and `dashboard` a reserved name. Rename each repository when it moves onto the new domain, since that is when its URL changes anyway.
3. **Visibility is decided at the edge, never inside a page.** One hostname. Everything under `/members/` sits behind Cloudflare Access, gated on the GitHub team `dashboards`, and everything else is public. A profile (members, public, funder) is its own static build from its own document on its own route. That matches the H1 ruling in `status-projects/docs/design.md`.
4. **Share the surface, not the collectors.** The four data paths are genuinely different and should stay so. What is shared is a kit (tokens, theme switch, family header, freshness badge), a small manifest each dashboard publishes for the hub (`qe.dashboard.json`), and the build-and-deploy steps in `QuantEcon/actions`.
5. **One fix is needed before `status-projects#209`.** `status-translations`' Projects page reads `status-projects`' public JSON at runtime, so retiring the Pages site breaks it.
6. **Sequence:** the hub and the kit come first, because they deliver cohesion without renaming anything. Then the domain. Then each dashboard moves onto it, and is renamed as it moves.

---

## 1. What exists today

| Repository | Visibility | What it is | Data path | Hosting | State on 2026-11-30 |
|---|---|---|---|---|---|
| `dashboard` | private | One hand-built zh-cn status snapshot from 2026-07-06 | none (static HTML) | none | Dormant since 2026-07-06. Superseded by `status-translations`. Reserved by the `status-projects#2` ruling (2026-09-08). `dashboard#1` records the "one home for every dashboard, visibility by visitor" idea |
| `status-projects` | private repo, public Pages site | Portfolio dashboard. A reviewed registry (`projects.yml`, declared facts) graded against facts observed on each project's tracker | GraphQL collector (`collect.py`, about 2,400 lines) using the org App token, twice daily and on registry merges; contracts C2/C3; executable site tests | GitHub Pages now; a gated Worker `status-projects-members` is live and waiting | 72 projects, 11 programmes, 14 candidates at the 10:38 UTC collection. Moving behind Cloudflare Access (`#23`, active · now, in the focus list). Next steps: `infrastructure#18`, then `#107`, then `#209`, then `#105`/`#106` |
| `status-translations` | public | Translation coverage, freshness, automation and review state per edition | Git-clone collector, nightly at 03:17, `GITHUB_TOKEN` only. Append-only verdict event store. Monthly textstrata scan using an org PAT for the reviewer roster | GitHub Pages | Live and healthy. Four pages. `projects.html` reads `status-projects`' public `data/latest.json` |
| `status-lectures` | public | Environment and build-configuration reporting per lecture series | Pull model per its PLAN: each lecture site publishes `qe.status.json`, and the page fetches them client-side. No collector and no data store | none (the Pages URL returns 404) | README and PLAN only. Registry row `status-lectures` is proposed · later since 2026-09-07 |
| *(adjacent)* `data-lectures` | public | Dataset audit and migration tracker | Python build and render (`build_audit.py`, `render_audit.py`) | GitHub Pages | Live. A dashboard inside a data repository, not a dashboard repository |

The public directory of all of these today is the operations manual's [Dashboards page](https://manual.quantecon.org/stats/dashboards.html).

### Findings

**F1. The heterogeneity is real, and it lives in the collectors.** The four live or planned data paths share almost nothing: a GraphQL reader over a hand-reviewed registry, a git-clone differ with an event store, publish-time manifests pulled live by the browser, and a build-time Python renderer. Their schemas, cadences and credentials differ too (App token, `GITHUB_TOKEN`, PAT, none). A shared collector framework would have to be shaped like all four and would fit none of them. The common ground is the surface (how a dashboard looks and announces its freshness) and the plumbing (how it is assembled, deployed and gated).

**F2. The look is already one family, by copy.** `status-projects`' chrome was forked from `status-translations` (seam C6). The two use the same token names, and their light-mode tokens were aligned on 2026-09-07 (`status-translations#14`). They are still two copies, though: 983 lines of CSS against 410, two app objects (`SPDash`, `STDash`), and two theme keys (`sp-theme`, `st-theme`). That last one is why a reader's dark-mode choice does not follow them between the two dashboards. Their freshness thresholds differ on purpose (1/3 days against 7/14), because they collect at different cadences. `status-projects#29` (a shared dashboard theme) is open with only the key convention left.

**F3. The deploy pipeline is duplicated.** Both repositories carry collect → commit → redeploy. Both work around the same seam: a push made with `GITHUB_TOKEN` does not trigger another workflow, so each collect workflow carries a hand-kept copy of the Pages assemble step. Once a third dashboard does the same, that seam is worth documenting and solving once.

**F4. A runtime dependency the cut-over will break.** `status-translations/site/projects.html` fetches `https://quantecon.github.io/status-projects/data/latest.json`, live, on every view. Once `#209` retires the Pages site, that page will show its error card. The card's fallback link points at the same retired URL, so it is a dead end. `#209`'s "done when" does not list this consumer: it names a handoff README as the only document that reads the JSON.

**F5. The directory question has three answers on record.** The manual page is the directory (`status-projects#2`, 2026-09-08: "the aggregator this issue proposed to build already exists"). `dashboard#1` says this repository should become "one home for every QuantEcon dashboard". The registry carries the same idea as the `dashboards-home` row (stage `idea`). `NEXT-STEPS.md` notes that the memorable address waits on the `quantecon.org` zone question (`infrastructure#19`).

**F6. Most of the access machinery already exists.** In place: an org-owned Cloudflare account; Zero Trust at `quantecon.cloudflareaccess.com`; GitHub-only login; a policy on the team `dashboards`; the per-repository secrets ruling (`#107`, 2026-09-30); and `QuantEcon/actions/deploy-cloudflare`, whose `visibility: private|public` input proves who can see a site before and after each deploy. Missing: a custom hostname (`infrastructure#19`) and the refusal message (`infrastructure#18`).

**F7. An earlier ruling has to be reconciled with "public and private by profile".** H1 in `status-projects/docs/design.md` rules out "visibility by visitor context inside one served site — two code paths and a leak risk on every render". Instead it allows "two static surfaces from two documents instead, a deploy-time switch being the permitted form". The proposal here is compatible with H1 as long as visibility is decided per route at the edge, not by code in the page (section 3).

**F8. Naming is governed by QEP-3 (accepted).** `dashboard` is a reserved singleton. `status-{domain}` is a registered type: "status-* measures", meaning a machine-updated dashboard of facts with a Pages site. Rule 5 makes whole-domain tokens plural. "Renames fix names; they never transmute types". And there are no bulk renames: each rename is proposed in the repository's own tracker.

---

## 2. The design question: `dashboard` or `dashboards`

### The hub: `QuantEcon/dashboards`, at `dashboards.quantecon.org`

- **QEP-3 rule 5 settles it mechanically.** The hub covers a whole domain, so the token is plural, like the other org-wide singletons `lectures`, `actions`, `projects` and `skills`. The singular `dashboard` is the odd one out.
- **Everything else already says plural.** The hostname `dashboards.quantecon.org` was claimed on `status-projects#2`. The Access team is `dashboards`. The registry row is `dashboards-home`. And `dashboard#1` already concluded "rename to `QuantEcon/dashboards`". A singular `dashboard.quantecon.org` would contradict all of these.
- **The rename is free now.** The repository is dormant, has no Pages site, and GitHub redirects its old name.
- **Keep it a directory plus shared infrastructure, as you suggest.** This narrows `dashboard#1`, which also had the hub host "anything needing a live query, a database or a login". Heavy dashboards such as Grafana boards, audience analytics or grants should get their own `dashboard-*` repositories instead. That keeps the hub from becoming a monolith, keeps each dashboard's secrets in its own repository (the `#107` ruling), and lets `dashboard-projects` be entirely about projects.
- **Make the hub public.** Nothing in it is private. The names and one-line summaries of members-only dashboards are written to be public, and the manual already lists them. A public hub also lets other repositories use the kit without cross-repository access settings. Check the existing history before flipping visibility; it is one commit of public-derived data.

### The family: `dashboard-{domain}`

The family members would be `dashboard-projects`, `dashboard-translations` and `dashboard-lectures`, never `dashboards-projects`: in QEP-3 the type prefix is singular and the domain token plural.

**For the rename:**

- The hub makes "dashboard" the word readers meet, and one prefix maps onto one route namespace (`dashboard-translations` → `/translations/`).
- It follows the org's existing family and hub pairs: `lecture-*`/`lectures`, `action-*`/`actions`, `project-*`/`projects`.
- The family is widening beyond "status": analytics, build telemetry, grants. And `status-projects` already serves declared facts (its registry) as well as observed ones.

**Against it:**

- QEP-3 deliberately names operational types for what they do (`status-*` *measures*), and "dashboard" names the presentation.
- It means a QEP amendment and a link sweep (77 files in about 20 repositories reference `status-projects` alone, counted on 2026-09-30).

**Recommendation: rename, but tie each rename to that dashboard's move onto `dashboards.quantecon.org`.**

- GitHub redirects a renamed repository but not its project Pages site, so `quantecon.github.io/status-translations` stops resolving on a rename either way. Renaming when the URL changes anyway means one link sweep instead of two.
- Once every link points at a hub route (`/translations/`, `/members/projects/`), which does not depend on any repository's name, later renames cost nothing in links.

**The QEP-3 amendment needs three edits:**

1. In the type registry, replace `status-{domain}` with `dashboard-{domain}`. Keep its promise in the new definition: numbers are machine-observed; declared facts appear only as reviewed configuration (a registry, a `config.json`); adjudicated numbers stay in `compliance-*`. Change "Pages site" to "static site, public or members-only".
2. In the reserved names, change `dashboard` to `dashboards`.
3. Add a note that shared dashboard tooling must not take the `dashboard-` prefix. A repository named `dashboard-theme` would read as "the theme dashboard". So the kit lives in the hub, the starter repository is `template-dashboard` (an existing QEP-3 type), and the shared actions go in `QuantEcon/actions`.

**If the amendment is not wanted,** keep `status-*`. The hub and the kit deliver almost all of the cohesion on their own, and nothing in sections 3 to 5 depends on the prefix.

---

## 3. Target architecture

```
dashboards.quantecon.org
│
├── /                      QuantEcon/dashboards          directory + kit              public
├── /_kit/v1/…             QuantEcon/dashboards          theme.css, chrome.js         public
├── /translations/         dashboard-translations        coverage, freshness, review  public
├── /lectures/             dashboard-lectures            series environments          public
├── /projects/             dashboard-projects            public export (#208), later  public
│
└── /members/*             ── one Cloudflare Access application, team `dashboards` ──
    ├── /members/projects/ dashboard-projects            the full document (#105)     members
    └── /members/<name>/   future private dashboards (grants, analytics, …)           members
```

- **One Access application covers `/members/*`.** Adding a private dashboard means adding a route, not configuring Access again. A deploy check refuses to publish a dashboard declared `members` to any route outside `/members/`. That check extends what `deploy-cloudflare`'s `visibility` input already does on `workers.dev`.
- **No page decides who sees it.** A profile is a separate document, a separate build and a separate route. `/projects/` (public) and `/members/projects/` (members) are two sites from two exports, which is H1's permitted form. This is how "public and private by profile" works without in-page logic.
- **Each family repository deploys its own Worker with its own token,** and routes on the zone bind each path to its Worker. The hub does not proxy, so if the hub goes down only the directory goes with it. A pilot should confirm two things: routes versus custom domains for path prefixes, and how Workers static assets handle a base path (the assemble step would write into `dist/<route>/`).
- **Use paths, not subdomains.** On a single origin one Access session covers every members dashboard, the theme choice follows the reader, and certificates stay simple: Universal SSL covers `dashboards.quantecon.org`, but not `*.dashboards.quantecon.org`.
- **The cost of a single origin:** any script on any dashboard runs with a logged-in member's session against every `/members/` path. That is acceptable only because every dashboard is first-party static code. So the kit ships a strict default CSP (`default-src 'self'`) and the family takes no third-party scripts. The `architecture.html` Google Fonts load would have to go, which `#29` already flagged.
- **Prerequisite:** the `quantecon.org` zone on Cloudflare (`infrastructure#19`). Until then the hub runs on `workers.dev` and links out to the existing addresses.

### What the hub holds

```
dashboards/
  dashboards.yml      the directory registry: slug, title, one public sentence, repo,
                      route, profile(s), owner, programme, cadence
  directory/          the index page, generated from dashboards.yml + each manifest
  kit/                tokens, theme switch, family header, freshness badge, CSP headers;
                      tagged kit-vN
  routes/             zone routes and Access path configuration, as code where possible
  docs/               the family's conventions (moved here from the manual) and reviews
```

The directory reads each dashboard's `qe.dashboard.json` to show its freshness without copying any of its numbers. That was the constraint on the original aggregator proposal (`status-projects#2`). For a members dashboard, either serve a manifest of name and date only on a bypass path, or show a lock with no freshness. Decide this in the pilot.

---

## 4. What is shared, and what is not

| Shared across the family | Stays with each dashboard |
|---|---|
| **Kit** (in the hub, consumed at a pinned tag): tokens for light and dark, the three-state theme switch with one key (`qe-dashboard-theme`), the family header with a switcher generated from `dashboards.yml`, the dateline and freshness badge, footer, tooltip, the chip and table vocabulary, `esc` and date helpers, the lock marker | The collector, its credentials and its cadence |
| **Manifest** `qe.dashboard.json`, beside each dashboard's data. It borrows `status-lectures`' `qe.*.json` convention. Fields: `schema_version`, `slug`, `title`, `generated_at`, `freshness {good_days, warn_days}`, `profile`, `repo` | The data schema (C3, `latest.json`, verdict events, `qe.status.json`) |
| **CI building blocks** in `QuantEcon/actions`: a `dashboard-assemble` step (site, data, kit at a tag, and manifest into `dist/<route>/`); `deploy-cloudflare` extended to check a custom-domain URL; the collect → commit → deploy seam written down once | Pages and layouts: what a domain's dashboard shows is its own |
| **Conventions** that are already common practice: `generated_at` in UTC, `data/history/<date>.json` with a declared retention, freshness badge thresholds set by cadence | Governance: `status-projects`' contracts, rulings and registry process are specific to it |
| **Starter** `template-dashboard`, built only once three members share the kit, and extracted from them rather than designed ahead | Domain components: stage ramps, health dots, coverage cells and so on stay in the dashboard that owns them until a second dashboard needs them |

**Extract nothing until two members already do it.** By that rule, small collector helpers (a snapshot writer with history retention, App-token minting) are candidates for later, not for kit v1. The leak guard from `#104` becomes a shared `dashboard-guard` step when a second private repository needs a public export.

**Take kit v1 from `status-projects`,** which has had the newer accessibility pass. Adopt it in `status-translations` first, because it is smaller and public, so the first visible result is a theme choice that follows the reader between dashboards, which is `#29`'s stated first step.

---

## 5. Plan

Each phase leaves something running. Nothing here reorders `status-projects#23`, which is in the focus list. Phases 1 and 2 run beside it and cost little, and phase 3 is its cut-over with two additions.

### Phase 0: decide (section 6)

Done when the six decisions are ruled. `dashboard#1` is rewritten as this project's tracker, and the `dashboards-home` registry row moves from `idea` to `proposed` with that tracker. `status-projects#29` becomes one of its work items.

### Phase 1: the hub, with no change to any dashboard

- Rename `dashboard` to `dashboards`, rewrite the description and README, and move the 2026-07-06 i18n snapshot into an `archive/` folder or delete it (it is superseded and nothing depends on it).
- Write `dashboards.yml` with today's dashboards at today's addresses, and generate the directory page from it.
- Deploy to a Worker on `workers.dev` with `deploy-cloudflare` (`visibility: public`).
- Turn the manual's Dashboards page into a pointer, and move its Conventions section to the hub.

**Done when** the directory is live, lists every dashboard with its freshness, and is the only list kept by hand.

### Phase 2: kit v1 and the manifest

- Extract the kit from `status-projects` into `dashboards/kit/` and tag `kit-v1`.
- Adopt it in `status-translations`, then in `status-projects`, with the shared theme key and the family header.
- Each collector writes `qe.dashboard.json`.

**Done when** both live dashboards load the kit at a pinned tag, a theme choice made on one holds on the other, the directory reads freshness from the manifests, and `#29` closes.

### Phase 3: the `status-projects` cut-over, with two additions to `#209`

- **F4:** at the cut-over, `status-translations`' Projects page switches from a live read to a link to the projects dashboard's directory entry. `#208`'s first public export, filtered to one programme and holding only public fields, then restores the live list. This respects the 2026-10-07 ruling that `redact()` and the publishing-safety work move to the public phase. The alternative is to keep writing today's redacted `latest.json` to a public URL until `#208`, which keeps redaction load-bearing during private development.
- Re-point the 77 links once, to a name-independent address: the hub's entry for the projects dashboard if the hub is up, otherwise the manual page as `#209` plans now.
- Rename to `dashboard-projects` in the same sweep if QEP-3 has been amended by then. If not, rename later; once the links are name-independent, the later rename costs nothing in links.

**Done when** `#209`'s criteria hold and `status-translations`' Projects page no longer depends on the retired URL.

### Phase 4: onto the domain

- Once `infrastructure#19` is settled, bind `dashboards.quantecon.org`: the hub at `/`, `/members/*` behind one Access application, and the projects members site at `/members/projects/`.
- Move `status-translations` to a Worker at `/translations/`, renaming it to `dashboard-translations` in its own tracker.
- Extend `deploy-cloudflare` to check the custom-domain URL and the members-route rule.

**Done when** both dashboards are served under the domain, checked logged out, as a non-member and as a member, and the old Pages addresses are retired with their links re-pointed.

### Phase 5: grow the family

- `dashboard-lectures`: rename `status-lectures` when its build is picked up, which is free because it has no site and no code. Consider folding build telemetry (`meta#328`) into it as a second page, since both report lecture build state.
- New members on the same pattern: the public projects dashboard (`#208`) at `/projects/`; audience analytics (`meta#329`); private grants and fundraising boards under `/members/`.
- Build `template-dashboard` once three members share the kit.

---

## 6. Decisions needed

| # | Decision | Recommendation |
|---|---|---|
| D1 | The hub's name and address | `QuantEcon/dashboards` at `dashboards.quantecon.org`, made public |
| D2 | The hub's scope | Directory, kit, routing and access only. Heavy dashboards get their own `dashboard-*` repositories. This narrows `dashboard#1` and supersedes the directory half of the `status-projects#2` ruling |
| D3 | The family prefix | `dashboard-{domain}` through a QEP-3 amendment (section 2), with each rename made when that dashboard moves onto the domain. Fallback: keep `status-*` |
| D4 | The visibility model | Path-based at the edge: `/members/*` behind one Access application on the team `dashboards`. One profile is one document, one build and one route. No visibility logic in any page (H1-compatible) |
| D5 | Hosting | Every family member on Cloudflare Workers under the domain. GitHub Pages only until each dashboard's move |
| D6 | `status-translations`' Projects page at `#209` | A link at the cut-over, restored as a live list by `#208`'s first public export |

## 7. Risks and costs

- **The zone is a hard prerequisite** for everything past phase 3 (`infrastructure#19`). Until it is settled the family stays on `workers.dev` and Pages addresses, and the hub only links out.
- **Same-origin exposure** (section 3). Mitigated by first-party code only and a strict CSP in the kit. This is a standing rule, not a one-off check.
- **Access limits.** The free Zero Trust tier covers 50 users. That is fine for the team, but a funder profile would also need a login method for readers without GitHub (`infrastructure#17`) and might need a paid tier.
- **Kit coupling.** Pin the kit by tag and vendor it at build time, so a hub deploy can never restyle or break a dashboard unannounced.
- **Rename churn.** Mitigated by renaming only at each move and by name-independent links. GitHub's redirect covers git, issues and the API, but not Pages.

## Sources reviewed

- `QuantEcon/dashboard`: README; `projects/internationalization/`; issue `#1`.
- `QuantEcon/status-projects`: README; `NEXT-STEPS.md`; `docs/design.md` (H1, G4); `projects.yml` (the rows `dashboards-home`, `dashboard-members`, `status-lectures`, `private-hosting`, `build-telemetry`, `audience-analytics`); the collect and publish workflows; `collector/config.json`; `data/latest.json` (2026-11-30 10:38 UTC); `.qe/dev/log/2026-10-07-private-hosting-first.md`; issues `#2`, `#23`, `#29`, `#35`, `#107`, `#208` and `#209`.
- `QuantEcon/status-translations`: README; workflows; `collector/config.json`; `site/app.js`; `site/projects.html`.
- `QuantEcon/status-lectures`: README; `PLAN.md`; `CLAUDE.md`.
- `QuantEcon/qeps`: QEP-3, Repository Naming and Types.
- `QuantEcon/actions`: `deploy-cloudflare/action.yml`.
- The operations manual's Dashboards page, and live checks of each address on 2026-11-30: `status-projects` and `status-translations` Pages return 200, `status-lectures` Pages returns 404, and the `status-projects-members` Worker returns 302 to Access.
