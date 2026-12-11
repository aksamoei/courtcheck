"""Build data/guidelines.json: Sentencing Council guideline summaries for our offences.

For each offence page we keep the guideline's maximum sentence, offence range,
effective date and its main sentencing table (starting points and category
ranges by harm and culpability), as published. Pages are cached in
pipeline/.cache/sc/. Source: Sentencing Council for England and Wales,
https://www.sentencingcouncil.org.uk/, Open Government Licence v3.0.

The script stops if a page no longer has the table or text it expects, so
guideline changes get a human look before they reach the site.

Run: python3 pipeline/build_guidelines.py [--refresh]
"""

import datetime as dt
import html
import json
import os
import re
import sys
import time
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CACHE = os.path.join(HERE, ".cache", "sc")
OUT = os.path.join(ROOT, "data", "guidelines.json")
BASE = "https://www.sentencingcouncil.org.uk/guidelines/"
UA = {"User-Agent": "courtcheck-pipeline/0.1"}

# Our offence slug -> guideline. Keys:
#   page      guideline path on the Sentencing Council site
#   table     index of the sentencing table among the page's <table>s (None: no table)
#   head      number of header rows, where the table doesn't mark them with <th>
#   pick      which "Maximum:"/"Offence range:" occurrence applies (several offences in one guideline)
#   maximum / offenceRange   hand-written where the page doesn't state them plainly
#   note      one line of context shown with the table
G = {
    "speeding": dict(page="speeding-revised-2017", table=0, head=1,
                     maximum="Level 3 fine (£1,000), or level 4 (£2,500) on a motorway"),
    "failing-to-identify-driver": dict(page="fail-to-give-information-of-driver-s-identity-as-required", table=None),
    "driving-without-insurance": dict(page="no-insurance-revised-2017", table=1, head=1),
    "drink-driving": dict(page="excess-alcohol-driveattempt-to-drive-revised-2017", table=0, head=2,
                          note="Alcohol levels are micrograms per 100ml of breath, or milligrams per 100ml of blood or urine."),
    "drug-driving": dict(page="driving-or-attempting-to-drive-with-a-specified-drug-above-the-specified-limit", table=1, head=1),
    "failing-to-provide-a-specimen": dict(page="fail-to-provide-specimen-for-analysis-driveattempt-to-drive-revised-2017", table=1, head=1),
    "careless-driving": dict(page="careless-driving-drive-without-due-care-and-attention", table=0,
                             note="For this offence the fine band given as the starting point is also the range."),
    "using-a-mobile-phone-while-driving": dict(page="use-of-mobile-telephone-while-driving", table=None),
    "driving-while-disqualified": dict(page="drive-whilst-disqualified-revised-2017", table=1, head=1),
    "driving-without-a-licence": dict(page="drive-otherwise-than-in-accordance-with-licence", table=None),
    "dangerous-driving": dict(page="dangerous-driving", table=0),
    "causing-serious-injury-by-dangerous-driving": dict(page="causing-serious-injury-by-dangerous-driving", table=0),
    "causing-death-by-dangerous-driving": dict(page="causing-death-by-dangerous-driving", table=0,
                                               maximum="Life imprisonment (14 years’ custody for offences before 28 June 2022)"),
    "common-assault": dict(page="common-assault-racially-or-religiously-aggravated-common-assault-battery-common-assault-on-emergency-worker", table=0),
    "assault-on-an-emergency-worker": dict(
        page="common-assault-racially-or-religiously-aggravated-common-assault-battery-common-assault-on-emergency-worker",
        table=0, maximum="2 years’ custody (1 year for offences before 28 June 2022)",
        note="Assaulting an emergency worker is sentenced under the common assault guideline, then increased because the victim was an emergency worker."),
    "actual-bodily-harm": dict(page="assault-occasioning-actual-bodily-harm-racially-or-religiously-aggravated-abh", table=0),
    "gbh-without-intent": dict(page="inflicting-grievous-bodily-harm-unlawful-wounding-racially-or-religiously-aggravated-gbh-unlawful-wounding", table=0),
    "gbh-with-intent": dict(page="causing-grievous-bodily-harm-with-intent-to-do-grievous-bodily-harm-wounding-with-intent-to-do-gbh", table=0),
    "coercive-control": dict(page="controlling-or-coercive-behaviour-in-an-intimate-or-family-relationship", table=0),
    "breach-of-restraining-order": dict(page="breach-of-a-protective-order-restraining-and-non-molestation-orders", table=0),
    "manslaughter": dict(page="unlawful-act-manslaughter", table=0,
                         note="This is the unlawful act manslaughter guideline, the most common kind. Separate guidelines cover manslaughter by loss of control, diminished responsibility and gross negligence."),
    "rape": dict(page="rape", table=0),
    "shoplifting": dict(page="theft-from-a-shop-or-stall", table=0,
                        maximum="7 years’ custody (6 months’ where the goods are worth £200 or less)"),
    "theft-from-the-person": dict(page="theft-general", table=1,
                                  note="Theft from the person is sentenced under the general theft guideline; it counts as higher harm."),
    "burglary-of-a-home": dict(page="domestic-burglary", table=0),
    "burglary-non-dwelling": dict(page="non-domestic-burglary", table=0),
    "robbery": dict(page="robbery-street-and-less-sophisticated-commercial", table=0,
                    note="This is the street and less sophisticated commercial robbery guideline. Separate guidelines cover robbery in a home and professionally planned commercial robbery."),
    "criminal-damage": dict(page="criminal-damage-other-than-by-fire-value-not-exceeding-5-000-racially-or-religiously-aggravated-criminal-damage",
                            table=1, maximum="3 months’ custody and/or a level 4 fine (£2,500)",
                            note="This is the guideline for damage worth up to £5,000. Damage above £5,000 has its own guideline, with a maximum of 10 years’ custody."),
    "fraud-by-false-representation": dict(page="fraud", table=1, pick=0,
                                          note="Harm categories are set by the loss caused or intended: category 1 is £500,000 or more, category 5 is under £5,000."),
    "possession-of-cannabis": dict(page="possession-of-a-controlled-drug", table=1, head=1, pick=1,
                                   note="Cannabis is a class B drug (category 2)."),
    "possession-of-class-a-drugs": dict(page="possession-of-a-controlled-drug", table=1, head=1, pick=0),
    "supplying-class-a-drugs": dict(page="supplying-or-offering-to-supply-a-controlled-drug-possession-of-a-controlled-drug-with-intent-to-supply-it-to-another",
                                    table=0, head=1, pick=0,
                                    note="Categories are set by quantity and type of dealing; columns are the offender’s role."),
    "possession-of-a-knife": dict(page="bladed-articles-and-offensive-weapons-having-in-a-public-place", table=0),
    "affray": dict(page="affray", table=0),
    "tv-licence-evasion": dict(page="tv-licence-payment-evasion-revised-2017", table=1, head=1),
    "fare-evasion": dict(page="railway-fare-evasion-revised-2017", table=1, head=1,
                         maximum="Level 3 fine (£1,000), or 3 months’ custody for a repeat offence",
                         offenceRange="Conditional discharge – low level community order",
                         note="For travelling without paying, with intent to avoid the fare. Failing to produce a ticket carries lower penalties."),
    # Added December 2026
    "no-vehicle-tax": dict(page="no-excise-licence", table=1, head=1,
                           maximum="Level 3 fine (£1,000), or five times the annual vehicle tax if that is more",
                           offenceRange="Discharge – Band C fine",
                           note="The court also orders back duty for the months the vehicle was untaxed."),
    "failing-to-stop-after-an-accident": dict(page="fail-to-stopreport-road-accident-revised-2017", table=1, head=1),
    "defective-vehicle": dict(page="tyres-defective", table=1, head=1,
                              maximum="Level 4 fine (£2,500), or level 5 (unlimited) for goods vehicles over 3.5 tonnes and vehicles carrying 9 or more passengers",
                              note="This is the guideline for defective tyres; the fine is for each tyre. An owner-driver using the vehicle for business can expect at least 25% more. Brakes, steering and other parts have their own guidelines."),
    "causing-death-by-careless-driving": dict(page="causing-death-by-careless-or-inconsiderate-driving", table=0),
    "assaulting-or-obstructing-a-police-officer": dict(
        page="obstruct-resist-a-police-constable-in-execution-of-duty-revised-2017", table=1, head=1,
        maximum="6 months’ custody for assaulting an officer; one month’s for resisting or obstructing",
        offenceRange="Conditional discharge – Medium level community order",
        note="This is the guideline for resisting or obstructing an officer. Assaulting an officer is sentenced under the common assault guideline as an assault on an emergency worker."),
    "non-fatal-strangulation": dict(
        page="strangulation-or-suffocation-racially-or-religiously-aggravated-strangulation-or-suffocation", table=0),
    "threats-to-kill": dict(page="threats-to-kill", table=0),
    "harassment": dict(page="harassment-stalking-racially-or-religiously-aggravated-harassmentstalking", table=0,
                       note="Harassment that puts someone in fear of violence has its own guideline, with a maximum of 10 years’ custody."),
    "stalking": dict(
        page="harassment-fear-of-violence-stalking-fear-of-violence-or-serious-alarm-or-distress-racially-or-religiously-aggravated-harassment-fear-of-violence-stalking-fear-of-violence-or-serious-alarm-or-distress",
        table=0,
        note="This is the guideline for stalking that causes fear of violence or serious alarm or distress. Other stalking is sentenced under the harassment guideline, with a maximum of 6 months’ custody."),
    "sending-offensive-messages": dict(page="communication-network-offences-revised-2017", table=0, head=1,
                                       note="This is the guideline for misusing a public communications network. Threatening communications are a separate offence with a higher maximum."),
    "dog-dangerously-out-of-control": dict(
        page="owner-or-person-in-charge-of-a-dog-dangerously-out-of-control-in-any-place-in-england-or-wales-whether-or-not-a-public-place-where-a-person-is-injured",
        table=0, note="This is the guideline for when someone is injured. When no one is hurt, the maximum is 6 months’ custody."),
    "sexual-assault": dict(page="sexual-assault", table=0),
    "indecent-images-of-children": dict(
        page="possession-of-indecent-photograph-of-child-indecent-photographs-of-children", table=1, pick=1,
        offenceRange="Community order – 9 years’ custody",
        note="Making or sharing images carries up to 10 years’ custody; possession alone carries up to 5 years. Downloading an image counts as making it."),
    "sexual-communication-with-a-child": dict(page="sexual-communication-with-a-child", table=0),
    "exposure-and-voyeurism": dict(page="exposure", table=1, head=1,
                                   note="This is the guideline for exposure. Voyeurism has its own guideline, with the same maximum."),
    "handling-stolen-goods": dict(page="handling-stolen-goods", table=0),
    "theft-from-a-vehicle": dict(page="theft-general", table=1,
                                 note="Theft from a vehicle is sentenced under the general theft guideline."),
    "theft-by-an-employee": dict(page="theft-general", table=1,
                                 note="Theft by an employee is sentenced under the general theft guideline; abusing a position of trust puts it in higher culpability."),
    "making-off-without-payment": dict(page="making-off-without-payment", table=0),
    "money-laundering": dict(page="money-laundering", table=1,
                             note="Harm categories are set by the amount laundered: category 1 is £10 million or more."),
    "benefit-fraud": dict(page="benefit-fraud", table=1, offenceRange="Discharge – 6 years 6 months’ custody",
                          note="Harm categories are set by the amount obtained or intended. Fraud Act and conspiracy charges have a higher maximum of 10 years’ custody."),
    "arson": dict(page="arson-criminal-damage-by-fire", table=0),
    "fly-tipping": dict(
        page="individuals-unauthorised-or-harmful-deposit-treatment-or-disposal-etc-of-waste-illegal-discharges-to-air-land-and-water",
        table=2, head=1, offenceRange="Conditional discharge – 3 years’ custody",
        note="This table is for deliberate offending. Reckless, negligent and low-culpability offences have lower tables."),
    "supplying-class-b-drugs": dict(
        page="supplying-or-offering-to-supply-a-controlled-drug-possession-of-a-controlled-drug-with-intent-to-supply-it-to-another",
        table=1, head=1, pick=1,
        note="Categories are set by quantity and type of dealing; columns are the offender’s role."),
    "possession-of-an-offensive-weapon": dict(page="bladed-articles-and-offensive-weapons-having-in-a-public-place", table=0),
    "threatening-behaviour": dict(
        page="threatening-behaviour-fear-or-provocation-of-violence-racially-or-religiously-aggravated-threatening-behaviour-fear-or-provocation-of-violence",
        table=0),
    "intentional-harassment-alarm-or-distress": dict(
        page="disorderly-behaviour-with-intent-to-cause-harassment-alarm-or-distress-racially-or-religiously-aggravated-disorderly-behaviour-with-intent-to-cause-harassment-alarm-or-distress",
        table=0),
    "harassment-alarm-or-distress": dict(page="disorderly-behaviour-racially-or-religiously-aggravated-disorderly-behaviour",
                                         table=0),
    "racially-aggravated-public-order": dict(
        page="disorderly-behaviour-with-intent-to-cause-harassment-alarm-or-distress-racially-or-religiously-aggravated-disorderly-behaviour-with-intent-to-cause-harassment-alarm-or-distress",
        table=0, maximum="2 years’ custody",
        note="The court finds the sentence for the basic offence in this table, then increases it for the racial or religious aggravation. The less serious offence without intent carries a fine only."),
    "violent-disorder": dict(page="violent-disorder", table=0),
    "drunk-and-disorderly": dict(page="drunk-and-disorderly-in-a-public-place-revised-2017", table=1, head=1,
                                 maximum="Level 3 fine (£1,000)"),
    "failing-to-surrender-to-bail": dict(page="failure-to-surrender-to-bail", table=0,
                                         maximum="12 months’ custody in the Crown Court; 3 months’ in a magistrates’ court"),
    "perverting-the-course-of-justice": dict(page="perverting-the-course-of-justice", table=0),
    "breach-of-non-molestation-order": dict(page="breach-of-a-protective-order-restraining-and-non-molestation-orders", table=0),
    "breach-of-criminal-behaviour-order": dict(page="breach-of-a-criminal-behaviour-order", table=0,
                                               offenceRange="Fine – 4 years’ custody"),
    "breach-of-sexual-harm-prevention-order": dict(page="breach-of-a-sexual-harm-prevention-order", table=0,
                                                   offenceRange="Fine – 4 years 6 months’ custody"),
    "school-attendance": dict(page="school-non-attendance-revised-2017", table=1, head=1,
                              maximum="Level 3 fine (£1,000), or level 4 (£2,500) and/or 3 months’ custody where the parent knew",
                              offenceRange="Conditional discharge – Band C fine; Band A fine – high level community order where the parent knew",
                              note="This table is for the basic offence. Where the parent knew the child was missing school and did nothing, a higher table applies."),
    "animal-cruelty": dict(page="animal-cruelty", table=0),
}

