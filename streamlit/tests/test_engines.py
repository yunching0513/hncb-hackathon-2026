import math

import pytest

from navigator import eligibility, finance, listings, pathcard, repair
from navigator.data import Context
from navigator.models import Profile


@pytest.fixture(scope="module")
def ctx():
    return Context.load()


def test_payment_roundtrip():
    pay = finance.monthly_payment(10_000_000, 0.0245, 30)
    assert 39_000 < pay < 39_500  # 1,000萬、30年、2.45%約3.9萬
    assert math.isclose(finance.principal_for_payment(pay, 0.0245, 30), 10_000_000, rel_tol=1e-9)


def test_brake_is_stricter_than_bank(ctx):
    a = finance.assess(Profile(monthly_income=60000, savings=800000), ctx.params)
    assert a.safe_loan < a.bank_max_loan
    assert a.affordable_rent == 18000


def test_rent_subsidy_rooftop_rejected(ctx):
    p = Profile(monthly_income=45000)
    r = eligibility.rent_subsidy(p, ctx.rent_rules, "臺北市", rent=15000, legal_housing=False)
    assert r.status == eligibility.NO
    assert any("頂樓加蓋" in x for x in r.reasons)


def test_rent_subsidy_marriage_bonus(ctx):
    single = eligibility.rent_subsidy(Profile(), ctx.rent_rules, "臺北市", legal_housing=True)
    newly = eligibility.rent_subsidy(Profile(marital="newlywed", household_size=2, household_monthly_income=90000),
                                     ctx.rent_rules, "臺北市", legal_housing=True)
    assert newly.figures["amount_monthly"] == int(single.figures["amount_monthly"] * 1.5)
    assert newly.figures["income_cap_per_person"] > single.figures["income_cap_per_person"]


def test_youth_rules(ctx):
    r = eligibility.youth_mortgage(Profile(age=50), ctx.youth_rules, 30, price=10_000_000, city="臺北市")
    assert r.status == eligibility.NO
    r = eligibility.youth_mortgage(Profile(age=45), ctx.youth_rules, 40, price=30_000_000, city="新北市")
    assert r.status == eligibility.NO and r.figures["max_loan_years"] == 35
    r = eligibility.youth_mortgage(Profile(minor_children=1), ctx.youth_rules, 30, price=20_000_000, city="臺北市")
    assert r.status == eligibility.OK and r.figures["loan_cap"] == 15_000_000


def test_parse_listing_text(ctx):
    text = "【出租】板橋區 近捷運 2房 22.5坪 屋齡28年 月租 19,500元 有電梯 管理費另計"
    out = listings.parse_listing_text(text, ctx.districts)
    assert out["kind"] == "rent" and out["rent"] == 19500 and out["district"] == "板橋區"
    assert out["ping"] == 22.5 and out["age"] == 28 and out["elevator"] == 1
    sale = listings.parse_listing_text("新店區 3房 總價 1,580萬 32坪 屋齡35年 無電梯 頂樓", ctx.districts)
    assert sale["kind"] == "sale" and sale["price"] == 15_800_000 and sale["elevator"] == 0


def test_repair_old_building_without_committee(ctx):
    out = repair.assess(age=40, households=10, fund_balance=0, has_committee=False, elevator=False,
                        city="新北市", rules=ctx.repair_rules)
    assert out.level == "高" and out.gap > 0
    assert any("老宅延壽" in s for s in out.subsidies)


def test_recommend_respects_budget_and_commute(ctx):
    p = Profile(monthly_income=50000, work_district="中山區", max_commute=35)
    a = finance.assess(p, ctx.params)
    recs = listings.recommend(p, ctx, kind="rent", top=10, a=a)
    assert recs
    for c in recs:
        assert c.monthly_cost <= a.affordable_rent
        assert c.commute is None or c.commute <= 35
        assert not int(c.listing["rooftop_addition"]) or c.subsidy.status == eligibility.NO


def test_pathcard_builds(ctx):
    card = pathcard.build(Profile(), ctx)
    assert card["verdict"] in {"穩定租屋", "可評估購屋", "先租屋、存頭期款"}
    assert card["area"]


def test_llm_template_and_bedrock_path(ctx, monkeypatch):
    from navigator import llm
    card = pathcard.build(Profile(), ctx)
    facts = llm.facts_from_card(card, ctx.params)
    text, src = llm.Assistant().explain(facts)
    assert src == "範本" and "結論" in text and "—" not in text

    class Fake:
        def converse(self, **kw):
            assert kw["system"][0]["text"].startswith("你是銀行")
            return {"output": {"message": {"content": [{"text": "測試回覆"}]}}}
    monkeypatch.setenv("BEDROCK_MODEL_ID", "fake-model")
    a = llm.Assistant()
    a._client = Fake()
    assert a.explain(facts) == ("測試回覆", "bedrock")


def test_llm_parse_fallback(ctx):
    from navigator import llm
    out, src = llm.Assistant().parse_listing("中和區 套房 9坪 月租9,000", ctx.districts, listings.parse_listing_text)
    assert src == "規則解析" and out["rent"] == 9000


def test_game_rewards_prudence_not_borrowing(ctx):
    from navigator import game
    base = Profile(current_rent=15000, savings=150000)
    g = game.evaluate(base, ctx)
    assert 0 <= g.score <= 100 and g.title
    # 申請租補、存更多錢都會加分
    better = game.evaluate(Profile(current_rent=15000, savings=150000, claimed_rent_subsidy=True), ctx)
    assert better.score >= g.score
    # 租金超過安心線會扣分並出現任務
    worse = game.evaluate(Profile(current_rent=24000, savings=150000), ctx)
    assert worse.score < g.score and any("月租" in q["name"] for q in worse.quests)


def test_game_events(ctx):
    from navigator import game
    p = Profile(current_rent=15000, savings=400000)
    for ev in game.EVENTS:
        q, msg = game.apply_event(p, ev["key"], ctx)
        assert msg and isinstance(game.evaluate(q, ctx).score, int)
    q, _ = game.apply_event(p, "rent_up", ctx)
    assert q.current_rent == 16500
