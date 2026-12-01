"""把內政部實價登錄原始CSV轉成各行政區的租金與房價中位數，覆蓋 data/district_market.csv。

到「內政部不動產交易實價查詢服務網」下載開放資料（CSV），放進 data/raw/：
- 不動產買賣：檔名通常是 <縣市代碼>_lvr_land_a.csv（臺北市 a、新北市 f）
- 不動產租賃：檔名通常是 <縣市代碼>_lvr_land_c.csv

原始檔第一列是中文欄名、第二列是英文欄名，本程式會自動跳過英文列。
只保留住宅用途、排除整棟與車位交易，以平方公尺換算坪（1坪 = 3.30579平方公尺）。

用法：python scripts/build_lvr_medians.py data/raw/a_lvr_land_a.csv data/raw/a_lvr_land_c.csv ...
"""
from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd

PING = 3.30579
CITY_BY_PREFIX = {"a": "臺北市", "f": "新北市"}
OUT = Path(__file__).resolve().parent.parent / "data" / "district_market.csv"


def load(path: Path) -> pd.DataFrame:
    df = pd.read_csv(path, dtype=str)
    if len(df) and str(df.iloc[0, 0]).startswith("The "):
        df = df.iloc[1:]
    df["city"] = CITY_BY_PREFIX.get(path.name[0].lower(), "")
    return df


def residential(df: pd.DataFrame) -> pd.DataFrame:
    use = df.get("主要用途", pd.Series("", index=df.index)).fillna("")
    kind = df.get("建物型態", pd.Series("", index=df.index)).fillna("")
    target = df.get("交易標的", pd.Series("", index=df.index)).fillna("")
    mask = use.str.contains("住") & ~kind.str.contains("透天|店面|辦公|廠") & ~target.str.fullmatch("車位")
    return df[mask]


def main(paths: list[str]) -> None:
    sales, rents = [], []
    for p in map(Path, paths):
        df = residential(load(p))
        if p.stem.endswith("_c"):
            area = pd.to_numeric(df["建物總面積平方公尺"], errors="coerce") / PING
            total = pd.to_numeric(df["總額元"], errors="coerce")
            df = df.assign(rent_per_ping=total / area)
            rents.append(df[["city", "鄉鎮市區", "rent_per_ping"]])
        else:
            unit = pd.to_numeric(df["單價元平方公尺"], errors="coerce") * PING / 10000
            df = df.assign(price_per_ping_wan=unit)
            sales.append(df[["city", "鄉鎮市區", "price_per_ping_wan"]])
    rent = pd.concat(rents).groupby(["city", "鄉鎮市區"])["rent_per_ping"].median() if rents else None
    sale = pd.concat(sales).groupby(["city", "鄉鎮市區"])["price_per_ping_wan"].median() if sales else None
    out = pd.concat([s for s in (rent, sale) if s is not None], axis=1).reset_index()
    out = out.rename(columns={"鄉鎮市區": "district"}).round({"rent_per_ping": 0, "price_per_ping_wan": 1})
    out["source"] = "實價登錄"
    out.to_csv(OUT, index=False)
    print(f"已寫入 {OUT}，共 {len(out)} 個行政區")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
