"""Download the MoJ data tools the pipeline needs into pipeline/.cache/.

Usage:
  python3 pipeline/fetch.py                      # latest configured release
  python3 pipeline/fetch.py --seed-dir DIR       # copy already-downloaded files first

Downloads resume after interruption (HTTP Range), so this is safe to re-run on
slow connections.
"""

import argparse
import json
import os
import shutil
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, ".cache")

# Criminal court statistics quarterly (CCSQ). Update the slug each quarter.
CCSQ_RELEASE = "criminal-court-statistics-quarterly-april-to-june-2026"

# attachment title (as on GOV.UK) -> local filename
CCSQ_FILES = {
    "Crown Court receipts, disposals and open cases tool": "cc_rdos_tool.xlsx",
    "Trial effectiveness at the criminal courts tool": "trials_tool.xlsx",
    "Crown Court open case duration tool": "cc_open_tool.xlsx",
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
                if total:
                    print(f"\r  {os.path.basename(dest)} {done/1e6:.1f}/{total/1e6:.1f} MB", end="", flush=True)
    print()
    os.replace(part, dest)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--seed-dir", help="directory with already-downloaded tool files")
    args = ap.parse_args()
    os.makedirs(CACHE, exist_ok=True)

    if args.seed_dir:
        for name in CCSQ_FILES.values():
            src = os.path.join(args.seed_dir, name)
            if os.path.exists(src) and not os.path.exists(os.path.join(CACHE, name)):
                shutil.copy(src, CACHE)
                print("seeded", name)

    links = attachments(CCSQ_RELEASE)
    for title, name in CCSQ_FILES.items():
        dest = os.path.join(CACHE, name)
        if os.path.exists(dest):
            print("cached", name)
            continue
        if title not in links:
            sys.exit(f"attachment not found in release: {title!r}")
        print("downloading", name)
        download(links[title], dest)


if __name__ == "__main__":
    main()
