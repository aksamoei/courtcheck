"""Match MoJ Crown Court names to GOV.UK "Find a court or tribunal" records.

Results are cached in pipeline/.cache/fct/ so re-runs don't hit the network.
Hand-checked matches that search gets wrong go in OVERRIDES.
"""

import json
import os
import time
import urllib.parse
import urllib.request
from typing import Optional

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, ".cache", "fct")
BASE = "https://www.find-court-tribunal.service.gov.uk"
UA = {"User-Agent": "courtcheck-pipeline/0.1"}

# MoJ statistics name -> find-court-tribunal slug, where search is ambiguous.
OVERRIDES = {
    "Inner London Sessions House": "inner-london-crown-court",
    # "truro-crown-court" is an old, closed record; the Crown Court sits in the combined court.
    "Truro": "truro-county-court-and-family-court",
    "Manchester Crown Sq": "manchester-crown-court-crown-square",
    "Manchester Minshull St": "manchester-crown-court-minshull-st",
    # GOV.UK data doesn't tag Leeds CCC as "Crown Court", and tags Wolverhampton
    # Magistrates' as one, so search picks wrongly for these.
    "Leeds": "leeds-combined-court-centre",
    "Wolverhampton": "wolverhampton-combined-court-centre",
    "Kingston Upon Hull": "kingston-upon-hull-combined-court-centre",
    "Newcastle Upon Tyne": "newcastle-upon-tyne-combined-court-centre",
}

# Words used to build the search query from an MoJ name.
QUERY_FIXES = {
    "Great Grimsby": "Grimsby",
    "Stoke On Trent": "Stoke",
    "Newport (Isle of Wight)": "Isle of Wight",
}


def _get(url: str):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
                return json.load(r)
        except Exception:
            if attempt == 2:
                raise
            time.sleep(3)


def _cached(name: str, url: str):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name + ".json")
    if os.path.exists(path):
        with open(path) as f:
            return json.load(f)
    data = _get(url)
    with open(path, "w") as f:
        json.dump(data, f)
    return data


def court(slug: str) -> dict:
    return _cached("court-" + slug, f"{BASE}/courts/{slug}.json")


def find_slug(moj_name: str) -> Optional[str]:
    if moj_name in OVERRIDES:
        return OVERRIDES[moj_name]
    q = QUERY_FIXES.get(moj_name, moj_name)
    results = _cached("search-" + q.lower().replace(" ", "-"),
                      f"{BASE}/search/results.json?q={urllib.parse.quote(q)}")
    crown = [r for r in results if "Crown Court" in (r.get("types") or [])]
    if not crown:
        return None
    # Prefer a result whose name contains the query, then shortest name.
    crown.sort(key=lambda r: (q.lower() not in r["name"].lower(), len(r["name"])))
    return crown[0]["slug"]


if __name__ == "__main__":
    import sys
    for n in sys.argv[1:]:
        s = find_slug(n)
        print(f"{n:30s} -> {s}")
