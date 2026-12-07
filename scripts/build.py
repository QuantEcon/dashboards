#!/usr/bin/env python3
"""Validate dashboards.yml and assemble the hub site.

    python3 scripts/build.py            # validate, then assemble dist/
    python3 scripts/build.py --check    # validate only

Needs pyyaml and jsonschema. The schema carries the structural rules; the
cross-field rules below are the ones a schema cannot state. dist/ is what the
publish workflow deploys to GitHub Pages: site/*, kit/ and the generated
family.json.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import urlsplit

import jsonschema
import yaml

ROOT = Path(__file__).resolve().parent.parent
REGISTRY = ROOT / "dashboards.yml"
SCHEMA = ROOT / "schema" / "dashboards.schema.json"
SITE = ROOT / "site"
KIT = ROOT / "kit"
DIST = ROOT / "dist"

# A repository of the family carries the family's type prefix: dashboard- under
# the QEP-3 amendment (QuantEcon/qeps#59), or status- until each repository is
# renamed under it.
FAMILY_PREFIXES = ("dashboard-", "status-")


def page_ids() -> set[str]:
    """The element ids the hub page already uses. A slug becomes a card's id
    (dashboards.quantecon.org/#<slug>), so it must not take one of these."""
    return set(re.findall(r'\bid="([^"]+)"', (SITE / "index.html").read_text(encoding="utf-8")))


def is_github_pages(url: str) -> bool:
    host = (urlsplit(url).hostname or "").lower()
    return host == "github.io" or host.endswith(".github.io")


def cross_field_errors(doc: dict) -> list[str]:
    errors: list[str] = []
    seen: set[str] = set()
    reserved = page_ids()
    for i, d in enumerate(doc["dashboards"]):
        where = f"dashboards[{i}] ({d['slug']})"
        if d["slug"] in seen:
            errors.append(f"{where}: duplicate slug")
        seen.add(d["slug"])
        if d["slug"] in reserved:
            errors.append(f"{where}: the slug is an element id the hub page already uses (site/index.html)")
        name = d["repo"].split("/", 1)[1]
        if d["family"] and not name.startswith(FAMILY_PREFIXES):
            errors.append(f"{where}: family: true, but {d['repo']} has no family prefix {FAMILY_PREFIXES}")
        if not d["family"] and name.startswith("dashboard-"):
            errors.append(f"{where}: {d['repo']} is a dashboard- repository but is marked family: false")
        if d["visibility"] == "team" and d["manifest"] is not None:
            errors.append(f"{where}: a team dashboard has no manifest here, because the hub never fetches from one")
        if d["url"] is None and d["manifest"] is not None:
            errors.append(f"{where}: a dashboard that is not live (url: null) cannot have a manifest")
        if d["visibility"] == "team" and d["url"] and is_github_pages(d["url"]):
            errors.append(f"{where}: a team dashboard cannot be served from GitHub Pages, which is public on the organisation's plan")
    return errors


def load() -> dict:
    doc = yaml.safe_load(REGISTRY.read_text(encoding="utf-8"))
    schema = json.loads(SCHEMA.read_text(encoding="utf-8"))
    validator = jsonschema.Draft202012Validator(schema)
    problems = [
        f"{'/'.join(str(p) for p in e.absolute_path) or '(root)'}: {e.message}"
        for e in sorted(validator.iter_errors(doc), key=lambda e: list(e.absolute_path))
    ]
    if not problems:
        problems = cross_field_errors(doc)
    if problems:
        for p in problems:
            print(f"ERROR {p}", file=sys.stderr)
        sys.exit(1)
    return doc


def assemble(doc: dict) -> None:
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(SITE, DIST)
    shutil.copytree(KIT, DIST / "kit")
    family = {
        "version": doc["version"],
        "generated_at": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z"),
        "dashboards": doc["dashboards"],
    }
    (DIST / "family.json").write_text(json.dumps(family, indent=2) + "\n", encoding="utf-8")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true", help="validate dashboards.yml only")
    args = ap.parse_args()
    doc = load()
    n = len(doc["dashboards"])
    team = sum(d["visibility"] == "team" for d in doc["dashboards"])
    print(f"dashboards.yml: {n} dashboards ({team} team-only) — 0 errors")
    if not args.check:
        assemble(doc)
        print(f"assembled {DIST.relative_to(ROOT)}/")


if __name__ == "__main__":
    main()
