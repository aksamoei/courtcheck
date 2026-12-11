"""Build data/crown-courts.json from MoJ criminal court statistics.

Inputs (pipeline/.cache/, see fetch.py):
  cc_rdos_tool.xlsx   receipts / disposals / open cases per Crown Court
  trials_tool.xlsx    trial effectiveness per Crown Court, with reasons
  cc_open_tool.xlsx   age of open cases per LCJB area (median/mean days)
Plus court details from GOV.UK Find a Court or Tribunal (courts_fct.py).

Run: python3 pipeline/build_crown.py
"""

import datetime as dt
import html
import json
import os
import re
from collections import Counter, defaultdict

import courts_fct
from fetch import CACHE, CCSQ_RELEASE
from pivot import num, rows, rows_with, year_of

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "crown-courts.json")

ALL = "00: All offences"
MIN_TRIALS = 100  # below this, rates are too noisy to rank

# MoJ name -> public display name (what people search for).
DISPLAY = {
    "Central Criminal Court": "Central Criminal Court (Old Bailey)",
    "Inner London Sessions House": "Inner London Crown Court",
    "Manchester Crown Sq": "Manchester Crown Court (Crown Square)",
    "Manchester Minshull St": "Manchester Crown Court (Minshull Street)",
    "Kingston Upon Hull": "Hull Crown Court",
    "Kingston Upon Thames": "Kingston upon Thames Crown Court",
    "Newcastle Upon Tyne": "Newcastle Crown Court",
    "Great Grimsby": "Grimsby Crown Court",
    "Stoke On Trent": "Stoke-on-Trent Crown Court",
    "Newport (Isle of Wight)": "Isle of Wight Crown Court",
}


def display_name(moj: str) -> str:
    return DISPLAY.get(moj, f"{moj} Crown Court")


def slugify(s: str) -> str:
    s = s.replace("(Old Bailey)", "").replace("(", "").replace(")", "")
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def qkey(r) -> tuple:
    return (year_of(r.get("year")), r.get("quarter") or "")


def qlabel(k: tuple) -> str:
    return f"{k[0]} {k[1]}"


Q_START = {"Q1": "January", "Q2": "April", "Q3": "July", "Q4": "October"}
Q_END = {"Q1": "March", "Q2": "June", "Q3": "September", "Q4": "December"}


def period_label(first: tuple, last: tuple) -> str:
    return f"{Q_START[first[1]]} {first[0]} to {Q_END[last[1]]} {last[0]}"


