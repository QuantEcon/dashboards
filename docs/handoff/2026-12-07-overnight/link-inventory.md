# Links to the old projects dashboard address

QuantEcon/status-projects#209 retires `https://quantecon.github.io/status-projects/` and re-points every reference to it, once. The target is **`https://dashboards.quantecon.org/#projects`**, the hub's entry for the projects dashboard. That address does not depend on the Worker or on the repository's name, so it survives the later rename to `dashboard-projects` (PLAN.md 4.5).

## How this list was made

A GitHub code search on 2026-12-07 for `"quantecon.github.io/status-projects" org:QuantEcon` found **144 files in 15 repositories**, on default branches only. Line numbers come from the repositories' `main` on the same day.

This repository is public, so the table below lists only **public repositories**, plus the one page of the operations manual that is published publicly. The remaining **134 files are in 9 private repositories**, most of them in status-projects itself. To see those, run the same search signed in: [code search](https://github.com/search?q=org%3AQuantEcon+%22quantecon.github.io%2Fstatus-projects%22&type=code).

## Runtime readers

Only one public file **reads** the old site at runtime. Fixing it is a step before QuantEcon/status-projects#209, because once Pages is disabled the read fails on every view:

| Repository | File | What it does | Action |
|---|---|---|---|
| QuantEcon/status-translations | `site/projects.html` lines 30–31 | Fetches `data/latest.json` from the old site on every view, and links to it | [`status-translations/0003`](status-translations/0003-site-the-Projects-page-links-to-the-projects-dashboa.patch) replaces the page with a card linking to the hub entry (R9) |

## Reader links

| Repository | File | Line | Action |
|---|---|---|---|
| QuantEcon/status-translations | `README.md` | 7, 24 | Done in [`status-translations/0003`](status-translations/0003-site-the-Projects-page-links-to-the-projects-dashboa.patch) |
| QuantEcon/status-lectures | `README.md` | 12 | `[status-projects](https://quantecon.github.io/status-projects/)` → `[projects dashboard](https://dashboards.quantecon.org/#projects)` |
| QuantEcon/data-lectures | `README.md` | 66 | Same as status-lectures |
| QuantEcon/skills | `qe/skills/workplan/SKILL.md` | (one link, "the projects dashboard") | Re-point the link to the hub entry. The skill is live text that sessions read |
| QuantEcon.manual (site public) | `manual/stats/dashboards.md` | 14 | Removed by [`quantecon-manual/0001`](quantecon-manual/0001-stats-dashboards-point-to-the-dashboards-hub-instead.patch), which turns the page into a pointer to the hub |
| QuantEcon/dashboards | `dashboards.yml` | 30 | The hub's own entry. At QuantEcon/status-projects#209 its `url` becomes `https://dashboard-projects.quantecon.workers.dev/` and its `visibility` becomes `team` (PLAN.md 4.5.4) |

## Records to leave as they are

These name the old address as part of a dated record or of the plan itself. Re-pointing them would rewrite what was true when they were written:

| Repository | File | Why it stays |
|---|---|---|
| QuantEcon/skills | `qe/CHANGELOG.md` | A changelog entry dated 2026-08-24 |
| QuantEcon/dashboards | `PLAN.md` line 185 | The plan step that removes the runtime read |
| QuantEcon/dashboards | `docs/reviews/2026-11-30-dashboards-family.md` line 38 | The dated review that found that read |

## Not covered by a code search

GitHub code search reads default branches, and it does not read issue or pull request bodies, wikis, release notes, or anything outside GitHub. Bookmarks, emails, slides and pages on other sites linking to the old address will answer 404 after QuantEcon/status-projects#209, because GitHub Pages does not redirect a retired site.
