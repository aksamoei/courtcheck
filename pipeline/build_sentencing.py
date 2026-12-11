"""Build data/sentencing.json from MoJ Criminal Justice Statistics.

Input (pipeline/.cache/, see fetch.py):
  cjs_outcomes_by_offence_csv.zip  "Data behind interactive tools: Outcomes by
                                   Offence" -> sentence_outcomes_obo_new.csv
                                   (about 5.4 million rows, 3 GB unzipped)

The CSV is streamed straight out of the zip; nothing is unpacked to disk.
Each row is a count of people sentenced ("Sentenced") for one combination of
year, police force area, offence and outcome. Measures, as MoJ defines them:
  custody rate     custody_rate_filter / Sentenced (= immediate custody share)
  average custody  sum(acsl_months) / sum(acsl_filter), in months
  average fine     sum(fine_amount_persons) / sum(avg_fine_filter_persons)
Companies and public bodies are excluded throughout.

Run (on the VPS, about 5 minutes): python3 pipeline/build_sentencing.py
"""

import csv
import datetime as dt
import io
import json
import os
import re
import zipfile
from collections import defaultdict

from fetch import CACHE, CJS_RELEASE

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "sentencing.json")
ZIP = os.path.join(CACHE, "cjs_outcomes_by_offence_csv.zip")
MEMBER = "sentence_outcomes_obo_new.csv"

COMPANY = "02: Companies, public bodies, etc."
MIN_AREA = 30  # fewer people sentenced than this in an area: no area rates

