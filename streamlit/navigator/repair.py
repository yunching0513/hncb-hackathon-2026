"""社區修繕風險與整建維護基金試算（簡化版，修繕單價為粗估）。"""
from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class RepairOutlook:
    level: str                      # 低 / 中 / 高
    items: list[dict] = field(default_factory=list)
    total_cost: int = 0
    subsidy_est: int = 0
    self_funded: int = 0
    fund_balance: int = 0
    gap: int = 0
    monthly_per_household: int = 0  # 10年內補足缺口，每戶每月要多提撥多少
    subsidies: list[str] = field(default_factory=list)
    notes: list[str] = field(default_factory=list)


def assess(age: int, households: int, fund_balance: int, has_committee: bool, elevator: bool,
           city: str | None, rules: dict, horizon_years: int = 10) -> RepairOutlook:
    est = rules["estimates"]
    vr = rules["verified_rules"]
    households = max(1, households)
    out = RepairOutlook(level="低", fund_balance=int(fund_balance))

    for it in est["items"]:
        if it.get("only_if_no_elevator") and elevator:
            continue
        if age + horizon_years >= it["from_age"]:
            cost = it["per_household"] * households
            out.items.append({"name": it["name"], "cost": cost, "due": "已到期" if age >= it["from_age"] else f"約{it['from_age'] - age}年後"})
            out.total_cost += cost

    ratio = est["subsidy_ratio_assumption"]
    eligible_any = False
    if age >= vr["old_house_extension_min_age"]:
        out.subsidies.append("老宅延壽計畫（屋齡30年以上，先到先審）")
        eligible_any = True
    if city == "臺北市" and age >= 20:
        out.subsidies.append("臺北市整建維護／外牆安全整新補助（策略地區最高補助90%）")
        eligible_any = True
    if city == "新北市" and age >= 15:
        out.subsidies.append("新北市整建維護補助（立面修繕、耐震補強每案最高1,500萬元，增設電梯最高340萬元）")
        eligible_any = True

    out.subsidy_est = int(out.total_cost * ratio) if eligible_any else 0
    out.self_funded = out.total_cost - out.subsidy_est
    out.gap = max(0, out.self_funded - int(fund_balance))
    out.monthly_per_household = int(round(out.gap / households / (horizon_years * 12), -1))

    if not has_committee:
        out.notes.append("社區沒有管委會：申請補助需先成立管委會或推派管理負責人，這常是申請的第一道關卡。")
    if out.items and not est.get("verified"):
        out.notes.append("修繕費用為粗估，補助以五成估算，實際依估價與各縣市審查結果為準。")

    per_household_gap = out.gap / households
    if per_household_gap >= 100000 or (not has_committee and age >= 30):
        out.level = "高"
    elif per_household_gap >= 30000:
        out.level = "中"
    return out
