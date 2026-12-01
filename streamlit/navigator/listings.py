"""物件推薦與物件健檢。

物件來源：使用者貼上的物件、社宅招租（手動整理）、標明「模擬」的物件。
銀行只做評估與推薦，帶看、議價、簽約轉介持照業者。
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from . import eligibility, finance, repair
from .data import Context
from .models import Profile


@dataclass
class ListingCheck:
    listing: dict
    fairness: str = "無法比較"          # 偏低 / 合理 / 偏高 / 無法比較
    fairness_ratio: float | None = None  # 開價 / 行政區中位數
    monthly_cost: int = 0                # 租金或房貸月付（壓力利率）
    cost_ratio: float = 0.0              # 占收入比例
    affordable: bool = True
    subsidy: eligibility.Result | None = None
    after_subsidy: int | None = None
    youth: eligibility.Result | None = None
    repair: repair.RepairOutlook | None = None
    commute: int | None = None
    flags: list[str] = field(default_factory=list)
    score: float = 0.0
    reasons: list[str] = field(default_factory=list)


def _fairness(listing: dict, ctx: Context) -> tuple[str, float | None]:
    row = ctx.district_row(listing.get("district", ""))
    ping = float(listing.get("ping") or 0)
    if not row or ping <= 0:
        return "無法比較", None
    band = ctx.params["fair_price_band"]
    if listing.get("kind") == "rent":
        median = row["rent_per_ping"] * ping
        ratio = listing["rent"] / median
    else:
        median = row["price_per_ping_wan"] * 10000 * ping
        ratio = listing["price"] / median
    label = "偏高" if ratio > 1 + band else "偏低" if ratio < 1 - band else "合理"
    return label, round(ratio, 2)


def check(listing: dict, p: Profile, ctx: Context, a: finance.Assessment | None = None) -> ListingCheck:
    a = a or finance.assess(p, ctx.params)
    c = ListingCheck(listing=listing)
    city = listing.get("city") or ctx.city_of(listing.get("district", ""))
    c.fairness, c.fairness_ratio = _fairness(listing, ctx)
    if listing.get("district") and p.work_district:
        c.commute = ctx.commute_minutes(listing["district"], p.work_district)

    rooftop = bool(int(listing.get("rooftop_addition") or 0))
    if listing.get("kind") == "rent":
        rent = int(listing["rent"])
        c.monthly_cost = rent
        c.subsidy = eligibility.rent_subsidy(p, ctx.rent_rules, city, rent=rent, legal_housing=not rooftop)
        amt = c.subsidy.figures.get("amount_monthly") if c.subsidy.status != eligibility.NO else None
        c.after_subsidy = rent - amt if amt else rent
        if rooftop:
            c.flags.append("頂樓加蓋：不能申請租金補貼，也要留意安全與漏水")
    else:
        price = int(listing["price"])
        loan = min(price * ctx.params["max_ltv"], price - a.down_payment_available)
        loan = max(0, loan)
        c.monthly_cost = int(finance.monthly_payment(loan, a.stress_rate, a.loan_years)) + p.monthly_debt
        c.youth = eligibility.youth_mortgage(p, ctx.youth_rules, a.loan_years, price=price, city=city)
        down_need = price * ctx.params["down_payment_ratio"]
        if a.down_payment_available < down_need:
            c.flags.append(f"頭期款還差{(down_need - a.down_payment_available) / 1e4:,.0f}萬元（已保留{a.emergency_fund / 1e4:,.0f}萬元緊急預備金）")
        c.repair = repair.assess(
            age=int(listing.get("age") or 0), households=int(listing.get("households") or 1),
            fund_balance=int(listing.get("community_fund") or 0),
            has_committee=bool(int(listing.get("has_committee") or 0)),
            elevator=bool(int(listing.get("elevator") or 0)), city=city, rules=ctx.repair_rules)
        if c.repair.level != "低":
            c.flags.append(f"社區修繕風險{c.repair.level}：10年內每戶可能要多分攤約{c.repair.gap / max(1, int(listing.get('households') or 1)) / 1e4:,.1f}萬元")

    c.cost_ratio = c.monthly_cost / a.income if a.income else 1.0
    c.affordable = c.cost_ratio <= ctx.params["safe_housing_cost_ratio"] + 1e-9
    if not c.affordable:
        c.flags.append(f"居住支出占收入{c.cost_ratio:.0%}，超過安心線{ctx.params['safe_housing_cost_ratio']:.0%}")
    if c.fairness == "偏高":
        c.flags.append(f"開價比{listing.get('district')}同類行情高約{(c.fairness_ratio - 1):.0%}")
    return c


def _score(c: ListingCheck, p: Profile, ctx: Context) -> None:
    """可負擔與通勤是門檻；之後依補貼後實付、價格合理度、合法性、通勤加權排序。"""
    ratio = c.cost_ratio
    effective = (c.after_subsidy if c.after_subsidy is not None else c.monthly_cost)
    s = 0.0
    s += 40 * max(0.0, 1 - effective / max(1, ctx.params["safe_housing_cost_ratio"] * p.household_income))
    if c.fairness_ratio:
        s += 25 * max(0.0, min(1.0, 1.3 - c.fairness_ratio) / 0.5)
    if c.commute is not None:
        s += 20 * max(0.0, 1 - c.commute / max(1, p.max_commute))
    if c.subsidy and c.subsidy.status != eligibility.NO:
        s += 15
    if c.repair and c.repair.level == "高":
        s -= 15
    if int(c.listing.get("rooftop_addition") or 0):
        s -= 30  # 頂加：不能申請租補，安全與漏水風險高
    c.score = round(s, 1)

    if c.after_subsidy is not None and c.after_subsidy < c.monthly_cost:
        c.reasons.append(f"申請租補後每月實付約{c.after_subsidy:,}元")
    c.reasons.append(f"居住支出占收入{ratio:.0%}")
    if c.fairness != "無法比較":
        c.reasons.append(f"價格{c.fairness}（行情的{c.fairness_ratio:.0%}）")
    if c.commute is not None:
        c.reasons.append(f"到{p.work_district}約{c.commute}分鐘")


def recommend(p: Profile, ctx: Context, kind: str = "rent", top: int = 5,
              a: finance.Assessment | None = None) -> list[ListingCheck]:
    a = a or finance.assess(p, ctx.params)
    out = []
    for listing in ctx.listings[ctx.listings["kind"] == kind].to_dict("records"):
        if p.preferred_room and listing["room_type"] not in p.preferred_room:
            continue
        c = check(listing, p, ctx, a)
        if not c.affordable:
            continue
        if c.commute is not None and c.commute > p.max_commute:
            continue
        _score(c, p, ctx)
        out.append(c)
    return sorted(out, key=lambda c: c.score, reverse=True)[:top]


# ---------- 物件文字解析（沒有LLM時的備援） ----------

_NUM = r"([\d,]+(?:\.\d+)?)"


def _to_num(s: str) -> float:
    return float(s.replace(",", ""))


def parse_listing_text(text: str, districts: list[str]) -> dict:
    """從物件網頁貼上的文字抓出主要欄位。抓不到的欄位留空，交給使用者補。"""
    t = text.replace("　", " ")
    out: dict = {"source": "使用者貼上"}
    for d in districts:
        if d in t or d.rstrip("區") + "區" in t:
            out["district"] = d
            break
    if m := re.search(r"(總價|售價|開價)[^\d]{0,6}" + _NUM + r"\s*萬", t):
        out["kind"], out["price"] = "sale", int(_to_num(m.group(2)) * 10000)
    elif m := re.search(r"(月租|租金|租)[^\d]{0,6}" + _NUM + r"\s*(萬)?", t):
        val = _to_num(m.group(2)) * (10000 if m.group(3) else 1)
        out["kind"], out["rent"] = "rent", int(val)
    elif m := re.search(_NUM + r"\s*元\s*/\s*月", t):
        out["kind"], out["rent"] = "rent", int(_to_num(m.group(1)))
    if m := re.search(_NUM + r"\s*坪", t):
        out["ping"] = _to_num(m.group(1))
    if m := re.search(r"屋齡[^\d]{0,4}" + _NUM, t):
        out["age"] = int(_to_num(m.group(1)))
    if m := re.search(r"(\d+)\s*戶", t):
        out["households"] = int(m.group(1))
    out["rooftop_addition"] = int(bool(re.search(r"頂加|頂樓加蓋|加蓋", t)))
    out["elevator"] = int(bool(re.search(r"電梯|大樓|華廈", t)) and not re.search(r"無電梯|沒有電梯", t))
    if m := re.search(r"(套房|[1-5一二三四五]房)", t):
        out["room_type"] = m.group(1)
    out["has_committee"] = int(bool(re.search(r"管委會|管理委員會|管理費", t)))
    return out


REQUIRED = {"rent": ["district", "ping", "rent"], "sale": ["district", "ping", "price", "age"]}


def missing_fields(parsed: dict) -> list[str]:
    kind = parsed.get("kind")
    if not kind:
        return ["kind"]
    return [k for k in REQUIRED[kind] if not parsed.get(k)]
