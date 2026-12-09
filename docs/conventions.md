# Conventions for QuantEcon dashboards

The rules every dashboard in the family follows. They were moved here from the operations manual's Dashboards page, which now points at the hub. [`PLAN.md`](../PLAN.md) records the rulings behind them.

## Names

- **The hub** is the reserved singleton `dashboards` (QEP-3). It holds the directory, the shared kit and these conventions, never a dashboard itself.
- **A dashboard** is its own `dashboard-{domain}` repository, named for the domain it measures, not for the project that created it. A whole-domain token is plural: `dashboard-translations`, `dashboard-projects`.
- **Shared tooling never takes the `dashboard-` prefix.** A theme, a starter or a build step takes the type of what it is: the kit in this repository, `template-dashboard`, or an action in `QuantEcon/actions`.
- QEP-3 v4 ([QuantEcon/qeps#59](https://github.com/QuantEcon/qeps/pull/59)) made `dashboard-*` the type. Until each repository is renamed in its own tracker, the family's repositories keep their `status-*` names.

## What a dashboard holds

- **Data lives with its collection pipeline.** Each dashboard repository is self-contained: collector, versioned data and static site. It can therefore move without anyone else changing anything but a URL.
- **Numbers are observed, not typed.** A script with no human judgement could produce every number on a dashboard. Facts a person declares, such as the list of what is measured, live in configuration that changes only by review, and are never shown as measured. Adjudicated scores belong in a `compliance-*` repository.
- **History.** Collectors keep dated snapshots under `data/history/`, so trend views come free once the history has built up. Each dashboard states its own retention.

## Who can see it

- **The repository declares it.** A dashboard is `public`, or `team`: behind Cloudflare Access, open only to the GitHub team `dashboards`.
- **Access decides, never the page.** No page shows or hides content by who is looking. Where one dashboard needs a public and a team view, those are two sites built from two documents.
- **A team dashboard is never served from GitHub Pages,** which is always public on the organisation's plan.
- **Each dashboard runs on its own Worker,** named for its repository, at `<repo>.quantecon.workers.dev`. A custom domain for the dashboards is a separate decision for infrastructure.

## Freshness

- **Every page states when its data was collected,** so a stale dashboard announces itself instead of quietly misleading.
- **Thresholds follow the collection cadence,** not one rule for everyone, so a badge turns orange after about two missed runs. A nightly collector turns orange after 2 days and red after 7. One that collects twice a day turns orange after 1 day and red after 3. At 7 and 14 days, a nightly badge stayed green through six failed runs (QuantEcon/status-translations#5).
- **Each dashboard publishes its thresholds** in a `qe.dashboard.json` manifest at its site root, beside `generated_at`. The hub reads the manifest of each public dashboard to show its freshness without copying any of its numbers.

## Adding a dashboard

1. Create the `dashboard-{domain}` repository. Once three dashboards share the kit, start from `template-dashboard`.
2. Create its Worker and, for a team dashboard, protect *All traffic* with the policy `QuantEcon Dashboards`. Store a token scoped to that one Worker as the repository's secrets.
3. Deploy it with the build step, `QuantEcon/dashboards/assemble`, then `deploy-cloudflare`. The build step vendors the kit, validates the manifest and writes the security headers, and its `visibility` output is the repository's own declaration. See [`assemble/README.md`](../assemble/README.md).
4. Add an entry to [`dashboards.yml`](../dashboards.yml) by pull request. The `publish` check validates it, and the hub lists the dashboard on merge.
