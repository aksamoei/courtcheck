# Data pipeline

Builds `data/crown-courts.json` and `data/court-slugs.json` from official statistics. Python 3.8+, standard library only.

```sh
python3 pipeline/fetch.py          # download MoJ data tools into pipeline/.cache/ (resumable)
cd pipeline && python3 build_crown.py
```

Sources (Open Government Licence v3.0):
- MoJ Criminal court statistics quarterly: Crown Court receipts/disposals/open cases, trial effectiveness and open case duration tools. Update `CCSQ_RELEASE` in `fetch.py` each quarter.
- GOV.UK Find a court or tribunal JSON (`courts_fct.py`), cached in `pipeline/.cache/fct/`. Hand-checked name matches live in `OVERRIDES`.

The MoJ tools are Excel pivot tables; `pivot.py` streams rows straight out of the pivot cache XML.
