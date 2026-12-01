"""產生Demo用的示意資料：行政區行情、通勤時間、模擬物件。

這些都不是真實資料：
- district_market.csv：行政區租金與房價中位數的示意值。拿到實價登錄原始檔後，
  改跑 scripts/build_lvr_medians.py 覆蓋成真實中位數。
- commute.csv：以行政區中心點直線距離粗估的通勤分鐘數。
- listings_mock.csv：隨機產生的模擬物件，每筆都標明「模擬」。

用法：python scripts/make_demo_data.py
"""
from __future__ import annotations

import csv
import math
import random
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"

# 行政區：(縣市, 月租每坪中位數示意, 房價每坪萬元示意, 緯度, 經度)
DISTRICTS = {
    "大安區": ("臺北市", 1300, 120, 25.026, 121.543),
    "中正區": ("臺北市", 1250, 110, 25.032, 121.519),
    "信義區": ("臺北市", 1250, 110, 25.033, 121.568),
    "松山區": ("臺北市", 1200, 105, 25.050, 121.558),
    "中山區": ("臺北市", 1150, 95, 25.064, 121.533),
    "內湖區": ("臺北市", 1000, 80, 25.069, 121.589),
    "士林區": ("臺北市", 950, 80, 25.093, 121.520),
    "萬華區": ("臺北市", 950, 65, 25.035, 121.497),
    "文山區": ("臺北市", 900, 70, 24.989, 121.570),
    "北投區": ("臺北市", 850, 65, 25.132, 121.501),
    "永和區": ("新北市", 850, 65, 25.008, 121.516),
    "板橋區": ("新北市", 850, 65, 25.011, 121.462),
    "新店區": ("新北市", 850, 62, 24.968, 121.537),
    "三重區": ("新北市", 800, 60, 25.062, 121.488),
    "中和區": ("新北市", 800, 60, 24.999, 121.494),
    "新莊區": ("新北市", 750, 55, 25.036, 121.432),
    "土城區": ("新北市", 700, 52, 24.972, 121.444),
    "汐止區": ("新北市", 700, 48, 25.063, 121.660),
}

JOB_HUBS = ["信義區", "中山區", "內湖區", "中正區", "板橋區"]

ROOM_TYPES = {  # 房型: (最小坪, 最大坪)
    "套房": (8, 12),
    "1房": (12, 18),
    "2房": (18, 28),
    "3房": (28, 40),
}

FEATURES = ["近捷運", "採光佳", "可寵物", "有陽台", "近市場", "安靜巷弄", "近公園"]


def km(a: tuple[float, float], b: tuple[float, float]) -> float:
    lat1, lon1, lat2, lon2 = map(math.radians, (*a, *b))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 2 * 6371 * math.asin(math.sqrt(h))


def write_market() -> None:
    with open(DATA / "district_market.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["city", "district", "rent_per_ping", "price_per_ping_wan", "source"])
        for d, (city, rent, price, _, _) in DISTRICTS.items():
            w.writerow([city, d, rent, price, "示意"])


def write_commute() -> None:
    with open(DATA / "commute.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["home_district", "work_district", "minutes", "source"])
        for home, h in DISTRICTS.items():
            for work in JOB_HUBS:
                dist = km(h[3:], DISTRICTS[work][3:])
                minutes = 10 if home == work else round(12 + dist * 3.0)
                w.writerow([home, work, minutes, "示意"])


def write_listings(n_rent: int = 36, n_sale: int = 14, seed: int = 42) -> None:
    rng = random.Random(seed)
    rows = []
    names = list(DISTRICTS)
    for i in range(n_rent + n_sale):
        kind = "rent" if i < n_rent else "sale"
        d = rng.choice(names)
        city, rent_pp, price_pp, _, _ = DISTRICTS[d]
        room = rng.choice(list(ROOM_TYPES) if kind == "rent" else ["1房", "2房", "2房", "3房"])
        lo, hi = ROOM_TYPES[room]
        ping = round(rng.uniform(lo, hi), 1)
        age = rng.randint(3, 50)
        rooftop = kind == "rent" and age > 20 and rng.random() < 0.15
        elevator = age < 28 or rng.random() < 0.3
        households = rng.randint(8, 120) if elevator else rng.randint(8, 20)
        committee = age < 30 or rng.random() < 0.4
        fund = 0
        if committee:
            fund = round(rng.uniform(0.3, 6.0) * 10000 * households, -4)
        rent = price = 0
        if kind == "rent":
            factor = rng.uniform(0.85, 1.25) * (0.75 if rooftop else 1.0)
            rent = int(round(rent_pp * ping * factor / 500) * 500)
        else:
            factor = rng.uniform(0.85, 1.2) * (1.08 if age < 10 else 1.0)
            price = int(round(price_pp * ping * factor, -1) * 10000)
        title = f"【模擬】{d}{room}・{rng.choice(FEATURES)}" + ("・頂樓加蓋" if rooftop else "")
        rows.append({
            "id": f"M{i + 1:03d}", "kind": kind, "title": title, "city": city, "district": d,
            "room_type": room, "ping": ping, "age": age, "rooftop_addition": int(rooftop),
            "elevator": int(elevator), "households": households, "has_committee": int(committee),
            "community_fund": int(fund), "rent": rent, "price": price, "source": "模擬",
        })
    with open(DATA / "listings_mock.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)


if __name__ == "__main__":
    DATA.mkdir(exist_ok=True)
    write_market()
    write_commute()
    write_listings()
    print("已產生 data/district_market.csv、data/commute.csv、data/listings_mock.csv（皆為示意或模擬資料）")
