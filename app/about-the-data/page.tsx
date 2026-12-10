import type { Metadata } from "next";
import { dataset } from "@/lib/courts";

export const metadata: Metadata = {
  title: "About the data",
  description: "Where Court Check's figures come from and how we calculate them.",
  alternates: { canonical: "/about-the-data" },
};

export default function AboutTheData() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 leading-relaxed">
      <h1 className="font-serif text-4xl font-semibold tracking-tight">About the data</h1>

      <h2 className="mt-8 font-serif text-2xl font-semibold">Sources</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        <li>
          <strong>Caseload and trials:</strong>{" "}
          <a className="link" href={dataset.source.url}>
            Ministry of Justice, Criminal court statistics quarterly
          </a>
          , the official statistics on the criminal courts. We use the Crown Court receipts, disposals and open cases
          tool, the trial effectiveness tool and the open case duration tool.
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
        Both are published under the Open Government Licence v3.0. We update the figures each quarter when new
        statistics are released. This edition was built on {dataset.generated.slice(0, 10)}.
      </p>

      <h2 className="mt-8 font-serif text-2xl font-semibold">What the measures mean</h2>
      <dl className="mt-3 space-y-4">
        <div>
          <dt className="font-semibold">Open cases</dt>
          <dd className="text-ink-2">
            Cases the Crown Court has received but not yet completed, counted at the end of the quarter. Includes cases
            sent for trial, committed for sentence and appeals.
          </dd>
        </div>
        <div>
          <dt className="font-semibold">Months of cases waiting</dt>
          <dd className="text-ink-2">
            Open cases divided by the average number of new cases the court received each month over the last four
            quarters. It shows how big the queue is compared with the court&apos;s normal intake. It is our calculation,
            not an official MoJ measure, and it is not a forecast of how long any one case will take.
          </dd>
        </div>
        <div>
          <dt className="font-semibold">Trials that didn&apos;t go ahead (ineffective trials)</dt>
          <dd className="text-ink-2">
            Trials that were listed but could not start on the day, for example because the court ran out of time,
            the defendant or a witness was absent, or a side wasn&apos;t ready, so they had to be re-listed. The rate is
            ineffective trials divided by all effective, cracked and ineffective trials, the same definition MoJ uses.
            Vacated trials (removed from the list in advance) are excluded. We only rank courts with at least 100 listed
            trials in the period.
          </dd>
        </div>
        <div>
          <dt className="font-semibold">Typical wait so far, this area</dt>
          <dd className="text-ink-2">
            The median number of days that open Crown Court trial cases had been waiting since the court received them.
            MoJ publishes this for local criminal justice areas, not individual courts, so it is shown for the area the
            court is in.
          </dd>
        </div>
      </dl>

      <h2 className="mt-8 font-serif text-2xl font-semibold">Limits</h2>
      <p className="mt-3 text-ink-2">
        Court-level statistics can move a lot from quarter to quarter, especially at small courts. Cases can be moved
        between courts. Nothing on this site is legal advice or a prediction about any individual case. Always follow
        the instructions in your court letter and speak to a solicitor about your own case.
      </p>
    </div>
  );
}