def strip_html(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def build_caseload(path):
    series = defaultdict(lambda: defaultdict(lambda: Counter()))  # court -> q -> rdos
    by_offence = defaultdict(Counter)  # (court, q) -> offence -> open
    meta = {}
    for r in rows(path):
        c = r["crown_court"] or "Unknown"
        meta[c] = (r["region"], r["lcjb_area"])
        k = qkey(r)
        if r["offence_group"] == ALL:
            series[c][k][r["rdos"]] += num(r["value"])
        elif r["rdos"] == "3. Open" and " - " not in r["offence_group"]:
            # skip sub-groups like "02: Sexual offences - Adult Rape" (already in their parent)
            by_offence[(c, k)][r["offence_group"]] += num(r["value"])
    return series, by_offence, meta


def build_trials(path):
    t = defaultdict(lambda: defaultdict(Counter))  # court -> q -> effectiveness
    reasons = defaultdict(lambda: defaultdict(Counter))  # court -> q -> reason (ineffective only)
    for r in rows(path):
        if r["court_type"] != "Crown" or r["offence_group"] != ALL:
            continue
        c = r["crown_court_and_magistrates_lja"] or "Unknown"
        k = qkey(r)
        v = num(r["value"])
        t[c][k][r["trial_effectiveness"]] += v
        if r["trial_effectiveness"].startswith("3"):
            reasons[c][k][r["reason"]] += v
    return t, reasons


def build_open_age(path):
    """Median/mean age (days) of open trial cases, per LCJB area, latest quarter."""
    latest = {}
    for r in rows_with(path, "2. open duration (median)", "3. open duration (mean)"):
        if r["offence_group"] != ALL or r["receipt_type"] != "02. Trials: total":
            continue
        k = qkey(r)
        area = r["geographic_area"]
        if area not in latest or k > latest[area][0]:
            latest[area] = (k, num(r["2. open duration (median)"]), num(r["3. open duration (mean)"]))
    return latest


def trial_summary(counts: Counter) -> dict:
    eff, cr, ineff = (counts["1: Effective trials"], counts["2: Cracked trials"],
                      counts["3: Ineffective trials"])
    listed = eff + cr + ineff  # MoJ excludes vacated trials from the total
    return {
        "listed": int(listed), "effective": int(eff), "cracked": int(cr),
        "ineffective": int(ineff), "vacated": int(counts["4: Vacated trials"]),
        "effectiveRate": round(eff / listed, 4) if listed else None,
        "ineffectiveRate": round(ineff / listed, 4) if listed else None,
    }


def clean_reason(r: str) -> str:
    return re.sub(r"^\d+\.\s*Ineffective reason:\s*", "", r)


def main():
    print("reading caseload…")
    series, by_offence, meta = build_caseload(os.path.join(CACHE, "cc_rdos_tool.xlsx"))
    print("reading trials…")
    trials, reasons = build_trials(os.path.join(CACHE, "trials_tool.xlsx"))
    print("reading open-case age…")
    open_age = build_open_age(os.path.join(CACHE, "cc_open_tool.xlsx"))

    all_q = sorted({k for c in series.values() for k in c})
    latest = all_q[-1]
    last4 = all_q[-4:]
    year_ago = all_q[-5] if len(all_q) >= 5 else None
    trial_q = sorted({k for c in trials.values() for k in c})
    trial_last4 = trial_q[-4:]
    trial_period = period_label(trial_last4[0], trial_last4[-1])

    courts = []
    nat_open = nat_rec4 = 0.0
    nat_trials = Counter()
    nat_reasons = Counter()
    for moj in sorted(set(series) | set(trials)):
        s = series[moj]
        open_now = s[latest]["3. Open"]
        rec4 = sum(s[k]["1. Receipts"] for k in last4)
        disp4 = sum(s[k]["2. Disposals"] for k in last4)
        nat_open += open_now
        nat_rec4 += rec4

        tc = Counter()
        rc = Counter()
        for k in trial_last4:
            tc.update(trials[moj][k])
            rc.update(reasons[moj][k])
        nat_trials.update(tc)
        nat_reasons.update(rc)
        if moj == "Unknown":
            continue  # counted nationally, but not a court
        yearly = []
        for y in sorted({k[0] for k in trials[moj]}):
            yc = Counter()
            for k, v in trials[moj].items():
                if k[0] == y:
                    yc.update(v)
            # only complete years
            if sum(1 for k in trials[moj] if k[0] == y) == 4:
                ts = trial_summary(yc)
                yearly.append({"year": y, "ineffectiveRate": ts["ineffectiveRate"], "listed": ts["listed"]})

        region, lcjb = meta[moj]
        age = open_age.get(lcjb)

        slug_fct = courts_fct.find_slug(moj)
        fct = courts_fct.court(slug_fct) if slug_fct else {}
        addr = next(iter(fct.get("addresses") or []), {})
        name = display_name(moj)

        courts.append({
            "slug": slugify(name),
            "name": name,
            "mojName": moj,
            "region": region,
            "lcjb": lcjb,
            "govukSlug": slug_fct,
            # GOV.UK marks courts that no longer sit as closed; keep the page so searches land somewhere useful
            "closed": fct.get("open") is False,
            "lastActive": next((qlabel(k) for k in reversed(all_q)
                                if any(int(s[k][f]) for f in ("1. Receipts", "2. Disposals", "3. Open"))), None),
            "address": {
                "lines": [l for l in (addr.get("address") or "").splitlines() if l.strip()],
                "town": addr.get("town"),
                "postcode": addr.get("postcode"),
            },
            "lat": fct.get("lat"),
            "lon": fct.get("lon"),
            # DX is a document exchange address, not a phone number
            "phones": [{"label": c["description"], "number": c["number"]} for c in fct.get("contacts") or []
                       if (c.get("description") or "").strip().upper() != "DX"],
            "emails": [{"label": e["description"], "address": e["address"]} for e in fct.get("emails") or []],
            "openingTimes": [{"label": o["description"], "hours": o["hours"]} for o in fct.get("opening_times") or []],
            "facilities": [{"name": f["name"], "detail": strip_html(f["description"])} for f in fct.get("facilities") or []],
            "caseload": {
                "asOf": qlabel(latest),
                "open": int(open_now),
                "openYearAgo": int(s[year_ago]["3. Open"]) if year_ago else None,
                "receipts12m": int(rec4),
                "disposals12m": int(disp4),
                "backlogMonths": round(open_now / (rec4 / 12), 1) if rec4 else None,
                "series": [
                    {"q": qlabel(k), "receipts": int(s[k]["1. Receipts"]),
                     "disposals": int(s[k]["2. Disposals"]), "open": int(s[k]["3. Open"])}
                    for k in all_q if k[0] >= latest[0] - 4
                ],
                "openByOffence": [
                    {"group": re.sub(r"^\d+:\s*", "", g), "open": int(v)}
                    for g, v in by_offence[(moj, latest)].most_common() if v > 0
                ],
            },
            "trials": {
                "period": trial_period,
                **trial_summary(tc),
                "topIneffectiveReasons": [
                    {"reason": clean_reason(r), "count": int(v)} for r, v in rc.most_common(5) if v > 0
                ],
                "yearly": yearly,
            },
            "areaOpenAge": {
                "area": lcjb,
                "medianDays": age[1] if age else None,
                "meanDays": age[2] if age else None,
                "asOf": qlabel(age[0]) if age else None,
            },
        })

    # Ranks: 1 = worst.
    ranked = sorted([c for c in courts if c["caseload"]["backlogMonths"] is not None],
                    key=lambda c: -c["caseload"]["backlogMonths"])
    for i, c in enumerate(ranked, 1):
        c["caseload"]["backlogRank"] = i
    ranked = sorted([c for c in courts if c["trials"]["listed"] >= MIN_TRIALS],
                    key=lambda c: -c["trials"]["ineffectiveRate"])
    for i, c in enumerate(ranked, 1):
        c["trials"]["ineffectiveRank"] = i
    for c in courts:
        c["trials"].setdefault("ineffectiveRank", None)

    nat_age = open_age.get("England and Wales") or open_age.get("England")
    out = {
        "generated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": {
            "release": CCSQ_RELEASE,
            "url": f"https://www.gov.uk/government/statistics/{CCSQ_RELEASE}",
            "publisher": "Ministry of Justice",
            "licence": "Open Government Licence v3.0",
        },
        "rankedCourts": {"backlog": len([c for c in courts if "backlogRank" in c["caseload"]]),
                         "trials": len(ranked)},
        "national": {
            "asOf": qlabel(latest),
            "open": int(nat_open),
            "receipts12m": int(nat_rec4),
            "backlogMonths": round(nat_open / (nat_rec4 / 12), 1),
            "trials": {"period": trial_period, **trial_summary(nat_trials)},
            "topIneffectiveReasons": [
                {"reason": clean_reason(r), "count": int(v)} for r, v in nat_reasons.most_common(5)
            ],
            "openMedianDays": nat_age[1] if nat_age else None,
        },
        "courts": sorted(courts, key=lambda c: c["name"]),
    }
    courts_fct.keep_location(courts, OUT)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)
    # Tiny list for proxy.ts, so unknown court URLs get a real 404 before streaming.
    with open(os.path.join(os.path.dirname(OUT), "court-slugs.json"), "w") as f:
        json.dump(sorted(c["slug"] for c in courts), f)
    print(f"wrote {OUT}: {len(courts)} courts, latest {qlabel(latest)}, national open {int(nat_open)}")


if __name__ == "__main__":
    main()