# Murder has no Sentencing Council guideline: Schedule 21 of the Sentencing Code sets the starting points.
MURDER = {
    "title": "Murder",
    "url": "https://www.legislation.gov.uk/ukpga/2020/17/schedule/21",
    "source": "Sentencing Code, Schedule 21",
    "maximum": "Life imprisonment (mandatory)",
    "offenceRange": "Life, with a minimum term set by the judge, or a whole life order",
    "startingPoint": None,
    "effective": None,
    "note": "Everyone convicted of murder gets a life sentence. The judge sets the minimum term before release can be considered, using starting points in Schedule 21 of the Sentencing Code: a whole life order, 30, 25 or 15 years for adults, depending on the circumstances.",
    "table": None,
}


def fetch(page: str, refresh: bool) -> str:
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, page + ".html")
    if refresh or not os.path.exists(path):
        for attempt in range(3):
            try:
                with urllib.request.urlopen(urllib.request.Request(BASE + page + "/", headers=UA), timeout=300) as r:
                    body = r.read().decode("utf-8")
                break
            except Exception:
                if attempt == 2:
                    raise
                time.sleep(5)
        with open(path, "w", encoding="utf-8") as f:
            f.write(body)
    with open(path, encoding="utf-8") as f:
        return f.read()


def tidy(s: str) -> str:
    """Join hyphenated ranges as en dashes, fix apostrophes and spacing."""
    s = html.unescape(s).replace("\xa0", " ").replace("'", "’")
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"(?<=\d)\s*[-–]\s*(?=\d)", " – ", s)  # "1-3" -> "1 – 3"
    s = re.sub(r"\s+[-–]\s*|\s*[-–]\s+", " – ", s)  # spaced hyphens are ranges; "non-domestic" stays
    s = s.replace("and/ or", "and/or")
    s = re.sub(r"(?<=\w)/ (?=[A-Z])", " / ", s)
    s = re.sub(r"(\d) (st|nd|rd|th)\b", r"\1\2", s)  # "2 nd" -> "2nd"
    s = re.sub(r"\s*[¹²³*]", "", s)  # footnote markers; the footnotes aren't shown
    return s


