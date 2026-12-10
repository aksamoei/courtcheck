import { national } from "@/lib/courts";
import { fmtInt, fmtPct, quarterEnd } from "@/lib/format";
import { OG_SIZE, shareCard } from "@/lib/og";

export const alt = "Court Check: Crown Court backlogs, trial delays and sentencing in England and Wales";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return shareCard({
    eyebrow: "Crown Courts and sentencing",
    title: "How long will your case take?",
    titleSize: 70,
    italic: "Check your Crown Court.",
    stats: [
      { label: `Cases waiting, ${quarterEnd(national.asOf).replace("end of ", "")}`, value: fmtInt(national.open) },
      { label: "Months of cases in the queue", value: national.backlogMonths.toFixed(1) },
      { label: "Trials that didn’t go ahead", value: fmtPct(national.trials.ineffectiveRate) },
    ],
  });
}
