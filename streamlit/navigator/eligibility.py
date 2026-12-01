"""政策資格判斷：租金補貼、青安3.0。結論一律由規則表算出，並附上理由與來源。"""
from __future__ import annotations

from dataclasses import dataclass, field

from .models import Profile

OK, MAYBE, NO = "符合", "可能符合", "不符合"


@dataclass
class Result:
    program: str
    status: str
    reasons: list[str] = field(default_factory=list)
    missing: list[str] = field(default_factory=list)
    figures: dict = field(default_factory=dict)
    demo_values: list[str] = field(default_factory=list)  # 哪些數字是示意值
    sources: list[dict] = field(default_factory=list)


def rent_subsidy(p: Profile, rules: dict, city: str | None, rent: int | None = None,
                 legal_housing: bool | None = None) -> Result:
    r = rules["rules"]
    res = Result(program="300億租金補貼", status=OK, sources=rules.get("sources", []))
    fail = False

    if p.age < r["min_age"]:
        fail = True
        res.reasons.append(f"未滿{r['min_age']}歲")
    if p.owns_house:
        fail = True
        res.reasons.append("家庭成員（本人、配偶、未成年子女）名下有自有住宅")
    else:
        res.reasons.append("家庭成員無自有住宅")

    caps = rules["monthly_income_cap_per_person"]
    cap3 = caps.get(city) if city else None
    if cap3 is None:
        res.missing.append("租屋所在縣市的所得門檻")
    else:
        multiple = r["income_multiple_marriage_child"] if p.marriage_or_child else r["income_multiple_general"]
        cap = cap3 / r["income_multiple_general"] * multiple
        per_person = p.household_income / max(1, p.household_size)
        res.figures["income_cap_per_person"] = int(cap)
        res.figures["income_per_person"] = int(per_person)
        if per_person > cap:
            fail = True
            res.reasons.append(f"家庭每人每月平均所得{per_person:,.0f}元，高於門檻{cap:,.0f}元")
        else:
            label = "（婚育家庭放寬為最低生活費3.5倍）" if p.marriage_or_child else ""
            res.reasons.append(f"家庭每人每月平均所得{per_person:,.0f}元，低於門檻{cap:,.0f}元{label}")
        if not caps.get("verified"):
            res.demo_values.append("所得門檻為112年數字，請以115年公告更新")

    if legal_housing is False:
        fail = True
        res.reasons.append("承租的房子不是合法住宅（例如頂樓加蓋、違建），115年新申請案不能補貼")
    elif legal_housing is None:
        res.missing.append("承租的房子是否為合法住宅（頂樓加蓋、違建不行）")

    base = rules["base_amount_monthly"].get(city) if city else None
    if base:
        bonus = 0.0
        if p.marital == "newlywed":
            bonus += r["newlywed_bonus"]
        bonus += r["per_child_bonus"] * p.minor_children
        amount = base * (1 + bonus)
        if rent:
            amount = min(amount, rent)
        res.figures["amount_monthly"] = int(amount)
        res.figures["bonus_ratio"] = bonus
        if not rules["base_amount_monthly"].get("verified"):
            res.demo_values.append("補貼金額為示意值，請以國土署115年度金額表更新")

    if fail:
        res.status = NO
    elif res.missing:
        res.status = MAYBE
    return res


def youth_mortgage(p: Profile, rules: dict, loan_years: int, price: int | None = None,
                   city: str | None = None) -> Result:
    r = rules["rules"]
    res = Result(program="青安3.0", status=OK, sources=rules.get("sources", []))
    fail = False

    if p.age >= r["max_age_exclusive"]:
        fail = True
        res.reasons.append(f"申貸人須未滿{r['max_age_exclusive']}歲")
    else:
        res.reasons.append(f"年齡{p.age}歲，未滿{r['max_age_exclusive']}歲")

    if p.age + loan_years > r["age_plus_loan_years_max"]:
        max_years = r["age_plus_loan_years_max"] - p.age
        res.reasons.append(f"年齡加貸款年限不得超過{r['age_plus_loan_years_max']}，貸款年限最多{max_years}年")
        res.figures["max_loan_years"] = max_years

    if p.annual_income > r["max_annual_income_individual"]:
        fail = True
        res.reasons.append(f"個人年所得{p.annual_income:,}元，超過{r['max_annual_income_individual']:,}元上限")
    else:
        res.reasons.append(f"個人年所得{p.annual_income:,}元，未超過200萬元")

    if p.owns_house:
        fail = True
        res.reasons.append("名下已有自有住宅")
    if p.used_youth_loan_before:
        fail = True
        res.reasons.append("已核貸過青安，限貸一生一次")

    caps = r["loan_caps"]
    if p.minor_children > 0:
        loan_cap = caps["with_minor_child"]
    elif p.marital == "newlywed":
        loan_cap = caps["newlywed_within_2y"]
    else:
        loan_cap = caps["base"]
    res.figures["loan_cap"] = loan_cap

    if city:
        price_cap = r["price_caps"].get(city, r["price_caps"]["_default"])
        res.figures["price_cap"] = price_cap
        if price is not None:
            if price > price_cap:
                fail = True
                res.reasons.append(f"房屋總價{price/1e4:,.0f}萬元，超過{city}上限{price_cap/1e4:,.0f}萬元")
            else:
                res.reasons.append(f"房屋總價{price/1e4:,.0f}萬元，未超過{city}上限{price_cap/1e4:,.0f}萬元")
    else:
        res.missing.append("購屋縣市（決定總價上限）")

    res.figures["subsidized_rate"] = r["subsidized_rate"]
    res.figures["subsidy_years"] = r["subsidy_years"]
    if fail:
        res.status = NO
    elif res.missing:
        res.status = MAYBE
    return res