SEG = ("Offence range", "A fine must", "This is", "These are", "This offence", "User guide", "Section ", "Class ",
       "Racially", "(Note", "Where offence", "Obligatory", "Must endorse", "Starting point", "Offence committed",
       "Triable", "False accounting", "Maximum", "*Note", "Effective")


def facts(t: str, key: str):
    out = []
    for m in re.finditer(re.escape(key) + r":?\s*", t):
        rest = t[m.end():m.end() + 300]
        cut = min([rest.find(s) for s in SEG if rest.find(s) > 0] + [len(rest)])
        out.append(tidy(rest[:cut]).rstrip(" .;,"))
    return out


def parse_table(tb: str, head_rows):
    rows = []
    for tr in re.findall(r"<tr.*?</tr>", tb, flags=re.S):
        cells = []
        for tag, attrs, body in re.findall(r"<t([hd])([^>]*)>(.*?)</t[hd]>", tr, flags=re.S):
            cs = re.search(r'colspan="(\d+)"', attrs)
            cells.append({"th": tag == "h", "text": tidy(re.sub(r"<[^>]+>", " ", body)),
                          **({"colspan": int(cs.group(1))} if cs and int(cs.group(1)) > 1 else {})})
        rows.append(cells)

    # A harm x culpability grid has cells reading "Starting point <sentence>"; other tables
    # may only have "Starting point" as a column heading.
    is_grid = any(re.match(r"^Starting point \S", c["text"]) for r in rows for c in r)
    head, body = [], []
    for i, r in enumerate(rows):
        if is_grid:
            sp = [c for c in r if re.match(r"^Starting point \S", c["text"])]
            rng = [c for c in r if c["text"].startswith("Category range")]
            if sp:
                out = []
                for c in r:
                    if re.match(r"^Starting point \S", c["text"]):
                        out.append({"sp": c["text"][len("Starting point"):].strip()})
                    else:
                        m = re.match(r"^((?:Category|Harm) \d+[A-C]?)\s*(.*)$", c["text"])
                        out.append({"label": m.group(1), **({"detail": m.group(2)} if m and m.group(2) else {})}
                                   if m else {"label": c["text"]})
                body.append(out)
            elif rng and len(rng) == len(r) and body:
                targets = [c for c in body[-1] if "sp" in c]
                if len(targets) != len(rng):
                    raise SystemExit(f"range row doesn't line up: {[c['text'] for c in r]}")
                for t, c in zip(targets, rng):
                    t["range"] = c["text"][len("Category range"):].strip()
            elif not body:
                head.append(r)
            else:
                body.append([{"text": c["text"], **({"colspan": c["colspan"]} if "colspan" in c else {})} for c in r])
        else:
            n = head_rows if head_rows is not None else 1
            if i < n:
                head.append(r)
            else:
                body.append([{"text": c["text"], **({"colspan": c["colspan"]} if "colspan" in c else {}),
                              **({"th": True} if c["th"] else {})} for c in r])
    if is_grid:
        # Normalise the many header layouts to: corner label, optional group label over the
        # columns ("Culpability"), and one label per column.
        words = [c["text"] for r in head for c in r if c["text"]]
        cols = [c["text"] for c in head[-1] if c["text"] and c["text"] not in ("Harm", "Culpability")]
        has_labels = any("label" in c for r in body for c in r)
        if not has_labels:  # a single unlabelled row (culpability only): give it an empty label cell
            body = [[{"label": ""}] + r if any("sp" in c for c in r) else r for r in body]
        corner = "Harm" if "Harm" in words else ("Category" if has_labels else "")
        group = "Culpability" if "Culpability" in words else None
        if cols and cols[0].upper().startswith("CLASS"):
            corner, group, cols = "Category", "Role", [c.capitalize() for c in cols[1:]]
        n = max(sum(1 for c in r if "sp" in c) for r in body)
        if len(cols) != n:
            raise SystemExit(f"grid header has {len(cols)} columns for {n} data columns: {words}")
        return {"grid": True, "corner": corner, "group": group, "cols": cols, "rows": body}
    head = [[{"text": c["text"], **({"colspan": c["colspan"]} if "colspan" in c else {})} for c in r] for r in head]
    head = [r for r in head if any(c["text"] for c in r)]
    return {"grid": False, "head": head, "rows": body}