# The offences we publish. Each matches either whole MoJ offence classes
# ("class", the code before the first space in "Offence") or individual Home
# Office offence codes ("ho", the code before " - " in "HO Offence Code").
OFFENCES = [
    # Motoring
    dict(slug="speeding", name="Speeding", group="Motoring", cls=["816"],
         about="Exceeding a speed limit, whether caught by a camera or by police on the road."),
    dict(slug="failing-to-identify-driver", name="Failing to identify the driver", group="Motoring", cls=["825A"],
         about="A vehicle keeper not telling the police who was driving when asked, usually after a speed camera notice."),
    dict(slug="driving-without-insurance", name="Driving without insurance", group="Motoring", ho=["80901"],
         about="Using a motor vehicle on a road without third-party insurance."),
    dict(slug="drink-driving", name="Drink driving", group="Motoring", ho=["80302"],
         about="Driving or attempting to drive with alcohol above the legal limit."),
    dict(slug="drug-driving", name="Drug driving", group="Motoring", ho=["80313"],
         about="Driving with a specified controlled drug in the blood above the legal limit."),
    dict(slug="failing-to-provide-a-specimen", name="Failing to provide a specimen", group="Motoring", ho=["80303"],
         about="Refusing or failing, without reasonable excuse, to give a breath, blood or urine sample after driving."),
    dict(slug="careless-driving", name="Careless driving", group="Motoring", ho=["80401"],
         about="Driving without due care and attention or reasonable consideration for other road users."),
    dict(slug="using-a-mobile-phone-while-driving", name="Using a mobile phone while driving", group="Motoring", ho=["80403"],
         about="Using a hand-held mobile phone while driving."),
    dict(slug="driving-while-disqualified", name="Driving while disqualified", group="Motoring", ho=["80701"],
         about="Driving while banned from holding or obtaining a licence."),
    dict(slug="driving-without-a-licence", name="Driving without a valid licence", group="Motoring", ho=["80702"],
         about="Driving otherwise than in accordance with a full or provisional licence."),
    dict(slug="dangerous-driving", name="Dangerous driving", group="Motoring", cls=["802"],
         about="Driving that falls far below what would be expected of a competent and careful driver."),
    dict(slug="causing-serious-injury-by-dangerous-driving", name="Causing serious injury by dangerous driving", group="Motoring", cls=["4.12"],
         about="Dangerous driving that causes someone serious injury."),
    dict(slug="causing-death-by-dangerous-driving", name="Causing death by dangerous driving", group="Motoring", cls=["4.4"],
         about="Dangerous driving that causes someone’s death."),
    # Violence
    dict(slug="common-assault", name="Common assault", group="Violence", ho=["10501"],
         about="Assault or battery that causes no lasting injury."),
    dict(slug="assault-on-an-emergency-worker", name="Assaulting an emergency worker", group="Violence", cls=["8.22"],
         about="Assault or battery against a police officer, paramedic, prison officer, nurse or other emergency worker."),
    dict(slug="actual-bodily-harm", name="Assault causing actual bodily harm (ABH)", group="Violence", cls=["8.01"],
         about="An assault that causes injury more than transient or trifling, such as bruising or a cut."),
    dict(slug="gbh-without-intent", name="GBH without intent (section 20)", group="Violence", cls=["8F"],
         about="Unlawfully wounding or inflicting grievous bodily harm, without intending serious harm."),
    dict(slug="gbh-with-intent", name="GBH with intent (section 18)", group="Violence", cls=["5A"],
         about="Wounding or causing grievous bodily harm with intent to do serious harm."),
    dict(slug="coercive-control", name="Coercive or controlling behaviour", group="Violence", cls=["8.21"],
         about="Repeated controlling or coercive behaviour towards a partner or family member."),
    dict(slug="breach-of-restraining-order", name="Breach of a restraining order", group="Violence", cls=["8.10"],
         about="Doing something a restraining order prohibits, such as contacting the protected person."),
    dict(slug="manslaughter", name="Manslaughter", group="Violence", cls=["4.1"],
         about="Unlawful killing without the intent required for murder."),
    dict(slug="murder", name="Murder", group="Violence", cls=["1"],
         about="Unlawful killing with intent to kill or to cause serious harm. Adults convicted of murder receive a mandatory life sentence."),
    dict(slug="rape", name="Rape of a woman aged 16 or over", group="Sexual offences", cls=["19C"],
         about="Rape of a female aged 16 or over."),
    # Theft and property
    dict(slug="shoplifting", name="Shoplifting", group="Theft and property", cls=["46"],
         about="Theft from a shop."),
    dict(slug="theft-from-the-person", name="Theft from the person", group="Theft and property", cls=["39"],
         about="Theft directly from someone, such as pickpocketing or snatching a phone, without force."),
    dict(slug="burglary-of-a-home", name="Burglary of a home", group="Theft and property", cls=["28.2"],
         about="Entering a dwelling as a trespasser to steal or cause damage (cases that can be tried in either court)."),
    dict(slug="burglary-non-dwelling", name="Burglary of a business or other building", group="Theft and property", cls=["30A.2"],
         about="Entering a building other than a home, such as a shop, office or shed, as a trespasser to steal or cause damage."),
    dict(slug="robbery", name="Robbery", group="Theft and property", cls=["34"],
         about="Theft using force, or the threat of force, against a person."),
    dict(slug="criminal-damage", name="Criminal damage", group="Theft and property", cls=["149"],
         about="Destroying or damaging someone else’s property without lawful excuse."),
    dict(slug="fraud-by-false-representation", name="Fraud by false representation (cards and online banking)", group="Theft and property", cls=["53C"],
         about="Fraud using cheques, payment cards or online bank accounts by making a false representation."),
    # Drugs and weapons
    dict(slug="possession-of-cannabis", name="Possession of cannabis", group="Drugs and weapons", cls=["92E.01"],
         about="Possessing cannabis, a class B drug."),
    dict(slug="possession-of-class-a-drugs", name="Possession of class A drugs", group="Drugs and weapons", cls=["92D.01"],
         about="Possessing a class A drug such as cocaine, heroin or MDMA."),
    dict(slug="supplying-class-a-drugs", name="Supplying class A drugs", group="Drugs and weapons", cls=["92A.09"],
         about="Producing, supplying, or possessing with intent to supply, a class A drug."),
    dict(slug="possession-of-a-knife", name="Possession of a knife or bladed article", group="Drugs and weapons", ho=["00826"],
         about="Having an article with a blade or point in a public place without good reason."),
    # Public order and other
    dict(slug="affray", name="Affray", group="Public order and other", cls=["66.1"],
         about="Using or threatening unlawful violence that would make a reasonable person fear for their safety."),
    dict(slug="tv-licence-evasion", name="TV licence evasion", group="Public order and other", cls=["191A"],
         about="Watching or recording live TV, or using BBC iPlayer, without a TV licence."),
    dict(slug="fare-evasion", name="Rail fare evasion", group="Public order and other", cls=["169A"],
         about="Travelling by train without paying the correct fare, or failing to show a ticket or give details."),
    # Added December 2026
    dict(slug="no-vehicle-tax", name="No vehicle tax", group="Motoring", ho=["17000"],
         about="Keeping a vehicle on a public road without paying vehicle excise duty (road tax)."),
    dict(slug="failing-to-stop-after-an-accident", name="Failing to stop or report an accident", group="Motoring", cls=["805"],
         about="A driver involved in an accident not stopping, not giving their details, or not reporting it to the police within 24 hours."),
    dict(slug="defective-vehicle", name="Driving a vehicle with defective parts", group="Motoring", cls=["815"],
         about="Using a vehicle with defective tyres, brakes, steering or other parts on a road."),
    dict(slug="causing-death-by-careless-driving", name="Causing death by careless driving", group="Motoring", cls=["4.8"],
         about="Careless or inconsiderate driving that causes someone’s death."),
    dict(slug="assaulting-or-obstructing-a-police-officer", name="Assaulting, resisting or obstructing a police officer", group="Violence", cls=["104"],
         about="Assaulting, resisting or wilfully obstructing a police officer or designated officer doing their job."),
    dict(slug="non-fatal-strangulation", name="Non-fatal strangulation or suffocation", group="Violence", ho=["00877"],
         about="Intentionally strangling someone, or doing anything else that affects their ability to breathe."),
    dict(slug="threats-to-kill", name="Threats to kill", group="Violence", cls=["3B"],
         about="Threatening to kill someone, intending them to fear the threat would be carried out."),
    dict(slug="harassment", name="Harassment", group="Violence", ho=["19594", "00830"],
         about="A course of conduct that harasses someone, including conduct that puts them in fear of violence."),
    dict(slug="stalking", name="Stalking", group="Violence", ho=["19512", "00866", "00865"],
         about="Harassment that amounts to stalking, such as following, watching or repeatedly contacting someone."),
    dict(slug="sending-offensive-messages", name="Sending offensive or threatening messages", group="Violence", ho=["19607", "00528"],
         about="Sending grossly offensive, menacing or threatening messages by phone, text, email or social media."),
    dict(slug="dog-dangerously-out-of-control", name="Dog dangerously out of control", group="Violence", ho=["00821", "11125"],
         about="An owner or person in charge allowing a dog to be dangerously out of control, whether or not anyone is hurt."),
    dict(slug="sexual-assault", name="Sexual assault", group="Sexual offences", ho=["02005", "01715"],
         about="Intentionally touching someone aged 13 or over sexually without their consent (without penetration)."),
    dict(slug="indecent-images-of-children", name="Indecent images of children", group="Sexual offences", cls=["86.1", "86.2"],
         about="Taking, making, sharing or possessing indecent photographs or pseudo-photographs of children."),
    dict(slug="sexual-communication-with-a-child", name="Sexual communication with a child", group="Sexual offences", ho=["07117"],
         about="An adult sending sexual messages to a child under 16, or encouraging the child to send them."),
    dict(slug="exposure-and-voyeurism", name="Exposure and voyeurism", group="Sexual offences", cls=["88E"],
         about="Exposing the genitals intending to cause alarm or distress, or watching or recording someone in private for sexual gratification."),
    dict(slug="sharing-intimate-images", name="Sharing intimate images without consent", group="Sexual offences", ho=["08815"],
         about="Sharing, or threatening to share, a photograph or film of someone in an intimate state without their consent."),
    dict(slug="handling-stolen-goods", name="Handling stolen goods", group="Theft and property", cls=["54"],
         about="Receiving, keeping or selling goods knowing or believing them to be stolen."),
    dict(slug="theft-from-a-vehicle", name="Theft from a vehicle", group="Theft and property", cls=["45"],
         about="Stealing from inside a vehicle."),
    dict(slug="theft-by-an-employee", name="Theft by an employee", group="Theft and property", cls=["41"],
         about="An employee stealing from their employer."),
    dict(slug="making-off-without-payment", name="Making off without payment", group="Theft and property", cls=["53.1"],
         about="Leaving without paying when payment is due on the spot, such as driving off from a petrol station."),
    dict(slug="money-laundering", name="Money laundering", group="Theft and property", cls=["38"],
         about="Concealing, transferring or using money or property that comes from crime."),
    dict(slug="benefit-fraud", name="Benefit fraud", group="Theft and property", cls=["53.3"],
         about="Dishonestly claiming benefits, or failing to report a change in circumstances (cases that can be tried in either court)."),
    dict(slug="arson", name="Arson", group="Theft and property", cls=["56A", "56B"],
         about="Destroying or damaging property by fire, whether or not life was endangered."),
    dict(slug="fly-tipping", name="Fly-tipping", group="Theft and property", cls=["91.1"],
         about="Dumping waste illegally (the more serious cases, which can be tried in either court)."),
    dict(slug="supplying-class-b-drugs", name="Supplying class B drugs", group="Drugs and weapons", cls=["92A.10"],
         about="Producing, supplying, or possessing with intent to supply, a class B drug such as cannabis or amphetamine."),
    dict(slug="possession-of-an-offensive-weapon", name="Possession of an offensive weapon", group="Drugs and weapons", ho=["00811"],
         about="Having an offensive weapon in a public place without lawful authority or reasonable excuse."),
    dict(slug="firearms-possession", name="Possession of a firearm", group="Drugs and weapons", cls=["10B.1", "10B.2"],
         about="Possessing a firearm or ammunition unlawfully, from having one without a certificate to possessing a prohibited weapon."),
    dict(slug="threatening-behaviour", name="Threatening behaviour (section 4)", group="Public order and other", cls=["125B"],
         about="Using threatening, abusive or insulting words or behaviour intending to cause fear of violence, or provoke it."),
    dict(slug="intentional-harassment-alarm-or-distress", name="Intentional harassment, alarm or distress (section 4A)", group="Public order and other", ho=["12509"],
         about="Threatening, abusive or insulting words or behaviour intended to cause harassment, alarm or distress."),
    dict(slug="harassment-alarm-or-distress", name="Harassment, alarm or distress (section 5)", group="Public order and other", ho=["12512"],
         about="Threatening or abusive words or behaviour within sight or hearing of someone likely to be caused harassment, alarm or distress."),
    dict(slug="racially-aggravated-public-order", name="Racially or religiously aggravated public order offences", group="Public order and other", ho=["00855", "12582"],
         about="Harassment, alarm or distress offences aggravated by hostility based on race or religion."),
    dict(slug="violent-disorder", name="Violent disorder", group="Public order and other", cls=["65"],
         about="Three or more people using or threatening unlawful violence together, causing fear for personal safety."),
    dict(slug="drunk-and-disorderly", name="Drunk and disorderly", group="Public order and other", cls=["141"],
         about="Being drunk and disorderly in a public place, or drunk with another aggravating feature, such as being in charge of a child."),
    dict(slug="failing-to-surrender-to-bail", name="Failing to surrender to bail", group="Public order and other", cls=["83.2"],
         about="Not turning up at court or a police station when on bail, without reasonable cause."),
    dict(slug="perverting-the-course-of-justice", name="Perverting the course of justice", group="Public order and other", cls=["79.1", "79.2"],
         about="Doing something intended to obstruct justice, such as lying to police, falsely naming another driver or interfering with evidence."),
    dict(slug="breach-of-non-molestation-order", name="Breach of a non-molestation order", group="Public order and other", ho=["06639"],
         about="Doing something a family court non-molestation order prohibits, such as contacting or harassing the protected person."),
    dict(slug="breach-of-criminal-behaviour-order", name="Breach of a criminal behaviour order", group="Public order and other", cls=["66.7"],
         about="Doing something a criminal behaviour order prohibits, or not doing something it requires."),
    dict(slug="breach-of-sexual-harm-prevention-order", name="Breach of a sexual harm prevention order", group="Public order and other", cls=["66.2"],
         about="Breaching a sexual harm prevention order, sexual offences prevention order or sex offender order, or an interim order."),
    dict(slug="school-attendance", name="Failing to secure a child’s school attendance", group="Public order and other", ho=["11203", "11204"],
         about="A parent whose child of compulsory school age does not attend school regularly."),
    dict(slug="animal-cruelty", name="Animal cruelty and neglect", group="Public order and other", ho=["09701", "10834"],
         about="Causing an animal unnecessary suffering, or failing to meet its welfare needs."),
    dict(slug="dropping-litter", name="Dropping litter", group="Public order and other", ho=["16882"],
         about="Dropping or leaving litter in a public place (cases prosecuted in court, usually after an unpaid fixed penalty)."),
]

