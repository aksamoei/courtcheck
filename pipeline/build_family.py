"""Build data/family-courts.json from MoJ Family Court Statistics Quarterly.

Input (pipeline/.cache/, see fetch.py):
  family_csvs.zip  FCSQ CSVs:
    "Children Act 26 Weeks"         cases closed each quarter, with mean and median weeks and the
                                    share closed within 26 weeks, per DFJ area, region and nationally
    "Children Act Open Caseload"    open cases by how long they have been open, same breakdown
Plus data/county-courts.json (run build_county.py first) and family_areas.py, which places each
county court that hears children cases in a DFJ area, or in its region where the area isn't clear.

Two kinds of case:
  child arrangements  private law: usually separated parents disagreeing about who a child lives
                      with or spends time with
  care                public law care and supervision cases brought by councils
12-month figures combine the last four quarters, weighted by the cases closed in each, which is
exact for the mean and for the share within 26 weeks. The median is for the latest quarter only.

Run: python3 pipeline/build_family.py
"""

import csv
import datetime as dt
import io
import json
import os
import re
import zipfile
from collections import defaultdict

from build_crown import period_label
from family_areas import AREA
from fetch import CACHE, FAMILY_RELEASE

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "family-courts.json")
COUNTY = os.path.join(ROOT, "data", "county-courts.json")

KINDS = {  # (Case_Type, Type) -> key
    ("Children Act (Private)", "2 Private Law"): "childArrangements",
    ("Children Act (Public)", "1 Care/Supervision"): "care",
}
MIN_CASES = {"childArrangements": 100, "care": 40}  # fewest closed in a year we'll quote figures for
MIN_MEDIAN = 30  # fewest closed in the latest quarter we'll quote its median for
SERIES_YEARS = 4
NATIONAL = "England and Wales"


def csv_rows(zip_path, pattern):
    with zipfile.ZipFile(zip_path) as z:
        names = [n for n in z.namelist() if re.fullmatch(pattern, os.path.basename(n))]
        if len(names) != 1:
            raise SystemExit(f"{zip_path}: expected one file matching {pattern!r}, found {names}")
        with z.open(names[0]) as f:
            yield from csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig"))


def num(v):
    return None if v in (None, "", "NULL", "[c]", "[x]") else float(v)


def qkey(s: str):
    """'2026-Q2' -> ('2026', 'Q2')"""
    y, q = s.split("-")
    return (y, q)


def place(r, region_col, area_col):
    """National, region or DFJ area name for a row, as one key."""
    if r[region_col] == NATIONAL:
        return NATIONAL
    return r[region_col] if r[area_col] == "All" else r[area_col]


def read_durations(zip_path):
    """d[kind][place][q] = {cases, mean, median, within26}; region of each area."""
    d = defaultdict(lambda: defaultdict(dict))
    region = {}
    for r in csv_rows(zip_path, r"CSV Children Act 26 Weeks .*\.csv"):
        kind = KINDS.get((r["Case_Type"], r["Type"]))
        if not kind or not re.fullmatch(r"\d{4}-Q\d", r["quarter"] or ""):
            continue
        p = place(r, "Region", "DFJ")
        if r["DFJ"] not in ("All", "Other and unknown"):
            region[r["DFJ"]] = r["Region"]
        if r["DFJ"] == "Other and unknown":
            continue
        cases = num(r["Number_of_disposals"])
        if not cases:
            continue
        d[kind][p][qkey(r["quarter"])] = {
            "cases": cases,
            "mean": num(r["Mean_duration"]),
            "median": num(r["Median_duration"]),
            "within26": num(r["Percentage_Disposed_in_26_weeks"]),
        }
    return d, region


