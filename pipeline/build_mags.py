"""Build data/magistrates-courts.json from MoJ criminal court statistics.

Inputs (pipeline/.cache/, see fetch.py):
  mags_rdos_tool.xlsx  receipts / disposals / open cases per local justice area (LJA)
  trials_tool.xlsx     trial effectiveness per LJA, with reasons
  ccsq_transparency.zip  (mags_timeliness_*.csv) time from offence and charge to completion, per LCJB area
Plus the court list in mags_courts.py and court details from GOV.UK Find a
Court or Tribunal (courts_fct.py).

Figures are for the whole LJA: courts in the same LJA share them.
Caseload excludes Single Justice Procedure (SJP) cases, which are decided on
paper without a hearing; their open count is reported separately.

Run: python3 pipeline/build_mags.py
"""

import csv
import datetime as dt
import io
import json
import os
import re
import shutil
import subprocess
import zipfile
from collections import Counter, defaultdict

import courts_fct
from build_crown import clean_reason, period_label, qlabel, strip_html, trial_summary
from fetch import CACHE, CCSQ_RELEASE
from mags_courts import COURTS
from pivot import num, rows, year_of

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "magistrates-courts.json")

ALL = "00: All offences"
NOT_SJP = "Not Single Justice Procedure"
MIN_TRIALS = 100  # below this, rates are too noisy to rank
MIN_TIMELINESS = 30  # fewest completed cases we'll quote a median for

CASE_TYPES = {
    "01. Triable-either-way": "Either-way offences",
    "02. Indictable only": "Indictable-only offences (sent to the Crown Court)",
    "03. Summary motoring": "Motoring offences",
    "04. Summary non-motoring": "Other summary offences",
    "05. Breaches": "Breaches of court orders",
}


def slugify(s: str) -> str:
    s = s.replace("’", "")
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def area_name(lja: str) -> str:
    return re.sub(r"\s+LJA$", "", lja)


def build_caseload(path):
    series = defaultdict(lambda: defaultdict(Counter))  # lja -> q -> rdos (not SJP)
    by_type = defaultdict(Counter)  # (lja, q) -> case type -> open (not SJP)
    sjp_open = defaultdict(Counter)  # lja -> q -> open SJP
    meta = {}
    for r in rows(path):
        lja = r["LJA"] or "Unknown"
        k = (year_of(r["Year"]), r["Quarter"])
        v = num(r["value"])
        if r["Single Justice Procedure"] == NOT_SJP:
            series[lja][k][r["RDOS"]] += v
            if r["RDOS"] == "3. Open":
                by_type[(lja, k)][r["Case Type"]] += v
        elif r["RDOS"] == "3. Open":
            sjp_open[lja][k] += v
        if lja not in meta or k >= meta[lja][0]:
            meta[lja] = (k, r["Region"], r["LCJB"])
    return series, by_type, sjp_open, {l: m[1:] for l, m in meta.items()}


def build_trials(path):
    t = defaultdict(lambda: defaultdict(Counter))  # lja -> q -> effectiveness
    reasons = defaultdict(lambda: defaultdict(Counter))
    for r in rows(path):
        if r["court_type"] != "Magistrates" or r["offence_group"] != ALL:
            continue
        lja = r["crown_court_and_magistrates_lja"] or "Unknown"
        k = (year_of(r["year"]), r["quarter"])
        v = num(r["value"])
        t[lja][k][r["trial_effectiveness"]] += v
        if r["trial_effectiveness"].startswith("3"):
            reasons[lja][k][r["reason"]] += v
    return t, reasons


TIME_CASES = {"01. All cases closed": "all", "02a. Trials: not guilty plea": "notGuilty"}


