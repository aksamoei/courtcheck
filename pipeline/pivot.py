"""Stream rows out of the pivot cache of an MoJ "data tool" .xlsx file.

MoJ publishes its court statistics as Excel pivot tools. The underlying rows
live in the workbook's pivot cache (xl/pivotCache/*), so we read that directly
with the standard library instead of depending on openpyxl/pandas.
"""

import os
import re
import zipfile
from typing import Dict, Iterator, List, Optional
from xml.etree.ElementTree import iterparse

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
_ITEM = re.compile(r'<(s|n|b|d|e)\s+v="([^"]*)"|<m\s*/>')


def _field_items(body: str) -> List[Optional[str]]:
    shared = re.search(r"<sharedItems[^>]*>(.*?)</sharedItems>", body, re.S)
    if not shared:
        return []
    return [m.group(2) if m.group(1) else None for m in _ITEM.finditer(shared.group(1))]


def cache_fields(path: str, n: int = 1) -> List[str]:
    with zipfile.ZipFile(path) as z:
        x = z.read(f"xl/pivotCache/pivotCacheDefinition{n}.xml").decode("utf8", "ignore")
    return re.findall(r'<cacheField name="([^"]+)"', x)


def rows(path: str, n: int = 1) -> Iterator[Dict[str, Optional[str]]]:
    """Yield each cache record as {field_name: value-as-string-or-None}."""
    with zipfile.ZipFile(path) as z:
        x = z.read(f"xl/pivotCache/pivotCacheDefinition{n}.xml").decode("utf8", "ignore")
        fields = []
        for m in re.finditer(r'<cacheField name="([^"]+)"[^>]*?(?:/>|>(.*?)</cacheField>)', x, re.S):
            fields.append((m.group(1), _field_items(m.group(2) or "")))
        names = [f[0] for f in fields]
        with z.open(f"xl/pivotCache/pivotCacheRecords{n}.xml") as fh:
            for _, el in iterparse(fh):
                if el.tag != NS + "r":
                    continue
                out = {}
                for i, c in enumerate(el):
                    tag = c.tag[len(NS):]
                    v = c.get("v")
                    if tag == "x":
                        out[names[i]] = fields[i][1][int(v)]
                    elif tag == "m":
                        out[names[i]] = None
                    else:
                        out[names[i]] = v
                yield out
                el.clear()


def rows_with(path: str, *needed: str) -> Iterator[Dict[str, Optional[str]]]:
    """rows() from whichever pivot cache has all the needed fields. MoJ tools hold several
    caches and their order can change between releases."""
    n = 1
    while True:
        try:
            fields = cache_fields(path, n)
        except KeyError:
            raise SystemExit(f"{os.path.basename(path)}: no pivot cache has fields {needed}")
        if all(f in fields for f in needed):
            return rows(path, n)
        n += 1


def num(v: Optional[str]) -> float:
    try:
        return float(v) if v not in (None, "") else 0.0
    except ValueError:
        return 0.0


def year_of(v: Optional[str]) -> int:
    return int(float(v)) if v else 0