def read_open(zip_path):
    """open[place] = (quarter, total, over a year), latest quarter, private law only."""
    out = {}
    for r in csv_rows(zip_path, r"CSV Children Act Open Caseload .*\.csv"):
        if r["case_type"] != "Private law" or r["quarter"] in ("", "NULL") or r["dfj"] == "Other and unknown":
            continue
        k = (r["year"], "Q" + r["quarter"])
        p = place(r, "Region", "dfj")
        total = num(r["total_open_caseload"])
        over = sum(num(r[c]) or 0 for c in ("open_caseload_52w_to_90w", "open_caseload_over_90w",
                                            "open_caseload_52w_to_100w", "open_caseload_over_100w"))
        if total and (p not in out or k > out[p][0]):
            out[p] = (k, total, over)
    return out


def block(by_q, last4, shown, minimum):
    rows = [by_q[q] for q in last4 if q in by_q and by_q[q]["mean"] is not None]
    n = sum(r["cases"] for r in rows)
    if n < minimum:
        return None
    latest = by_q.get(last4[-1])
    return {
        "weeks": round(sum(r["mean"] * r["cases"] for r in rows) / n, 1),
        "within26": round(sum((r["within26"] or 0) * r["cases"] for r in rows) / n, 3),
        "cases12m": int(n),
        "medianLatest": round(latest["median"], 1)
        if latest and latest["median"] is not None and latest["cases"] >= MIN_MEDIAN else None,
        "series": [{"q": f"{q[0]} {q[1]}", "weeks": round(by_q[q]["mean"], 1), "cases": int(by_q[q]["cases"])}
                   for q in shown if q in by_q and by_q[q]["mean"] is not None],
    }


def open_block(o):
    if not o:
        return None
    k, total, over = o
    return {"asOf": f"{k[0]} {k[1]}", "open": int(total), "overYear": int(over), "overYearShare": round(over / total, 3)}


def main():
    zip_path = os.path.join(CACHE, "family_csvs.zip")
    print("reading family statistics…")
    durations, area_region = read_durations(zip_path)
    opens = read_open(zip_path)
    quarters = sorted(durations["childArrangements"][NATIONAL])
    last4, shown = quarters[-4:], quarters[-4 * SERIES_YEARS:]

    def figures(p):
        return {
            **{k: block(durations[k].get(p, {}), last4, shown, MIN_CASES[k] if p != NATIONAL else 0) for k in KINDS.values()},
            "openChildArrangements": open_block(opens.get(p)),
        }

    areas = {a: {"region": r, **figures(a)} for a, r in sorted(area_region.items())}
    regions = {r: figures(r) for r in sorted(set(area_region.values()))}
    ranked = {}
    for k in KINDS.values():
        pool = sorted([a for a in areas.values() if a[k]], key=lambda a: -a[k]["weeks"])
        for i, a in enumerate(pool, 1):
            a[k]["rank"] = i
        ranked[k] = len(pool)

    county = json.load(open(COUNTY))
    courts = {}
    for c in county["courts"]:
        if not c.get("family") or c.get("closed"):
            continue
        if c["code"] not in AREA:
            raise SystemExit(f"family_areas.py: no area for {c['name']} (court code {c['code']}): add one")
        kind, name = AREA[c["code"]]
        if (kind == "area" and name not in areas) or (kind == "region" and name not in regions):
            raise SystemExit(f"family_areas.py: {c['name']} -> {name}, which isn't in the statistics")
        courts[c["slug"]] = {"kind": kind, "name": name}

    out = {
        "generated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": {
            "release": FAMILY_RELEASE,
            "url": f"https://www.gov.uk/government/statistics/{FAMILY_RELEASE}",
            "publisher": "Ministry of Justice",
            "licence": "Open Government Licence v3.0",
        },
        "asOf": f"{last4[-1][0]} {last4[-1][1]}",
        "period": period_label(last4[0], last4[-1]),
        "minimums": MIN_CASES,
        "ranked": ranked,
        "national": figures(NATIONAL),
        "regions": regions,
        "areas": areas,
        "courts": courts,
    }
    with open(OUT, "w") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
    n = out["national"]
    print(f"wrote {OUT}: {len(areas)} areas, {len(courts)} courts, {out['period']}; child arrangements "
          f"{n['childArrangements']['weeks']} weeks average, care {n['care']['weeks']} weeks")


if __name__ == "__main__":
    main()
