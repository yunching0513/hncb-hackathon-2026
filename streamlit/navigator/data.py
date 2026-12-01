"""讀取規則表與資料表。規則改了只改JSON，不改程式。"""
from __future__ import annotations

import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent


@lru_cache
def rule(name: str) -> dict:
    return json.loads((ROOT / "rules" / f"{name}.json").read_text(encoding="utf-8"))


@lru_cache
def table(name: str) -> pd.DataFrame:
    return pd.read_csv(ROOT / "data" / f"{name}.csv")


@dataclass
class Context:
    """一次載入所有規則與資料，方便測試時替換。"""
    params: dict
    rent_rules: dict
    youth_rules: dict
    repair_rules: dict
    market: pd.DataFrame
    commute: pd.DataFrame
    listings: pd.DataFrame

    @classmethod
    def load(cls) -> "Context":
        return cls(
            params=rule("params"),
            rent_rules=rule("rent_subsidy"),
            youth_rules=rule("youth_mortgage_3"),
            repair_rules=rule("repair"),
            market=table("district_market"),
            commute=table("commute"),
            listings=table("listings_mock"),
        )

    def district_row(self, district: str) -> dict | None:
        hit = self.market[self.market["district"] == district]
        return None if hit.empty else hit.iloc[0].to_dict()

    def city_of(self, district: str) -> str | None:
        row = self.district_row(district)
        return row["city"] if row else None

    def commute_minutes(self, home: str, work: str) -> int | None:
        hit = self.commute[(self.commute["home_district"] == home) & (self.commute["work_district"] == work)]
        return None if hit.empty else int(hit.iloc[0]["minutes"])

    @property
    def districts(self) -> list[str]:
        return list(self.market["district"])

    @property
    def work_hubs(self) -> list[str]:
        return sorted(self.commute["work_district"].unique())