OUTCOMES = [  # MoJ code -> (key, label), in severity order for display
    ("06", "custody", "Immediate custody"),
    ("05", "suspended", "Suspended sentence"),
    ("04", "community", "Community sentence"),
    ("03", "fine", "Fine"),
    ("07", "compensation", "Compensation"),
    ("02", "conditional", "Conditional discharge"),
    ("01", "absolute", "Absolute discharge"),
    ("08", "other", "Otherwise dealt with"),
]
OUTCOME_KEY = {code: key for code, key, _ in OUTCOMES}

# Display bands, built from MoJ's finer bands (by their leading number).
CUSTODY_BANDS = [
    ("Up to 3 months", range(1, 4)),
    ("3 to 6 months", range(4, 6)),
    ("6 to 12 months", range(6, 9)),
    ("1 to 2 years", range(9, 11)),
    ("2 to 4 years", range(11, 14)),
    ("4 to 10 years", range(14, 20)),
    ("Over 10 years", range(20, 22)),
    ("Life", range(24, 25)),
]
FINE_BANDS = [
    ("Up to £100", range(1, 4)),
    ("£100 to £250", range(4, 7)),
    ("£250 to £500", range(7, 9)),
    ("£500 to £1,000", range(9, 11)),
    ("£1,000 to £2,500", range(11, 12)),
    ("Over £2,500", range(12, 15)),
]
BAN_BANDS = [
    ("Under 1 year", range(1, 4)),
    ("1 year", range(4, 5)),
    ("1 to 2 years", range(5, 6)),
    ("2 to 3 years", range(6, 7)),
    ("3 years or more", range(7, 13)),
]