def build(slug: str, cfg: dict, refresh: bool) -> dict:
    raw = fetch(cfg["page"], refresh)
    main = re.search(r"<main.*?</main>", raw, flags=re.S)
    if not main:
        raise SystemExit(f"{slug}: no <main> in page")
    h = re.sub(r"<script.*?</script>|<style.*?</style>|<svg.*?</svg>", "", main.group(0), flags=re.S)
    t = html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", h))).replace("\xa0", " ")
    title = tidy(re.sub(r"<[^>]+>", "", re.search(r"<h1[^>]*>(.*?)</h1>", h, flags=re.S).group(1)))
    eff = re.search(r"Effective from (\d{1,2} \w+ \d{4})", t)
    pick = cfg.get("pick", 0)
    maxes, ranges = facts(t, "Maximum"), facts(t, "Offence range")
    maximum = cfg.get("maximum") or (maxes[pick] if len(maxes) > pick else None)
    if maximum:
        maximum = re.sub(r"(\d+ months)$", r"\1’ custody", maximum)
    offence_range = cfg.get("offenceRange") or (ranges[pick] if len(ranges) > pick else None)
    sp = re.search(r"Starting point:\s*(Band [A-F] fine)", t)
    table = None
    if cfg["table"] is not None:
        tables = re.findall(r"<table.*?</table>", h, flags=re.S)
        if len(tables) <= cfg["table"]:
            raise SystemExit(f"{slug}: expected table {cfg['table']}, page has {len(tables)}")
        table = parse_table(tables[cfg["table"]], cfg.get("head"))
        if not table["rows"]:
            raise SystemExit(f"{slug}: sentencing table is empty")
    if not maximum or not offence_range:
        raise SystemExit(f"{slug}: couldn't find maximum ({maximum!r}) or offence range ({offence_range!r})")
    return {
        "title": title,
        "url": BASE + cfg["page"] + "/",
        "source": "Sentencing Council",
        "maximum": maximum,
        "offenceRange": offence_range,
        "startingPoint": sp.group(1) if sp and table is None else None,
        "effective": eff.group(1).lstrip("0") if eff else None,
        "note": cfg.get("note"),
        "table": table,
    }


def main():
    refresh = "--refresh" in sys.argv
    out = {}
    for slug, cfg in G.items():
        out[slug] = build(slug, cfg, refresh)
        g = out[slug]
        print(f"{slug:45s} max: {g['maximum'][:40]:40s} range: {g['offenceRange'][:40]}")
    out["murder"] = MURDER
    known = set(json.load(open(os.path.join(ROOT, "data", "sentencing-slugs.json"))))
    missing = known - set(out)
    if missing:
        print("no guideline mapped for:", sorted(missing))
    doc = {
        "generated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": {"name": "Sentencing Council for England and Wales", "url": "https://www.sentencingcouncil.org.uk/",
                   "licence": "Open Government Licence v3.0"},
        "guidelines": out,
    }
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(doc, f, indent=1, ensure_ascii=False)
    print(f"wrote {OUT}: {len(out)} offences")


if __name__ == "__main__":
    main()
