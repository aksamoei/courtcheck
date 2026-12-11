"""Court details from GOV.UK "Find a court or tribunal" (FCT), and MoJ Crown Court name matching.

FCT moved to a new data format in late 2026 (courtAddresses, courtOpeningHours, yes/no
facility flags…). court() converts it to the older shape the builders read, so cached
records in either format work. Records are cached in pipeline/.cache/fct/ and fetched
again once they are a week old, so each refresh picks up GOV.UK's current details.
Hand-checked matches that name search gets wrong go in OVERRIDES.
"""

import json
import os
import re
import time
import urllib.error
import urllib.request
from typing import Optional

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, ".cache", "fct")
BASE = "https://www.find-court-tribunal.service.gov.uk"
UA = {"User-Agent": "courtcheck-pipeline/0.1"}
MAX_AGE = 7 * 24 * 3600  # seconds before a cached record is fetched again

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
    # Name search misses these in the 2026 FCT data, or prefers another building.
    "Exeter": "exeter-law-courts",
    "Mold": "mold-justice-centre",
    "Salisbury": "salisbury-law-courts",
    "Preston": "preston-combined-court-centre",
    # Warwick Crown Court sits in the Warwickshire Justice Centre, Leamington Spa.
    "Warwick": "warwickshire-justice-centre",
    # Closed; GOV.UK removed their records, and court() reports a missing record as closed.
    "Blackfriars": "blackfriars-crown-court",
    "Dorchester": "dorchester-crown-court",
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
        except Exception as e:
            if attempt == 2 or getattr(e, "code", None) == 404:
                raise
            time.sleep(3)


def _cached(name: str, url: str):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name + ".json")
    if os.path.exists(path) and time.time() - os.path.getmtime(path) < MAX_AGE:
        with open(path) as f:
            return json.load(f)
    try:
        data = _get(url)
    except Exception as e:
        # GOV.UK unreachable: keep what we had. A 404 is real (the record went), so pass it on.
        if os.path.exists(path) and getattr(e, "code", None) != 404:
            print(f"  using cached {name}: could not fetch {url} ({e})")
            with open(path) as f:
                return json.load(f)
        raise
    with open(path, "w") as f:
        json.dump(data, f)
    return data


def all_courts() -> list:
    """Every FCT record (the search endpoint returns them all, whatever the query)."""
    data = _cached("all-courts", f"{BASE}/search/results.json?q=court")
    return [r["court"] for r in data if r.get("court")]


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", (s or "").lower())


def court(slug: str) -> dict:
    """The court's FCT record in the older shape: name, slug, open, lat, lon, types,
    addresses, contacts, emails, opening_times, facilities. {} if GOV.UK has no such court."""
    try:
        raw = _cached("court-" + slug, f"{BASE}/courts/{slug}.json")
    except urllib.error.HTTPError as e:
        if e.code != 404:
            raise
        # Slugs were tidied in the move ("cardiff--magistrates-court" -> "cardiff-magistrates-court").
        alt = re.sub(r"-{2,}", "-", slug)
        if alt != slug:
            return court(alt)
        # Records of courts that have closed are removed. The builders read this as closed;
        # check the build's diff, as a renamed slug would look the same.
        print(f"  GOV.UK has no court {slug}: treating it as closed")
        return {"slug": slug, "open": False}
    return legacy(raw) if "courtAddresses" in raw else raw


# --- new FCT format -> older shape -------------------------------------------------------

DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]


def _time(t: str) -> str:
    h, m = int(t[:2]), t[3:5]
    suffix = "pm" if h >= 12 else "am"
    return f"{h % 12 or 12}{'' if m == '00' else ':' + m}{suffix}"


def _days(days: list) -> str:
    if "EVERYDAY" in days:
        return "Monday to Friday"  # how GOV.UK itself shows EVERYDAY
    idx = sorted(DAYS.index(d) for d in days if d in DAYS)
    runs, start = [], None
    for n, i in enumerate(idx):
        if start is None:
            start = i
        if n + 1 == len(idx) or idx[n + 1] != i + 1:
            a, b = DAYS[start].capitalize(), DAYS[i].capitalize()
            runs.append(a if start == i else f"{a} to {b}" if i - start > 1 else f"{a} and {b}")
            start = None
    return ", ".join(runs)