def band_index(label: str, bands) -> int | None:
    m = re.match(r"\s*(\d+):", label)
    if not m:
        return None
    n = int(m.group(1))
    for i, (_, r) in enumerate(bands):
        if n in r:
            return i
    return None


def f(v: str) -> float:
    try:
        return float(v) if v else 0.0
    except ValueError:
        return 0.0


class Acc:
    __slots__ = ("n", "out", "acsl_n", "acsl_m", "fine_n", "fine_amt",
                 "cust", "fines", "bans", "points", "disq")

    def __init__(self):
        self.n = 0.0
        self.out = defaultdict(float)
        self.acsl_n = self.acsl_m = self.fine_n = self.fine_amt = 0.0
        self.cust = [0.0] * len(CUSTODY_BANDS)
        self.fines = [0.0] * len(FINE_BANDS)
        self.bans = [0.0] * len(BAN_BANDS)
        self.points = self.disq = 0.0

    def add(self, r, s):
        self.n += s
        key = OUTCOME_KEY.get(r["Sentence Outcome"][:2])
        if key:
            self.out[key] += s
        self.acsl_n += f(r["acsl_filter"])
        self.acsl_m += f(r["acsl_months"])
        self.fine_n += f(r["avg_fine_filter_persons"])
        self.fine_amt += f(r["fine_amount_persons"])

    def add_detail(self, r, s):
        i = band_index(r["Custodial Sentence Length"], CUSTODY_BANDS)
        if i is not None:
            self.cust[i] += s
        i = band_index(r["Fine Amount"], FINE_BANDS)
        if i is not None:
            self.fines[i] += s
        d = r["Driving Disposal Type"]
        if d.startswith("05"):
            self.points += s
        elif d[:2] in ("01", "02", "03", "04"):
            self.disq += s
            i = band_index(r["Period of Driving Disqualification"], BAN_BANDS)
            if i is not None:
                self.bans[i] += s

    def summary(self) -> dict:
        n = self.n
        return {
            "sentenced": round(n),
            "custodyRate": round(self.out["custody"] / n, 4) if n else None,
            "avgCustodyMonths": round(self.acsl_m / self.acsl_n, 1) if self.acsl_n >= 5 else None,
            "avgFine": round(self.fine_amt / self.fine_n) if self.fine_n >= 5 else None,
        }

    def outcomes(self) -> list:
        return [{"key": k, "label": lab, "count": round(self.out[k])} for _, k, lab in OUTCOMES]

    @staticmethod
    def bands(bands, counts) -> list:
        return [{"label": lab, "count": round(c)} for (lab, _), c in zip(bands, counts)]


