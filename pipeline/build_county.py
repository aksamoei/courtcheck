"""Build data/county-courts.json from MoJ civil justice statistics.

Input (pipeline/.cache/, see fetch.py):
  civil_csvs.zip  Civil Justice Statistics Quarterly CSVs:
    timeliness_csv.csv  average weeks from claim to hearing, per hearing centre and quarter
    workload_csv.csv    claims, hearings, repossessions etc., per hearing centre and quarter
Plus the court list in county_courts.py and court details from GOV.UK Find a Court or
Tribunal (courts_fct.py).

Money claims are issued centrally (Civil National Business Centre), so claim counts per court
are left out: what a court's figures show is its hearings, how long cases take to reach them,
and possession claims (which are issued to the local court).

Waiting times are quarterly averages. A court's 12-month figure is the average of its last four
quarters, weighted by the hearings held in each.

Run: python3 pipeline/build_county.py
"""

import csv
import datetime as dt
import io
import json
import os
import re
import zipfile
from collections import Counter, defaultdict

import courts_fct
from build_crown import period_label, qlabel, strip_html
from county_courts import COURTS, NOT_LOCAL
from fetch import CACHE, CIVIL_RELEASE

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "county-courts.json")

MIN_SMALL = 50  # fewest small claims hearings in a year we'll quote a waiting time for
MIN_TRIALS = 30  # same, for fast, multi and intermediate track trials
SERIES_YEARS = 4  # years of quarters shown in charts

POSSESSION = {  # workload sub-category (claims and repossessions) -> key
    "01. Mortgage repossession": "mortgage",
    "02. Social landlord repossession": "socialLandlord",
    "03. Private landlord repossession": "privateLandlord",
    "04. Accelerated repossession": "accelerated",
    "05. Other": "other",
}


def track(s: str):
    """'small' or 'trial' for a timeliness/hearing category, else None."""
    if s.startswith("01. Small"):
        return "small"
    if s.startswith("02. Fast"):  # "Fast and Multi track", later "Fast, Multi and Intermediate track"
        return "trial"
    return None


def csv_rows(zip_path, name, encoding):
    with zipfile.ZipFile(zip_path) as z:
        member = next((n for n in z.namelist() if n.endswith("/" + name) or n == name), None)
        if member is None:
            raise SystemExit(f"{zip_path}: no {name} (MoJ changed the zip?)")
        with z.open(member) as f:
            yield from csv.DictReader(io.TextIOWrapper(f, encoding=encoding, errors="replace"))


def code_of(r):
    c = (r.get("court_code") or "").strip()
    return int(float(c)) if re.fullmatch(r"\d+(\.0)?", c) else None


def read(zip_path):
    """weeks[court][track][q] = average weeks claim to hearing (None = NATIONAL);
    hearings[court][track][q]; claims/repos[court][q] = Counter of possession type."""
    weeks = defaultdict(lambda: defaultdict(dict))
    for r in csv_rows(zip_path, "timeliness_csv.csv", "utf-8-sig"):
        t = track(r["category"])
        if t is None or r["sub_category1"] != "01. Avg time issue to hearing (weeks)" or not r["value"]:
            continue
        court = None if r["county_court"] == "NATIONAL" else code_of(r)
        if court is None and r["county_court"] != "NATIONAL":
            continue
        weeks[court][t][(r["year"], "Q" + r["quarter"])] = float(r["value"])

    hearings = defaultdict(lambda: defaultdict(Counter))
    claims = defaultdict(lambda: defaultdict(Counter))
    repos = defaultdict(lambda: defaultdict(Counter))
    quarters = set()
    # cp1252: the workload file has "£" and en dashes in Windows encoding.
    for r in csv_rows(zip_path, "workload_csv.csv", "cp1252"):
        q = (r["year"], "Q" + r["quarter"])
        code = code_of(r)
        v = float(r["value"] or 0)
        cat = r["category"]
        quarters.add(q)
        if cat == "05. Hearing" and track(r["sub_category1"]):
            hearings[code][track(r["sub_category1"])][q] += v
        elif cat == "01. Claim" and r["sub_category1"] == "04. Mortgage and Landlord possession":
            claims[code][q][POSSESSION.get(r["sub_category2"], "other")] += v
        elif cat.startswith("08. Repossessions"):
            repos[code][q][POSSESSION.get(r["sub_category1"], "other")] += v
    return weeks, hearings, claims, repos, sorted(quarters)


def waiting(weeks_by_q, hearings_by_q, last4, shown, minimum):
    """12-month weighted average weeks, hearings, and the quarterly series. None if too few hearings."""
    n = sum(hearings_by_q[q] for q in last4)
    pairs = [(weeks_by_q[q], hearings_by_q[q]) for q in last4 if q in weeks_by_q and hearings_by_q[q] > 0]
    w = sum(h for _, h in pairs)
    if n < minimum or not w:
        return None
    return {
        "weeks": round(sum(x * h for x, h in pairs) / w, 1),
        "hearings12m": int(n),
        "series": [{"q": qlabel(q), "weeks": round(weeks_by_q[q], 1)} for q in shown if q in weeks_by_q],
    }


