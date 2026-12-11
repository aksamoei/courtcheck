"""Find newer MoJ statistics releases than the ones fetch.py points at.

Usage:
  python3 pipeline/check_releases.py           # report only
  python3 pipeline/check_releases.py --update  # also rewrite the release slugs in fetch.py

Prints one line per data set. With --update, writes "changed=true|false" to $GITHUB_OUTPUT
when it is set (GitHub Actions).

Release pages follow a fixed naming pattern on GOV.UK, so the next one is predicted from the
current one and looked up. Exits with status 2 if the newest known release is overdue (no
successor long after one would normally be published), which usually means MoJ renamed the
release: then look it up by hand on https://www.gov.uk/search/research-and-statistics.
"""

from __future__ import annotations

import datetime as dt
import json
import os
import re
import sys
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
FETCH = os.path.join(HERE, "fetch.py")
API = "https://www.gov.uk/api/content/government/statistics/"
UA = {"User-Agent": "courtcheck-pipeline/0.1"}
MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
          "november", "december"]

# Successive releases are about 91 days apart; past this with no successor, something has changed.
OVERDUE_DAYS = 125


def ccsq_next(slug: str) -> str:
    # criminal-court-statistics-quarterly-april-to-june-2026 -> ...-july-to-september-2026
    # (civil-justice-statistics-quarterly-... follows the same pattern)
    m = re.fullmatch(r"([a-z-]+-statistics-quarterly)-(\w+)-to-(\w+)-(\d{4})", slug)
    start = (MONTHS.index(m.group(2)) + 3) % 12
    year = int(m.group(4)) + (1 if start == 0 else 0)
    return f"{m.group(1)}-{MONTHS[start]}-to-{MONTHS[start + 2]}-{year}"


def cjs_next(slug: str) -> str:
    # criminal-justice-statistics-quarterly-june-2026 -> ...-september-2026
    m = re.fullmatch(r"(criminal-justice-statistics-quarterly)-(\w+)-(\d{4})", slug)
    i = MONTHS.index(m.group(2)) + 3
    return f"{m.group(1)}-{MONTHS[i % 12]}-{int(m.group(3)) + i // 12}"


SETS = {"CCSQ_RELEASE": ccsq_next, "CJS_RELEASE": cjs_next, "CIVIL_RELEASE": ccsq_next, "FAMILY_RELEASE": ccsq_next}


def published(slug: str) -> dt.date | None:
    """First publication date of a release page, or None if it doesn't exist (yet)."""
    try:
        with urllib.request.urlopen(urllib.request.Request(API + slug, headers=UA), timeout=60) as r:
            d = json.load(r)
    except urllib.error.HTTPError as e:
        if e.code in (404, 410):
            return None
        raise
    if d.get("document_type") == "statistics_announcement" or not d.get("first_published_at"):
        return None  # only announced so far
    return dt.date.fromisoformat(d["first_published_at"][:10])


def main() -> None:
    update = "--update" in sys.argv[1:]
    src = open(FETCH).read()
    changed, overdue = False, False
    for var, nxt in SETS.items():
        current = re.search(rf'^{var} = "([^"]+)"', src, flags=re.M).group(1)
        when = published(current)
        if when is None:
            sys.exit(f"{var}: current release {current} not found on GOV.UK")
        newest, newest_when = current, when
        while (w := published(nxt(newest))) is not None:
            newest, newest_when = nxt(newest), w
        age = (dt.date.today() - newest_when).days
        if newest != current:
            print(f"{var}: NEW {newest} (published {newest_when}); site uses {current}")
            src = re.sub(rf'^{var} = "[^"]+"', f'{var} = "{newest}"', src, flags=re.M)
            changed = True
        else:
            print(f"{var}: up to date, {current} (published {when}, {age} days ago)")
        if age > OVERDUE_DAYS:
            print(f"{var}: no release after {newest} for {age} days. Has MoJ renamed it? Check GOV.UK by hand.")
            overdue = True
    if update and changed:
        open(FETCH, "w").write(src)
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write(f"changed={'true' if changed else 'false'}\n")
    if overdue:
        sys.exit(2)


if __name__ == "__main__":
    main()