def timeliness_rows(zip_path):
    """Rows of the magistrates' timeliness CSV inside MoJ's transparency zip. Python's zipfile
    can't read its Deflate64 compression, so this streams it through unzip (or 7z)."""
    with zipfile.ZipFile(zip_path) as z:
        names = [n for n in z.namelist() if re.fullmatch(r"mags_timeliness_\d{4}_?Q\d\.csv", n)]
    if len(names) != 1:
        raise SystemExit(f"{zip_path}: expected one mags_timeliness CSV, found {names}")
    if shutil.which("unzip"):
        cmd = ["unzip", "-p", zip_path, names[0]]
    elif shutil.which("7z") or shutil.which("7za"):
        cmd = [shutil.which("7z") or shutil.which("7za"), "e", "-so", zip_path, names[0]]
    else:
        raise SystemExit("Install unzip (sudo apt install unzip) to read the MoJ transparency zip.")
    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
        yield from csv.DictReader(io.TextIOWrapper(proc.stdout, encoding="utf-8-sig"))
    if proc.returncode:
        raise SystemExit(f"{cmd[0]} failed reading {names[0]} ({proc.returncode})")


def timeliness_area(r):
    """The area a timeliness row covers: an LCJB, "England and Wales", or None for others."""
    if r["Region"] == "All" and r["LCJB"] == "All":
        return "England and Wales"
    return r["LCJB"] if r["LCJB"].endswith("LCJB") else None


def build_timeliness(zip_path):
    """Latest-quarter medians (days), per LCJB area and nationally, for cases with a hearing."""
    best = {}  # (area, kind) -> (quarter, record)
    for r in timeliness_rows(zip_path):
        if (r["Annual or quarterly"] != "Quarterly" or r["Offence group"] != ALL
                or r["Single Justice Procedure"] != "03. Not Single Justice Procedure"
                or r["Case type"] not in TIME_CASES):
            continue
        area = timeliness_area(r)
        if area is None:
            continue
        k = (year_of(r["Year"]), r["Quarter"])
        key = (area, TIME_CASES[r["Case type"]])
        if key not in best or k > best[key][0]:
            best[key] = (k, {
                "cases": int(num(r["Number of defendants whose cases have completed"])),
                "chargeToCompletion": num(r["Charge to completion (Median)"]),
                "offenceToCompletion": num(r["Offence to completion (Median)"]),
                "chargeToFirstListing": num(r["Charge to first listing (Median)"]),
            })
    out = defaultdict(dict)
    for (area, kind), (k, rec) in best.items():
        out[area]["asOf"] = qlabel(k)
        out[area][kind] = rec if rec["cases"] >= MIN_TIMELINESS else None
    return out


def caseload_block(s, by_type, sjp, lja, all_q):
    latest, last4 = all_q[-1], all_q[-4:]
    year_ago = all_q[-5] if len(all_q) >= 5 else None
    open_now = s[latest]["3. Open"]
    rec4 = sum(s[k]["1. Receipts"] for k in last4)
    disp4 = sum(s[k]["2. Disposals"] for k in last4)
    return {
        "asOf": qlabel(latest),
        "open": int(open_now),
        "openYearAgo": int(s[year_ago]["3. Open"]) if year_ago else None,
        "sjpOpen": int(sjp[latest]),
        "receipts12m": int(rec4),
        "disposals12m": int(disp4),
        "backlogMonths": round(open_now / (rec4 / 12), 1) if rec4 else None,
        "series": [
            {"q": qlabel(k), "receipts": int(s[k]["1. Receipts"]),
             "disposals": int(s[k]["2. Disposals"]), "open": int(s[k]["3. Open"])}
            for k in all_q if k[0] >= latest[0] - 4
        ],
        "openByType": [
            {"type": CASE_TYPES.get(t, t), "open": int(v)}
            for t, v in by_type[(lja, latest)].most_common() if v > 0 and t in CASE_TYPES
        ],
    }


def trials_block(t, rs, quarters, period):
    tc, rc = Counter(), Counter()
    for k in quarters:
        tc.update(t[k])
        rc.update(rs[k])
    return {
        "period": period,
        **trial_summary(tc),
        "topIneffectiveReasons": [
            {"reason": clean_reason(r), "count": int(v)} for r, v in rc.most_common(5) if v > 0
        ],
    }