def possession_block(claims_by_q, repos_by_q, last4, shown):
    c12, r12 = Counter(), Counter()
    for q in last4:
        c12.update(claims_by_q[q])
        r12.update(repos_by_q[q])
    return {
        "claims12m": {k: int(c12[k]) for k in ("mortgage", "socialLandlord", "privateLandlord", "accelerated")},
        "claimsTotal12m": int(sum(c12.values())),
        "repossessions12m": {k: int(r12[k]) for k in POSSESSION.values()},
        "repossessionsTotal12m": int(sum(r12.values())),
        "series": [
            {"q": qlabel(q), "claims": int(sum(claims_by_q[q].values())),
             "repossessions": int(sum(repos_by_q[q].values()))}
            for q in shown
        ],
    }


def slugify(s: str) -> str:
    s = s.replace("’", "")
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def main():
    print("reading civil statistics…")
    weeks, hearings, claims, repos, quarters = read(os.path.join(CACHE, "civil_csvs.zip"))
    latest = max(q for q in weeks[None]["small"])  # newest quarter with national timeliness
    quarters = [q for q in quarters if q <= latest]
    last4 = quarters[-4:]
    shown = quarters[-4 * SERIES_YEARS:]
    period = period_label(last4[0], last4[-1])

    codes = {c[0] for c in COURTS} | NOT_LOCAL
    stray = sorted({k for k in hearings if k is not None and k not in codes
                    and sum(hearings[k]["small"][q] + hearings[k]["trial"][q] for q in last4) >= MIN_SMALL})
    if stray:
        print(f"note: court codes with hearings but not in county_courts.py: {stray}")

    # National: every court as MoJ counts them, including processing centres.
    nat_h = defaultdict(Counter)
    nat_c, nat_r = defaultdict(Counter), defaultdict(Counter)
    for code in hearings:
        for t in ("small", "trial"):
            nat_h[t].update(hearings[code][t])
    for code in claims:
        for q, c in claims[code].items():
            nat_c[q].update(c)
    for code in repos:
        for q, c in repos[code].items():
            nat_r[q].update(c)
    national = {
        "smallClaims": waiting(weeks[None]["small"], nat_h["small"], last4, shown, 0),
        "trials": waiting(weeks[None]["trial"], nat_h["trial"], last4, shown, 0),
        "possession": possession_block(nat_c, nat_r, last4, shown),
    }

    print(f"fetching {len(COURTS)} court records from GOV.UK (cached)…")
    courts = []
    for code, place, gslug in COURTS:
        fct = courts_fct.court(gslug)
        addr = next(iter(fct.get("addresses") or []), {})
        name = "Mayor’s and City of London Court" if place.startswith("Mayor") else f"{place} County Court"
        courts.append({
            "slug": slugify(name),
            "name": name,
            "place": place,
            "code": code,
            "govukName": fct.get("name"),
            "govukSlug": gslug,
            "closed": fct.get("open") is False,
            # Hears children cases, so it gets the family statistics (build_family.py).
            "family": "Children" in (fct.get("areas_of_law") or []),
            "address": {
                "lines": [l for l in (addr.get("address") or "").splitlines() if l.strip()],
                "town": addr.get("town"),
                "postcode": addr.get("postcode"),
            },
            "lat": fct.get("lat"),
            "lon": fct.get("lon"),
            "phones": [{"label": c["description"], "number": c["number"]} for c in fct.get("contacts") or []
                       if (c.get("description") or "").strip().upper() != "DX"],
            "emails": [{"label": e["description"], "address": e["address"]} for e in fct.get("emails") or []],
            "openingTimes": [{"label": o["description"], "hours": o["hours"]} for o in fct.get("opening_times") or []],
            "facilities": [{"name": f["name"], "detail": strip_html(f["description"])} for f in fct.get("facilities") or []],
            "smallClaims": waiting(weeks[code]["small"], hearings[code]["small"], last4, shown, MIN_SMALL),
            "trials": waiting(weeks[code]["trial"], hearings[code]["trial"], last4, shown, MIN_TRIALS),
            "possession": possession_block(claims[code], repos[code], last4, shown),
        })

    # Ranks: 1 = longest wait.
    ranked = {}
    for key in ("smallClaims", "trials"):
        pool = sorted([c for c in courts if c[key] and not c["closed"]], key=lambda c: -c[key]["weeks"])
        for i, c in enumerate(pool, 1):
            c[key]["rank"] = i
        ranked[key] = len(pool)

    courts_fct.keep_location(courts, OUT)
    out = {
        "generated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": {
            "release": CIVIL_RELEASE,
            "url": f"https://www.gov.uk/government/statistics/{CIVIL_RELEASE}",
            "publisher": "Ministry of Justice",
            "licence": "Open Government Licence v3.0",
        },
        "asOf": qlabel(latest),
        "period": period,
        "ranked": ranked,
        "minimums": {"smallClaims": MIN_SMALL, "trials": MIN_TRIALS},
        "national": national,
        "courts": sorted(courts, key=lambda c: c["name"]),
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
    with open(os.path.join(os.path.dirname(OUT), "county-slugs.json"), "w") as f:
        json.dump(sorted(c["slug"] for c in courts), f)
    n = national
    print(f"wrote {OUT}: {len(courts)} courts, {period}; national small claims {n['smallClaims']['weeks']} weeks, "
          f"trials {n['trials']['weeks']} weeks, possession claims {n['possession']['claimsTotal12m']}")


if __name__ == "__main__":
    main()
