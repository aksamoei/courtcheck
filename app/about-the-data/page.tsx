import type { Metadata } from "next";
import { Section } from "@/components/ui";
import { dataset } from "@/lib/courts";
import { county } from "@/lib/county";
import { family } from "@/lib/family";
import { fmtDate } from "@/lib/format";
import { sentencing } from "@/lib/sentencing";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "About the data",
  description:
    "The sources behind Court Check’s figures, from Ministry of Justice statistics to Sentencing Council guidelines, and how we calculate each measure.",
  path: "/about-the-data",
});

export default function AboutTheData() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 leading-relaxed">
      <div className="max-w-3xl">
        <p className="eyebrow">Methods and sources</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
          About the data
        </h1>
        <p className="mt-4 border-l-[3px] border-ribbon pl-4 font-serif text-2xl leading-snug">
          Every figure on Court Check comes from official statistics. This page lists the sources, defines each measure
          and sets out its limits.
        </p>

        <Section id="sources" title="Sources">
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li>
              <strong>Caseload and trials:</strong>{" "}
              <a className="link" href={dataset.source.url}>
                Ministry of Justice, Criminal court statistics quarterly
              </a>
              , the official statistics on the criminal courts. We use the Crown Court and magistrates’ courts receipts,
              disposals and open cases tools, the trial effectiveness tool, the Crown Court open case duration tool and
              the magistrates’ courts timeliness tool.
            </li>
            <li>
              <strong>County courts:</strong>{" "}
              <a className="link" href={county.source.url}>
                Ministry of Justice, Civil justice statistics quarterly
              </a>
              , the official statistics on civil cases. We use its timeliness and workload data for each county court
              hearing centre.
            </li>
            <li>
              <strong>Family courts:</strong>{" "}
              <a className="link" href={family.source.url}>
                Ministry of Justice, Family court statistics quarterly
              </a>
              , its Children Act timeliness and open caseload data for each Designated Family Judge area.
            </li>
            <li>
              <strong>Sentencing:</strong>{" "}
              <a className="link" href={sentencing.source.url}>
                Ministry of Justice, Criminal Justice System statistics quarterly
              </a>
              , the Outcomes by Offence data. It counts every person sentenced in England and Wales by offence, police
              force area and outcome. We exclude companies and public bodies.
            </li>
            <li>
              <strong>Sentencing guidelines:</strong>{" "}
              <a className="link" href="https://www.sentencingcouncil.org.uk/">
                Sentencing Council for England and Wales
              </a>
              . We summarise the maximum sentence, guideline range and starting points for each offence, and link to the
              full guideline. The murder entry summarises Schedule 21 of the Sentencing Code.
            </li>
            <li>
              <strong>Addresses, phone numbers, opening times and facilities:</strong>{" "}
              <a className="link" href="https://www.find-court-tribunal.service.gov.uk/">
                GOV.UK Find a court or tribunal
              </a>
              .
            </li>
          </ul>
          <p className="mt-3">
            All are published under the Open Government Licence v3.0. We update the figures each quarter when new
            statistics are released. Court figures were last built on {fmtDate(dataset.generated)}, sentencing figures
            on {fmtDate(sentencing.generated)}.
          </p>
        </Section>

        <Section title="What the measures mean">
          <dl className="mt-3 space-y-4">
            <div>
              <dt className="font-semibold">Open cases</dt>
              <dd className="text-ink-2">
                Cases a court has received but not yet completed, counted at the end of the quarter. Includes cases sent
                for trial, committed for sentence and appeals.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Months of cases waiting</dt>
              <dd className="text-ink-2">
                Open cases divided by the average number of new cases the court received each month over the last four
                quarters. It shows how big the queue is compared with the court’s normal intake. It is our calculation,
                not an official MoJ measure, and it is not a forecast of how long any one case will take.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Trials that didn’t go ahead (ineffective trials)</dt>
              <dd className="text-ink-2">
                Trials that were listed but could not start on the day, for example because the court ran out of time,
                the defendant or a witness was absent, or a side wasn’t ready, so they had to be re-listed. The rate is
                ineffective trials divided by all effective, cracked and ineffective trials, the same definition MoJ
                uses. Vacated trials (removed from the list in advance) are excluded. We only rank courts with at least
                100 listed trials in the period.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Typical wait so far, this area</dt>
              <dd className="text-ink-2">
                The median number of days that open Crown Court trial cases had been waiting since the court received
                them. MoJ publishes this for local criminal justice areas, not individual courts, so it is shown for the
                area the court is in.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Magistrates’ courts: figures by area</dt>
              <dd className="text-ink-2">
                MoJ publishes magistrates’ court caseload and trials for each local justice area, not each building, so
                courts in the same area share the same figures. We match courts to areas using the MoJ’s own list of
                current local justice areas and their courts. Cases waiting leave out the Single Justice Procedure, in
                which a single magistrate decides minor cases such as speeding or TV licence evasion on paper, without a
                hearing; we show how many of those are open separately.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">How long cases take (magistrates’ courts)</dt>
              <dd className="text-ink-2">
                The median number of days from charge, or from the offence, to the end of the case, for cases with a
                hearing completed in the latest quarter. MoJ publishes this for local criminal justice areas, which are
                larger than local justice areas. We only quote a figure based on at least 30 completed cases.
              </dd>
            </div>
            <div id="county-courts">
              <dt className="font-semibold">County courts: time from claim to hearing</dt>
              <dd className="text-ink-2">
                The average number of weeks from a claim being issued to its small claims hearing, or to its trial for
                fast, multi and intermediate track claims, for cases heard at that court. MoJ publishes an average for
                each quarter; our 12-month figure averages the last four quarters, weighted by the hearings held in
                each. Most money claims are issued centrally, so the time includes the weeks before a case reaches the
                local court. We only quote a figure for courts with at least {county.minimums.smallClaims} small claims
                hearings, or {county.minimums.trials} trials, in the year. Claims that settle or are decided without a
                hearing are not counted.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Possession claims and bailiff repossessions</dt>
              <dd className="text-ink-2">
                Claims by mortgage lenders and landlords to take back a home, counted at the county court where they
                were made, and repossessions carried out by county court bailiffs. Accelerated claims are landlord
                claims made through the accelerated procedure, without a hearing in most cases. A repossession is
                counted when it happens, which may be many months after the claim.
              </dd>
            </div>
            <div id="family-courts">
              <dt className="font-semibold">Family courts: how long cases take</dt>
              <dd className="text-ink-2">
                MoJ publishes family court timeliness for Designated Family Judge areas, not single courts. For child
                arrangements (private law) and care cases, we show the average number of weeks from application to the
                end of the case and the share that finished within 26 weeks, for cases that finished over the last 12
                months, weighting each quarter by the cases it closed. We place each county court that hears children
                cases in an area by where it is, following the base courts and areas listed in Cafcass’s review of its
                local arrangements with Designated Family Judges. Where that isn’t clear, as in London, a court’s page
                shows its region’s figures instead, and says so. We only quote an area’s figures if at least{" "}
                {family.minimums.childArrangements} child arrangements or {family.minimums.care} care cases finished in
                the year.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Sent straight to prison (custody rate)</dt>
              <dd className="text-ink-2">
                People whose main sentence was immediate custody, as a share of everyone sentenced for that offence.
                Suspended sentences are counted separately. When someone gets more than one sentence, MoJ counts only
                the most severe.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Average prison sentence</dt>
              <dd className="text-ink-2">
                The mean length of immediate custodial sentences given, using MoJ’s own average custodial sentence
                length measure. Life and indeterminate sentences are excluded. It is the sentence the court gave, not
                the time spent in prison: most people are released on licence partway through.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Average fine</dt>
              <dd className="text-ink-2">
                The mean fine for people whose main sentence was a fine and whose fine amount was recorded. Court costs,
                compensation and the victim surcharge are not included.
              </dd>
            </div>
            <div>
              <dt className="font-semibold">Police force area and year</dt>
              <dd className="text-ink-2">
                Sentencing figures are published by police force area, not by individual court, and for years ending in
                June. We only show rates for an area where at least {sentencing.minArea} people were sentenced for the
                offence.
              </dd>
            </div>
          </dl>
        </Section>

        <Section title="Limits">
          <p className="mt-3 text-ink-2">
            Court-level statistics can move a lot from quarter to quarter, especially at small courts. Cases can be
            moved between courts. Nothing on this site is legal advice or a prediction about any individual case. Always
            follow the instructions in your court letter and speak to a solicitor about your own case.
          </p>
        </Section>
      </div>
    </div>
  );
}
