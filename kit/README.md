# The QuantEcon dashboards kit

The look and behaviour every dashboard in the family shares. Kit v1 extracts what the two live dashboards, `status-projects` and `status-translations`, already defined the same way, and adds the family bar that links them to each other and to the hub. What the two style differently (chips, locks, stage ramps, coverage cells, steppers) stays in each site.

Where the two sites' base rules differed, the kit took `status-projects`': tabular figures on the whole page, underlined links in prose, table headings kept on one line, a border on badges, a named `<code>` font, and tabs that wrap on a narrow screen. On `status-translations` those rules show. A site that wants to keep its own look overrides them in its own stylesheet, which loads after `kit.css`. The `status-translations` adoption (prepared in #12) does this in one commented block, and with it every page renders as before apart from the family bar.

The hub at `dashboards.quantecon.org` uses the kit itself.

## Files

| File | What |
|---|---|
| `kit.css` | Tokens (light, dark, print), base type, the masthead, `nav.tabs`, the theme toggle, the freshness badge, `.badge`, stat tiles and `.meter`, tables with group rows, `.error-card`, `.notice`, the footer, and the family bar (`.qe-family`) |
| `theme-early.js` | Applies the reader's theme before first paint. Load it in `<head>` |
| `kit.js` | The global `QEKit`: chrome, theme switch, freshness and dateline, themed links |
| `qe.dashboard.schema.json` | The manifest every dashboard publishes as `qe.dashboard.json` at its site root |
| `_headers.base` | The response-header baseline, a Content Security Policy among them, for a dashboard served from a Worker |

## Using it

```html
<head>
  <script src="kit/theme-early.js" data-legacy="st-theme"></script>
  <link rel="stylesheet" href="kit/kit.css">
  <link rel="stylesheet" href="style.css">          <!-- the site's own, after the kit -->
</head>
<body>
  <div class="wrap">
    <header id="chrome"></header>
    <main>…</main>
  </div>
  <script src="kit/kit.js"></script>
  <script>
    QEKit.renderChrome(document.getElementById("chrome"), {
      slug: "translations",                         // its slug in the hub's dashboards.yml
      eyebrow: "QuantEcon · translation progress",
      title: "Translations",
      dateline: QEKit.dateline({ generatedAt: DATA.generated_at, thresholds: { good_days: 2, warn_days: 7 } }),
      tabs: [{ id: "overview", href: "index.html", label: "Overview" }, { id: "sync", href: "sync.html", label: "Sync detail" }],
      current: "overview",
    });
  </script>
</body>
```

The inline call above is for illustration: under `_headers.base` a page's scripts are files.

- **`data-legacy`** names the site's own older theme key (`sp-theme`, `st-theme`). On the first visit after adoption the reader's earlier choice is copied into the family's key, `qe-dashboard-theme`.
- **The family bar** is fetched from the hub's `family.json`, so a dashboard appears in every other dashboard's bar as soon as it is listed in `dashboards.yml`. If the fetch fails, the bar shows only its link home.
- **Theme across dashboards.** Each dashboard is its own origin, so storage cannot carry a theme between them. Links in the family bar carry it as `?theme=`, which `theme-early.js` applies and `kit.js` removes from the address. For other links to a dashboard, use `QEKit.themed(href)`.
- **Freshness** uses the dashboard's own thresholds, the same ones its manifest publishes. Ages count whole UTC calendar days, so a badge agrees with the date printed beside it. A page that passes no thresholds gets the nightly rule, 2 / 7 (7 / 14 before `kit-v1.1.1`); pass them anyway, so the badge and the manifest cannot disagree.
- `renderChrome`'s `lede` and `dateline` are HTML, written by the dashboard itself; everything else is escaped.

## Versions

The kit is versioned on its own, by tags on this repository: `kit-v1.0.0`, `kit-v1.1.0`, `kit-v1.1.1` and so on. `QEKit.VERSION` and each file's header carry the same number.

A dashboard vendors the kit into its build **at a pinned tag**, never loading it from the hub at runtime, so a hub deploy can never restyle a dashboard unannounced. The build step does the vendoring: `uses: QuantEcon/dashboards/assemble@kit-v1.1.1` copies the kit from that same tag, so the kit and the step that ships it always match. [`assemble/README.md`](../assemble/README.md) has the details. A dashboard that does not use the build step copies `kit/` from the tag.

- **Patch:** a fix that changes no class, token or API.
- **Minor:** something added.
- **Major:** something renamed or removed, which every dashboard has to adopt deliberately.

## Tests

`node tests/test_kit.mjs` runs the kit's scripts against a minimal stand-in for the browser and checks:
- the theme hand-off, legacy migration and blocked storage;
- freshness classes and calendar-day ages;
- themed links and escaping.

It needs no dependencies, and the `publish` workflow runs it on every pull request that touches the kit.