def _hours(details: list) -> str:
    by_time = {}
    for d in details:
        by_time.setdefault((d["openingTime"], d["closingTime"]), []).append(d["dayOfWeek"])
    return ", ".join(f"{_days(days)} {_time(o)} to {_time(c)}" for (o, c), days in by_time.items())


# Some Welsh courts give the Welsh town name in the English address field.
WELSH_TOWNS = {"Caerdydd": "Cardiff", "Abertawe": "Swansea", "Casnewydd": "Newport", "Wrecsam": "Wrexham",
               "Caerfyrddin": "Carmarthen", "Aberhonddu": "Brecon", "Pen-y-bont ar Ogwr": "Bridgend",
               "Hwlffordd": "Haverfordwest", "Yr Wyddgrug": "Mold", "Castell-nedd": "Neath"}

HEARING = {
    "HEARING_LOOP_SYSTEMS": "Hearing loop systems are available at this court.",
    "INFRARED_SYSTEMS": "Infrared systems are available at this court.",
    "INFRARED_SYSTEMS_AND_HEARING_LOOP_SYSTEMS": "Infrared and hearing loop systems are available at this court.",
}


def _facilities(c: dict) -> list:
    """Yes/no flags as the name-and-sentence list the site shows, in GOV.UK's own words."""
    out = []
    add = lambda name, text: out.append({"name": name, "description": text})
    acc = next(iter(c.get("courtAccessibilityOptions") or []), {})
    fac = next(iter(c.get("courtFacilities") or []), {})
    pro = next(iter(c.get("courtProfessionalInformation") or []), {})
    if acc:
        add("Accessible parking", "Accessible parking is available at the court." if acc.get("accessibleParking")
            else "No accessible parking at the court. Check with the court for options.")
        if acc.get("accessibleToiletDescription"):
            add("Accessible toilet", acc["accessibleToiletDescription"])
        if acc.get("accessibleEntrance"):
            add("Accessible entrance", "Step free access between the street and the courtrooms.")
        if acc.get("lift"):
            w, kg = acc.get("liftDoorWidth"), acc.get("liftDoorLimit")
            extra = f" The doors are {w}cm wide and have a weight limit of {kg}kg." if w and kg else ""
            add("Lift", "Courtrooms accessible by lift." + extra)
        if acc.get("hearingEnhancementEquipment") in HEARING:
            add("Hearing enhancement equipment", HEARING[acc["hearingEnhancementEquipment"]])
    if fac:
        add("Parking", "Parking is available at the court." if fac.get("parking")
            else "No parking at the court. Check online for nearby options.")
        food = [label for key, label in (("freeWaterDispensers", "free water dispensers"),
                                          ("snackVendingMachines", "snack vending machines"),
                                          ("drinkVendingMachines", "drink vending machines"),
                                          ("cafeteria", "a cafeteria")) if fac.get(key)]
        if food:
            text = ", ".join(food[:-1]) + (" and " if len(food) > 1 else "") + food[-1]
            add("Food and drink", text[0].upper() + text[1:] + ".")
        if fac.get("waitingArea") or fac.get("waitingAreaChildren"):
            add("Waiting areas", "Separate waiting areas are available"
                + (", including one for children." if fac.get("waitingAreaChildren") else "."))
        if fac.get("babyChanging"):
            add("Baby changing facility", "Baby changing facilities are available.")
        if fac.get("wifi"):
            add("Wifi", "Wifi is available.")
    if acc.get("quietRoom") or fac.get("quietRoom"):
        add("Quiet room", "A quiet room is available for people of all faiths or none, for prayer, reflection or quiet.")
    if pro.get("interviewRooms"):
        n = pro.get("interviewRoomCount")
        add("Interview room", f"{n} interview room{'s' if n != 1 else ''} available." if n else "Interview rooms are available.")
    if pro.get("videoHearings"):
        add("Video hearing", "Video hearing facilities are available at the court.")
    return out


