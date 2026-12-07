/* The kit demo page: the chrome and badges rendered through QEKit, as a
 * dashboard would. A file rather than an inline script, so the page runs under
 * the kit's own Content Security Policy baseline. */
(() => {
  "use strict";
  const DAY = 86400000;
  const ago = (d) => new Date(Date.now() - d * DAY).toISOString().replace(/\.\d+Z$/, "Z");
  const twiceDaily = { good_days: 1, warn_days: 3 };

  /* On the hub this page reads the hub's own family.json; opened from a
     checkout, it falls back to the deployed one. */
  const familyUrl = location.hostname === "dashboards.quantecon.org" ? "/family.json" : undefined;

  QEKit.renderChrome(document.getElementById("chrome"), {
    slug: "kit-demo",
    eyebrow: "QuantEcon · dashboards kit",
    title: "Kit demo",
    lede: "Every component of the shared kit on one page, rendered the way a dashboard renders them.",
    dateline: QEKit.dateline({ generatedAt: ago(0), thresholds: twiceDaily, extra: `kit v${QEKit.VERSION}` }),
    tabs: [
      { id: "demo", href: "demo.html", label: "Components" },
      { id: "readme", href: "README.md", label: "Usage" },
      { id: "schema", href: "qe.dashboard.schema.json", label: "Manifest", secondary: true },
    ],
    current: "demo",
    secondaryLabel: "Dev",
    familyUrl,
  });

  document.getElementById("badges").innerHTML = [
    QEKit.freshness(ago(0), twiceDaily),
    QEKit.freshness(ago(2), twiceDaily),
    QEKit.freshness(ago(9), twiceDaily),
    '<span class="badge">neutral</span>',
    '<span class="badge good">good</span>',
    '<span class="badge warn">warn</span>',
    '<span class="badge crit">crit</span>',
  ].join(" ");
  document.getElementById("kit-version").textContent = `v${QEKit.VERSION}`;
  /* Widths set through the CSSOM, not a style="" attribute, which the kit's
     style-src policy would block. */
  document.querySelectorAll(".meter > i[data-width]").forEach((i) => { i.style.width = `${i.dataset.width}%`; });
})();
