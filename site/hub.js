/* The directory: one card per entry of family.json (built from dashboards.yml).
 * Public dashboards that publish qe.dashboard.json get a live freshness badge;
 * team-only dashboards get a lock and are never fetched from (PLAN.md R5, R8). */
(() => {
  "use strict";
  const { esc, freshness, bindThemeToggle } = QEKit;
  bindThemeToggle(document.getElementById("theme-toggle"));

  const TEAM_NOTE = "Team only: opening it asks for a GitHub sign-in, and only members of the " +
    "QuantEcon <code>dashboards</code> team are let in.";

  function card(d) {
    const planned = d.url === null;
    const title = planned
      ? esc(d.title)
      : `<a href="${esc(d.url)}">${esc(d.title)}<span class="arrow" aria-hidden="true">↗</span></a>`;
    const chip = d.visibility === "team"
      ? '<span class="chip team lock">Team only</span>'
      : '<span class="chip public">Public</span>';
    const status = planned ? '<span class="chip">Not live yet</span>' : "";
    const fresh = d.manifest ? `<span class="fresh" data-manifest="${esc(d.manifest)}"></span>` : "";
    return `
      <article class="card${planned ? " planned" : ""}" id="${esc(d.slug)}">
        <h3>${title}</h3>
        <p>${esc(d.summary)}</p>
        <div class="meta">${chip}${status}<span>${esc(d.cadence)}</span>${fresh}</div>
        ${d.visibility === "team" ? `<div class="team-note">${TEAM_NOTE}</div>` : ""}
      </article>`;
  }

  /* Live first, then planned; alphabetical within each, so the order does not
     depend on where an entry happens to sit in the file. */
  const order = (a, b) => (a.url === null) - (b.url === null) || a.title.localeCompare(b.title);

  function loadFreshness() {
    document.querySelectorAll(".fresh[data-manifest]").forEach((el) => {
      fetch(el.dataset.manifest, { cache: "no-store" })
        .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
        .then((m) => { el.innerHTML = freshness(m.generated_at, m.freshness); })
        .catch(() => { el.innerHTML = '<span class="freshness crit" title="The dashboard\'s manifest could not be read">freshness unknown</span>'; });
    });
  }

  function render(doc) {
    const family = doc.dashboards.filter((d) => d.family).sort(order);
    const adjacent = doc.dashboards.filter((d) => !d.family).sort(order);
    document.getElementById("family").innerHTML = family.map(card).join("");
    if (adjacent.length) {
      document.getElementById("adjacent").innerHTML = adjacent.map(card).join("");
      document.getElementById("adjacent-section").hidden = false;
    }
    const when = (doc.generated_at || "").slice(0, 10);
    if (when) {
      document.getElementById("footer").insertAdjacentHTML("afterbegin", `Directory built ${esc(when)} · `);
    }
    loadFreshness();
    /* The cards are rendered after load, so an anchor in the address
       (dashboards.quantecon.org/#projects) is honoured once they exist. */
    const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) { target.classList.add("is-target"); target.scrollIntoView(); }
  }

  fetch("family.json", { cache: "no-store" })
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then(render)
    .catch((err) => {
      document.getElementById("family").innerHTML =
        `<div class="error-card"><b>Could not load the directory</b> (${esc(err.message)}).</div>`;
    });
})();
