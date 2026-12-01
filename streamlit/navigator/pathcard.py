"""把各引擎的結果組成一張「居住路徑卡」。所有數字都在這裡算好，LLM只負責說明。"""
from __future__ import annotations

from dataclasses import asdict

from . import eligibility, finance, listings
from .data import Context
from .models import Profile

TYPICAL_PING = 25  # 用來估「通勤範圍內一間2房」的坪數


def districts_in_range(p: Profile, ctx: Context, a: finance.Assessment) -> list[dict]:
    rows = []
    for r in ctx.market.to_dict("records"):
        minutes = ctx.commute_minutes(r["district"], p.work_district)
        if minutes is None or minutes > p.max_commute:
            continue
        rows.append({
            "district": r["district"], "city": r["city"], "commute": minutes,
            "rent_suite": int(r["rent_per_ping"] * 10), "rent_2room": int(r["rent_per_ping"] * TYPICAL_PING),
            "price_2room": int(r["price_per_ping_wan"] * 10000 * TYPICAL_PING),
            "rent_ok": r["rent_per_ping"] * 10 <= a.affordable_rent,
            "source": r.get("source", ""),
        })
    return sorted(rows, key=lambda x: x["commute"])


def build(p: Profile, ctx: Context) -> dict:
    a = finance.assess(p, ctx.params)
    work_city = ctx.city_of(p.work_district)
    area = districts_in_range(p, ctx, a)

    rent = eligibility.rent_subsidy(p, ctx.rent_rules, work_city)
    youth_years = a.loan_years
    youth = eligibility.youth_mortgage(p, ctx.youth_rules, youth_years, city=work_city)
    if "max_loan_years" in youth.figures:
        youth_years = youth.figures["max_loan_years"]
        a = finance.assess(p, ctx.params, loan_years=youth_years)

    cheapest = min(area, key=lambda x: x["price_2room"]) if area else None
    target_price = cheapest["price_2room"] if cheapest else a.safe_price
    plan = finance.down_payment_plan(a, target_price, ctx.params)

    safe_enough = a.safe_price >= target_price
    if p.goal == "rent":
        verdict = "穩定租屋"
    elif safe_enough and plan["months"] == 0:
        verdict = "可評估購屋"
    else:
        verdict = "先租屋、存頭期款"

    recs = listings.recommend(p, ctx, kind="rent", top=3, a=a)
    sale_recs = listings.recommend(p, ctx, kind="sale", top=3, a=a)

    youth_sched = None
    if youth.status != eligibility.NO and a.safe_loan > 0:
        loan = min(a.safe_loan, youth.figures["loan_cap"])
        youth_sched = finance.youth_payment_schedule(
            loan, youth_years, ctx.params, youth.figures["subsidized_rate"], youth.figures["subsidy_years"])

    return {
        "profile": asdict(p),
        "assessment": asdict(a),
        "gap_ratio": a.gap_ratio,
        "work_city": work_city,
        "area": area,
        "cheapest_area": cheapest,
        "rent_subsidy": asdict(rent),
        "youth": asdict(youth),
        "youth_schedule": youth_sched,
        "plan": plan,
        "verdict": verdict,
        "rent_recs": recs,
        "sale_recs": sale_recs,
    }
