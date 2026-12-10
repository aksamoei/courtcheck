"""Download the MoJ data files the pipeline needs into pipeline/.cache/.

Usage:
  python3 pipeline/fetch.py                  # all sets
  python3 pipeline/fetch.py ccsq             # court statistics only (~100 MB)
  python3 pipeline/fetch.py cjs              # sentencing data (large: run on the VPS)
  python3 pipeline/fetch.py --seed-dir DIR   # copy already-downloaded files first

Downloads resume after interruption (HTTP Range), so this is safe to re-run on
slow connections. Update the release slugs below each quarter.
"""

import argparse
import json
import os
import shutil
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, ".cache")

# Criminal court statistics quarterly: caseload and trials per Crown Court and magistrates' area.
CCSQ_RELEASE = "criminal-court-statistics-quarterly-april-to-june-2026"
# Criminal justice statistics quarterly: sentencing outcomes by offence and police force area.
CJS_RELEASE = "criminal-justice-statistics-quarterly-june-2026"

# set name -> (release slug, {attachment title on GOV.UK: local filename})
SETS = {
    "ccsq": (CCSQ_RELEASE, {
        "Crown Court receipts, disposals and open cases tool": "cc_rdos_tool.xlsx",
        "Trial effectiveness at the criminal courts tool": "trials_tool.xlsx",
        "Crown Court open case duration tool": "cc_open_tool.xlsx",
        "Magistrates' courts receipts, disposals and open cases tool": "mags_rdos_tool.xlsx",
        "Magistrates' courts timeliness tool": "time_mags_tool.xlsx",
    }),
    "cjs": (CJS_RELEASE, {
        "Outcomes by Offence data tool: June 2026": "cjs_outcomes_by_offence.xlsx",
        "Crown court data tool: June 2026": "cjs_crown_court.xlsx",
        "Data behind interactive tools: Outcomes by Offence June 2026 (csv)": "cjs_outcomes_by_offence_csv.zip",
    }),
}

UA = {"User-Agent": "courtcheck-pipeline/0.1"}


def attachments(slug: str) -> dict:
    url = f"https://www.gov.uk/api/content/government/statistics/{slug}"
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
        d = json.load(r)
    return {a["title"]: a["url"] for a in d["details"]["attachments"] if a.get("url")}


def download(url: str, dest: str) -> None:
    part = dest + ".part"
    have = os.path.getsize(part) if os.path.exists(part) else 0
    req = urllib.request.Request(url, headers={**UA, **({"Range": f"bytes={have}-"} if have else {})})
    with urllib.request.urlopen(req, timeout=300) as r:
        if have and r.status != 206:
            have = 0  # server ignored Range; start over
        total = have + int(r.headers.get("Content-Length") or 0)
        with open(part, "ab" if have else "wb") as f:
            done = have
            while True:
                chunk = r.read(1 << 16)
                if not chunk:
                    break
                f.write(chunk)
                done += len(chunk)
                if total and sys.stdout.isatty():
                    print(f"\r  {os.path.basename(dest)} {done/1e6:.1f}/{total/1e6:.1f} MB", end="", flush=True)
    print(f"  {os.path.basename(dest)} {done/1e6:.1f} MB")
    os.replace(part, dest)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("sets", nargs="*", help=f"which file sets to fetch: {', '.join(SETS)} (default: all)")
    ap.add_argument("--seed-dir", help="directory with already-downloaded files")
    args = ap.parse_args()
    unknown = [s for s in args.sets if s not in SETS]
    if unknown:
        sys.exit(f"unknown set(s): {', '.join(unknown)}; choose from {', '.join(SETS)}")
    os.makedirs(CACHE, exist_ok=True)

    for name in args.sets or list(SETS):
        release, files = SETS[name]
        if args.seed_dir:
            for fn in files.values():
                src = os.path.join(args.seed_dir, fn)
                if os.path.exists(src) and not os.path.exists(os.path.join(CACHE, fn)):
                    shutil.copy(src, CACHE)
                    print("seeded", fn)
        links = attachments(release)
        for title, fn in files.items():
            dest = os.path.join(CACHE, fn)
            if os.path.exists(dest):
                print("cached", fn)
                continue
            if title not in links:
                sys.exit(f"attachment not found in {release}: {title!r}")
            print("downloading", fn)
            download(links[title], dest)


if __name__ == "__main__":
    main()