def main():
    print("reading caseload…")
    series, by_type, sjp_open, meta = build_caseload(os.path.join(CACHE, "mags_rdos_tool.xlsx"))
    print("reading trials…")
    trials, reasons = build_trials(os.path.join(CACHE, "trials_tool.xlsx"))
    print("reading timeliness…")
    timeliness = build_timeliness(os.path.join(CACHE, "ccsq_transparency.zip"))

    all_q = sorted({k for a in series.values() for k in a})
    trial_q = sorted({k for a in trials.values() for k in a})
    trial_last4 = trial_q[-4:]
    trial_period = period_label(trial_last4[0], trial_last4[-1])

    ljas = sorted({c[2] for c in COURTS})
    missing = [l for l in ljas if l not in series or l not in trials]
    if missing:
        raise SystemExit(f"LJAs missing from the statistics (renamed?): {missing}")

    areas = {}
    for lja in ljas:
        region, lcjb = meta[lja]
        areas[lja] = {
            "name": area_name(lja),
            "region": region,
            "lcjb": lcjb,
            "caseload": caseload_block(series[lja], by_type, sjp_open[lja], lja, all_q),
            "trials": trials_block(trials[lja], reasons[lja], trial_last4, trial_period),
        }

    # Ranks across LJAs: 1 = worst.
    ranked = sorted([a for a in areas.values() if a["caseload"]["backlogMonths"] is not None],
                    key=lambda a: -a["caseload"]["backlogMonths"])
    for i, a in enumerate(ranked, 1):
        a["caseload"]["backlogRank"] = i
    ranked_t = sorted([a for a in areas.values() if a["trials"]["listed"] >= MIN_TRIALS],
                      key=lambda a: -a["trials"]["ineffectiveRate"])
    for i, a in enumerate(ranked_t, 1):
        a["trials"]["ineffectiveRank"] = i
    for a in areas.values():
        a["caseload"].setdefault("backlogRank", None)
        a["trials"].setdefault("ineffectiveRank", None)

    # National: every LJA, including "Unknown", as MoJ counts them.
    nat = defaultdict(Counter)
    for s in series.values():
        for k, c in s.items():
            nat[k].update(c)
    nat_sjp = Counter()
    for s in sjp_open.values():
        nat_sjp.update(s)
    nat_type = Counter()
    for (l, k), c in by_type.items():
        if k == all_q[-1]:
            nat_type.update(c)
    nat_by_type = {("ALL", all_q[-1]): nat_type}
    nat_t, nat_r = defaultdict(Counter), defaultdict(Counter)
    for lja in trials:
        for k in trial_last4:
            nat_t[k].update(trials[lja][k])
            nat_r[k].update(reasons[lja][k])

    print(f"fetching {len(COURTS)} court records from GOV.UK (cached)…")
    courts = []
    for place, gslug, lja in COURTS:
        fct = courts_fct.court(gslug)
        addr = next(iter(fct.get("addresses") or []), {})
        name = f"{place} Magistrates’ Court"
        courts.append({
            "slug": slugify(place) + "-magistrates-court",
            "name": name,
            "place": place,
            "govukName": fct.get("name"),
            "govukSlug": gslug,
            "lja": lja,
            "closed": fct.get("open") is False,
            "otherTypes": [t for t in fct.get("types") or [] if t != "Magistrates' Court"],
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
        })

    nat_time = timeliness.get("England and Wales", {})
    out = {
        "generated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": {
            "release": CCSQ_RELEASE,
            "url": f"https://www.gov.uk/government/statistics/{CCSQ_RELEASE}",
            "publisher": "Ministry of Justice",
            "licence": "Open Government Licence v3.0",
        },
        "rankedAreas": {"backlog": len(ranked), "trials": len(ranked_t)},
        "national": {
            "caseload": caseload_block(nat, nat_by_type, nat_sjp, "ALL", all_q),
            "trials": trials_block(nat_t, nat_r, trial_last4, trial_period),
            "timeliness": nat_time,
        },
        "areas": areas,
        "timeliness": {k: v for k, v in timeliness.items() if k.endswith("LCJB")},
        "courts": sorted(courts, key=lambda c: c["name"]),
    }
    courts_fct.keep_location(courts, OUT)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
    with open(os.path.join(os.path.dirname(OUT), "mags-slugs.json"), "w") as f:
        json.dump(sorted(c["slug"] for c in courts), f)
    c = out["national"]["caseload"]
    print(f"wrote {OUT}: {len(courts)} courts in {len(areas)} areas, latest {c['asOf']}, "
          f"national open {c['open']} (+{c['sjpOpen']} SJP)")


if __name__ == "__main__":
    main()
