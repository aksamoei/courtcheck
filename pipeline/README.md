# Data pipeline

Builds `data/crown-courts.json` and `data/court-slugs.json` from official statistics. Python 3.8+, standard library only.

Normally run on the VPS via `deploy/refresh-data.sh` (see `deploy/DEPLOY.md`): the MoJ downloads are large. Locally:

```sh
python3 pipeline/fetch.py ccsq      # court statistics (~32 MB); `cjs` = sentencing (~430 MB, unpacks to ~5 GB)
cd pipeline && python3 build_crown.py
```

Sources (Open Government Licence v3.0):
- MoJ Criminal court statistics quarterly: Crown Court receipts/disposals/open cases, trial effectiveness and open case duration tools. Update the release slugs in `fetch.py` each quarter.
- MoJ Criminal justice statistics quarterly: sentencing outcomes by offence and police force area (CSV bundle; the matching Excel tools use an embedded data model with no readable rows).
- GOV.UK Find a court or tribunal JSON (`courts_fct.py`), cached in `pipeline/.cache/fct/`. Hand-checked name matches live in `OVERRIDES`.

The court-statistics tools are Excel pivot tables; `pivot.py` streams rows straight out of the pivot cache XML.
