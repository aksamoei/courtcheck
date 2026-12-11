# Data pipeline

Builds `data/crown-courts.json`, `data/court-slugs.json`, `data/magistrates-courts.json`, `data/mags-slugs.json`, `data/sentencing.json`, `data/sentencing-slugs.json` and `data/guidelines.json` from official sources. Python 3.10+, standard library only.

A weekly GitHub Actions job (`.github/workflows/data-refresh.yml`) runs `check_releases.py`, rebuilds when MoJ publishes a new release and opens a pull request. By hand, run it on the VPS via `deploy/refresh-data.sh` (see `deploy/DEPLOY.md`): the MoJ downloads are large. Locally:

```sh
python3 pipeline/check_releases.py --update  # point fetch.py at the newest MoJ releases
python3 pipeline/fetch.py ccsq cjs civil family  # court statistics (~32 MB), sentencing (~430 MB), civil (~6 MB), family (~1 MB)
cd pipeline && python3 build_crown.py
python3 build_mags.py               # ~10 min: the magistrates' timeliness tool is large
python3 build_county.py             # county courts, from the civil justice CSVs
python3 build_family.py             # family court areas (run after build_county.py)
python3 build_sentencing.py         # streams a 3 GB CSV out of the zip: ~15 min on the VPS
python3 build_guidelines.py         # Sentencing Council guidelines; add --refresh to re-download the pages
```

`build_guidelines.py` is not part of `deploy/refresh-data.sh`: guidelines change a few times a year, not with the quarterly statistics. The weekly workflow runs it with `--refresh` and includes any change in its pull request.

Sources (Open Government Licence v3.0):
- MoJ Criminal court statistics quarterly: Crown Court receipts/disposals/open cases, trial effectiveness and open case duration tools. `check_releases.py` keeps the release slugs in `fetch.py` current.
- MoJ Criminal justice statistics quarterly: sentencing outcomes by offence and police force area (CSV bundle; the matching Excel tools use an embedded data model with no readable rows).
- MoJ Criminal court statistics quarterly, magistrates' courts: receipts/disposals/open cases per local justice area (LJA), trial effectiveness per LJA and timeliness per LCJB area. Magistrates' courts are listed with their LJA in `mags_courts.py`, from the MoJ 2025 Local Justice Areas consultation (Annex B); check it when MoJ renames or merges LJAs (`build_mags.py` stops if an LJA is missing from the statistics).
- MoJ Civil justice statistics quarterly: average weeks from claim to hearing (small claims; fast, multi and intermediate track trials), hearings, possession claims and bailiff repossessions per county court hearing centre (CSV bundle). Courts are listed by MoJ court code in `county_courts.py`, with their GOV.UK record; `build_county.py` names any new code with hearings that the list doesn't cover.
- MoJ Family court statistics quarterly: child arrangements and care case durations and open child arrangements cases per Designated Family Judge (DFJ) area (CSV bundle). County courts that hear children cases (GOV.UK areas of law) are placed in a DFJ area, or a region where the area isn't clear, in `family_areas.py`; `build_family.py` stops if a court is missing from it.
- Sentencing Council for England and Wales: offence guidelines (maximum, offence range, starting points and ranges by category), mapped to our offence slugs in `G` at the top of `build_guidelines.py`, with page HTML cached in `pipeline/.cache/sc/`. The script stops if a page loses the table it expects.
- GOV.UK Find a court or tribunal JSON (`courts_fct.py`), cached in `pipeline/.cache/fct/`. Hand-checked name matches live in `OVERRIDES`.

The court-statistics tools are Excel pivot tables; `pivot.py` streams rows straight out of the pivot cache XML. A tool can hold several caches whose order changes between releases: `rows_with()` picks the one with the fields you need.

Sentencing offences are curated in `OFFENCES` at the top of `build_sentencing.py`: each maps a page slug to MoJ offence classes (`cls`) or Home Office offence codes (`ho`). Adding one there adds a page.
