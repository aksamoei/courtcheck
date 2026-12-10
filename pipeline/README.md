# Data pipeline

Builds `data/crown-courts.json`, `data/court-slugs.json`, `data/sentencing.json` and `data/sentencing-slugs.json` from official statistics. Python 3.10+, standard library only.

Normally run on the VPS via `deploy/refresh-data.sh` (see `deploy/DEPLOY.md`): the MoJ downloads are large. Locally:

```sh
python3 pipeline/fetch.py ccsq cjs  # court statistics (~32 MB) and sentencing (~430 MB)
cd pipeline && python3 build_crown.py
python3 build_sentencing.py         # streams a 3 GB CSV out of the zip: ~15 min on the VPS
```

Sources (Open Government Licence v3.0):
- MoJ Criminal court statistics quarterly: Crown Court receipts/disposals/open cases, trial effectiveness and open case duration tools. Update the release slugs in `fetch.py` each quarter.
- MoJ Criminal justice statistics quarterly: sentencing outcomes by offence and police force area (CSV bundle; the matching Excel tools use an embedded data model with no readable rows).
- GOV.UK Find a court or tribunal JSON (`courts_fct.py`), cached in `pipeline/.cache/fct/`. Hand-checked name matches live in `OVERRIDES`.

The court-statistics tools are Excel pivot tables; `pivot.py` streams rows straight out of the pivot cache XML.

Sentencing offences are curated in `OFFENCES` at the top of `build_sentencing.py`: each maps a page slug to MoJ offence classes (`cls`) or Home Office offence codes (`ho`). Adding one there adds a page.