def legacy(c: dict) -> dict:
    addrs = c.get("courtAddresses") or []
    order = {"VISIT_OR_CONTACT_US": 0, "VISIT_US": 1, "WRITE_TO_US": 2}
    addrs = sorted(addrs, key=lambda a: order.get(a.get("addressType"), 3))
    visit = addrs[0] if addrs else {}
    # The first line often just repeats the court's name.
    lines = [l for l in (visit.get("addressLine1"), visit.get("addressLine2")) if l and l.strip()]
    name_n = _norm(c.get("name"))
    lines = [l for l in lines if not (_norm(l) and (_norm(l) in name_n or name_n in _norm(l)))]
    types = []
    for a in addrs:
        for t in a.get("courtTypes") or []:
            if t["name"] not in types:
                types.append(t["name"])
    contacts = c.get("courtContactDetails") or []
    label = lambda x: (x.get("courtContactDescription") or {}).get("name") or "Enquiries"
    hours = [{"description": o["openingHourType"]["name"], "hours": _hours(o["openingTimesDetails"])}
             for o in c.get("courtOpeningHours") or [] if o.get("openingTimesDetails")]
    for o in c.get("courtCounterServiceOpeningHours") or []:
        if o.get("counterService") and o.get("openingTimesDetails"):
            note = " (by appointment)" if o.get("appointmentNeeded") else ""
            hours.append({"description": "Counter open" + note, "hours": _hours(o["openingTimesDetails"])})
    return {
        "name": c.get("name"),
        "slug": c.get("slug"),
        "open": c.get("open"),
        "lat": visit.get("lat"),
        "lon": visit.get("lon"),
        "types": types,
        "areas_of_law": [x["name"] for g in c.get("courtAreasOfLaw") or [] for x in g.get("areasOfLaw") or []],
        "addresses": [{"type": "Visit or contact us", "address": "\n".join(lines),
                       "town": WELSH_TOWNS.get(visit.get("townCity"), visit.get("townCity")), "postcode": visit.get("postcode")}] if visit else [],
        "contacts": [{"description": label(x), "number": x["phoneNumber"].strip(), "explanation": x.get("explanation") or ""}
                     for x in contacts if (x.get("phoneNumber") or "").strip()]
                    + [{"description": "Fax", "number": f["faxNumber"], "explanation": ""}
                       for f in c.get("courtFaxNumbers") or [] if f.get("faxNumber")],
        "emails": [{"description": label(x), "address": x["email"], "explanation": x.get("explanation") or ""}
                   for x in contacts if x.get("email")],
        "opening_times": hours,
        "facilities": _facilities(c),
    }


def keep_location(courts: list, previous_path: str) -> None:
    """For courts GOV.UK no longer has an address for (closed courts lose their records),
    keep the last known address and map position from the previous build, so their page can
    still say where the court was and point to the nearest open ones."""
    if not os.path.exists(previous_path):
        return
    with open(previous_path) as f:
        prev = {c["slug"]: c for c in json.load(f).get("courts", [])}
    for c in courts:
        p = prev.get(c["slug"])
        if p and not c["address"].get("postcode") and p["address"].get("postcode"):
            c["address"], c["lat"], c["lon"] = p["address"], p.get("lat"), p.get("lon")
            print(f"  kept last known address for {c['slug']}")


def _crown_candidate(c: dict) -> bool:
    """Could this record be a Crown Court? Court types are often missing in the 2026 data, so
    a name naming the court a Crown or combined court counts too."""
    name = c["name"].lower()
    if "deleted" in name:
        return False
    typed = any(t["name"] == "Crown Court" for a in c.get("courtAddresses") or [] for t in a.get("courtTypes") or [])
    return typed or "crown" in name or "combined" in name


def find_slug(moj_name: str) -> Optional[str]:
    """FCT slug for an MoJ Crown Court name: an override, else the best name match."""
    if moj_name in OVERRIDES:
        return OVERRIDES[moj_name]
    q = _norm(QUERY_FIXES.get(moj_name, moj_name))
    found = [c for c in all_courts() if q in _norm(c["name"]) and _crown_candidate(c)]
    if not found:
        return None
    # "X Crown Court" first, then open courts, then the shortest name.
    found.sort(key=lambda c: ("crown court" not in c["name"].lower(), c.get("open") is False, len(c["name"])))
    return found[0]["slug"]


if __name__ == "__main__":
    import sys
    for n in sys.argv[1:]:
        s = find_slug(n)
        print(f"{n:30s} -> {s}")