HO_SLUGS = {o["slug"] for o in OFFENCES if o.get("ho")}


def matcher():
    by_cls = defaultdict(list)
    by_ho = defaultdict(list)
    for o in OFFENCES:
        for c in o.get("cls", []):
            by_cls[c].append(o["slug"])
        for h in o.get("ho", []):
            by_ho[h].append(o["slug"])
    cache = {}

    def match(offence: str, ho: str) -> tuple:
        k = (offence, ho)
        if k not in cache:
            cls = offence.split(" ", 1)[0]
            code = ho.split(" - ", 1)[0].strip()
            cache[k] = tuple(by_cls.get(cls, [])) + tuple(by_ho.get(code, []))
        return cache[k]

    return match


def year_label(y: int) -> str:
    return f"July {y - 1} to June {y}"


def main():
    match = matcher()
    labels = {}  # slug -> set of MoJ offence/HO labels seen, for the source note
    nat = defaultdict(Acc)    # (slug, year)
    area = defaultdict(Acc)   # (slug, year, pfa)
    all_nat = defaultdict(Acc)  # year, every offence
    rows = 0
    with zipfile.ZipFile(ZIP) as z, z.open(MEMBER) as fh:
        reader = csv.DictReader(io.TextIOWrapper(fh, encoding="utf-8-sig", errors="replace"))
        for r in reader:
            rows += 1
            if rows % 1_000_000 == 0:
                print(f"  {rows:,} rows", flush=True)
            if r["Defendant Type"] == COMPANY:
                continue
            s = f(r["Sentenced"])
            if not s:
                continue
            y = int(r["Year ending June"].rsplit(" ", 1)[1])
            all_nat[y].add(r, s)
            for slug in match(r["Offence"], r["HO Offence Code"]):
                a = nat[(slug, y)]
                a.add(r, s)
                a.add_detail(r, s)
                area[(slug, y, r["Police Force Area"])].add(r, s)
                labels.setdefault(slug, set()).add(r["HO Offence Code"] if slug in HO_SLUGS else r["Offence"])

    years = sorted(all_nat)
    latest = years[-1]
    print(f"{rows:,} rows; years {years[0]}-{latest}")

    offences = []
    for o in OFFENCES:
        slug = o["slug"]
        cur = nat.get((slug, latest))
        if not cur or cur.n < 20:
            print(f"  skip {slug}: too few sentenced")
            continue
        motoring = o["group"] == "Motoring"
        areas = []
        for (s2, y, pfa), a in area.items():
            if s2 != slug or y != latest or pfa == "Not known":
                continue
            row = {"name": pfa, **a.summary()}
            if a.n < MIN_AREA:
                row.update(custodyRate=None, avgCustodyMonths=None, avgFine=None)
            areas.append(row)
        areas.sort(key=lambda x: x["name"])
        offences.append({
            "slug": slug,
            "name": o["name"],
            "group": o["group"],
            "about": o["about"],
            "mojLabels": sorted(re.sub(r"\s+", " ", x).strip() for x in labels.get(slug, ())),
            "latest": {
                **cur.summary(),
                "outcomes": cur.outcomes(),
                "custodyLengths": Acc.bands(CUSTODY_BANDS, cur.cust),
                "fineAmounts": Acc.bands(FINE_BANDS, cur.fines),
                **({
                    "pointsOnly": round(cur.points),
                    "disqualified": round(cur.disq),
                    "banLengths": Acc.bands(BAN_BANDS, cur.bans),
                } if motoring else {}),
            },
            "trend": [
                {"year": y, "label": year_label(y), **nat[(slug, y)].summary()}
                for y in years if (slug, y) in nat
            ],
            "areas": areas,
        })

    data = {
        "generated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": {
            "name": "Criminal Justice System statistics quarterly: June 2026, Outcomes by Offence data",
            "url": f"https://www.gov.uk/government/statistics/{CJS_RELEASE}",
            "publisher": "Ministry of Justice",
            "licence": "Open Government Licence v3.0",
        },
        "latestYear": latest,
        "latestLabel": year_label(latest),
        "minArea": MIN_AREA,
        "national": [{"year": y, "label": year_label(y), **all_nat[y].summary()} for y in years],
        "offences": offences,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
    # proxy.ts imports just the slugs, to 404 unknown offences before streaming
    with open(os.path.join(os.path.dirname(OUT), "sentencing-slugs.json"), "w") as fh:
        json.dump([o["slug"] for o in offences], fh)
    print(f"wrote {OUT}: {len(offences)} offences, {os.path.getsize(OUT) // 1024} KB")


if __name__ == "__main__":
    main()
