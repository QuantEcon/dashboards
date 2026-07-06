# Internationalization (zh-cn) — status dashboard

Status dashboard for the QuantEcon Chinese-translation program, built from a live
audit of GitHub state on **2026-07-06**. Open [index.html](index.html) directly in
a browser (fully self-contained — no build step, no external assets).

## Headline findings (2026-07-06)

| Pair | Coverage | Sync | State |
|------|----------|------|-------|
| `lecture-python-programming` → `.zh-cn` | 27/27 (100%) | automated, zero drift | reference model |
| `lecture-python-intro` → `lecture-intro.zh-cn` | 49/52 (94%) | none; frozen since 2026-04-09 | drifting (~28 source PRs) |
| `lecture-python.myst` → `lecture-python.zh-cn` | 79/121 (65%) | none; stalled since 2025-11-26 | stalled (40+ source PRs) |

Not yet started: `lecture-python-advanced.myst` (67), `lecture-dp` (52),
`lecture-jax` (33). Engine: `action-translation` v0.15.0.

## Tracking issues

- Phase 0 meta tracker: [action-translation#74](https://github.com/QuantEcon/action-translation/issues/74)
- Track A (intro): [lecture-python-intro#782](https://github.com/QuantEcon/lecture-python-intro/issues/782)
- Track B (intermediate): [lecture-python.myst#947](https://github.com/QuantEcon/lecture-python.myst/issues/947)
- Onboarding-report sample (Dec 2025, stale): [lecture-python-intro#676](https://github.com/QuantEcon/lecture-python-intro/issues/676)

## Method

Coverage compares `lectures/*.md` trees between source and target repos via the
GitHub API (non-lecture files excluded). Drift counts merged source PRs touching
`lectures/**` since the target's last content update. Review-pipeline history from
per-lecture "Update Translations" PRs in the target repos.

The dashboard is currently a point-in-time snapshot, hand-assembled from those
queries. If [meta#332](https://github.com/QuantEcon/meta/issues/332) lands, the
intent is to regenerate it from GitHub Projects fields + repo signals.
