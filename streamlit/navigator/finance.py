"""財力試算：可負擔租金、安心額度與「最高可借」對照、頭期款時間軸。"""
from __future__ import annotations

import math
from dataclasses import dataclass

from .models import Profile


def monthly_payment(principal: float, annual_rate: float, years: int) -> float:
    """本息平均攤還的每月付款。"""
    if principal <= 0:
        return 0.0
    n = years * 12
    r = annual_rate / 12
    if r == 0:
        return principal / n
    return principal * r * (1 + r) ** n / ((1 + r) ** n - 1)


def principal_for_payment(payment: float, annual_rate: float, years: int) -> float:
    """每月付得起payment時，最多能借多少。"""
    if payment <= 0:
        return 0.0
    n = years * 12
    r = annual_rate / 12
    if r == 0:
        return payment * n
    return payment * ((1 + r) ** n - 1) / (r * (1 + r) ** n)


@dataclass
class Assessment:
    income: int
    living_cost: int
    affordable_rent: int
    monthly_saving_if_renting: int
    emergency_fund: int
    down_payment_available: int
    safe_payment: int
    safe_loan: int
    safe_price: int          # 房貸撐得起的房價（存夠兩成頭期款時）
    buy_now_price: int       # 以目前可動用存款當頭期款，現在買得起的房價
    bank_max_loan: int
    bank_max_price: int
    loan_years: int
    market_rate: float
    stress_rate: float

    @property
    def gap_ratio(self) -> float:
        """「最高可借」比「安心額度」多出幾成。"""
        return 0.0 if self.safe_loan == 0 else self.bank_max_loan / self.safe_loan - 1


def assess(p: Profile, params: dict, loan_years: int | None = None) -> Assessment:
    years = loan_years or params["default_loan_years"]
    living = p.living_cost if p.living_cost is not None else params["living_cost_monthly_default"]
    income = p.household_income
    ratio = params["safe_housing_cost_ratio"]

    affordable_rent = int(round(max(0, income * ratio - p.monthly_debt), -2))
    saving = income - living - p.monthly_debt - affordable_rent

    emergency = living * params["emergency_fund_months"]
    down_avail = max(0, p.savings - emergency)

    rate = params["market_mortgage_rate"]
    stress = rate + params["stress_rate_add"]
    # 安心額度：利率多1個百分點時，房貸加既有負債仍不超過收入的安心線
    safe_payment = max(0, income * ratio - p.monthly_debt)
    safe_loan = principal_for_payment(safe_payment, stress, years)
    # 一般試算的「最高可借」：以銀行常見的負債比上限、現行利率計算
    bank_payment = max(0, income * params["bank_max_payment_ratio"] - p.monthly_debt)
    bank_loan = principal_for_payment(bank_payment, rate, years)

    ltv = params["max_ltv"]
    dp = params["down_payment_ratio"]

    safe_price = safe_loan / ltv
    # 現在就買：貸款不超過八成、頭期款至少兩成
    buy_now = min(safe_price, down_avail / dp if dp else math.inf)

    return Assessment(
        income=income,
        living_cost=living,
        affordable_rent=affordable_rent,
        monthly_saving_if_renting=int(saving),
        emergency_fund=int(emergency),
        down_payment_available=int(down_avail),
        safe_payment=int(safe_payment),
        safe_loan=int(round(safe_loan, -4)),
        safe_price=int(round(safe_price, -4)),
        buy_now_price=int(round(buy_now, -4)),
        bank_max_loan=int(round(bank_loan, -4)),
        bank_max_price=int(round(bank_loan / ltv, -4)),
        loan_years=years,
        market_rate=rate,
        stress_rate=stress,
    )


def months_to_save(target: float, savings: float, monthly_saving: float) -> int | None:
    """存到target要幾個月；每月存不了錢時回傳None。"""
    if savings >= target:
        return 0
    if monthly_saving <= 0:
        return None
    return math.ceil((target - savings) / monthly_saving)


def down_payment_plan(a: Assessment, target_price: float, params: dict) -> dict:
    """以目標房價計算頭期款與緊急預備金合計要存多少、要多久。"""
    need = target_price * params["down_payment_ratio"] + a.emergency_fund
    have = a.down_payment_available + a.emergency_fund
    months = months_to_save(need, have, a.monthly_saving_if_renting)
    return {
        "target_price": int(target_price),
        "down_payment": int(target_price * params["down_payment_ratio"]),
        "need_total": int(need),
        "have": int(have),
        "monthly_saving": a.monthly_saving_if_renting,
        "months": months,
        "years": None if months is None else round(months / 12, 1),
    }


def youth_payment_schedule(loan: float, years: int, params: dict, youth_rate: float, youth_years: int) -> dict:
    """青安優惠利率期間與期滿後的月付比較（期滿後以市場利率重算剩餘本金）。"""
    market = params["market_mortgage_rate"]
    pay_youth = monthly_payment(loan, youth_rate, years)
    # 計算優惠期滿時的剩餘本金
    r = youth_rate / 12
    k = youth_years * 12
    remaining = loan * (1 + r) ** k - pay_youth * (((1 + r) ** k - 1) / r if r else k)
    pay_after = monthly_payment(remaining, market, years - youth_years)
    return {"during": int(pay_youth), "after": int(pay_after), "remaining": int(remaining)}
