"""安心養成：把「住得穩」變成看得見的進度。

設計原則：分數只獎勵穩健的居住財務行為（支出在安心線內、有緊急預備金、持續存錢、
用好補貼、頭期款有進度），借得越多不會加分。人生事件卡用來體驗「突發狀況撐不撐得住」。
"""
from __future__ import annotations

from dataclasses import dataclass, field, replace

from . import eligibility, finance
from .data import Context
from .models import Profile

LEVELS = [
    (0, 1, "新手租客", "先把每月居住支出控制在安心線內"),
    (40, 2, "穩定租客", "存滿6個月生活費的緊急預備金"),
    (60, 3, "儲蓄達人", "每月固定存下收入的兩成"),
    (75, 4, "安心生活家", "頭期款進度過半，開始用物件健檢看房"),
    (90, 5, "安心成家候選人", "在安心額度內評估購屋或長期租屋"),
]


@dataclass
class Part:
    key: str
    name: str
    points: float
    full: float
    note: str


@dataclass
class GameState:
    score: int
    level: int
    title: str
    next_goal: str
    next_level_at: int | None
    parts: list[Part] = field(default_factory=list)
    quests: list[dict] = field(default_factory=list)
    badges: list[dict] = field(default_factory=list)
    numbers: dict = field(default_factory=dict)


def _clip(x: float) -> float:
    return max(0.0, min(1.0, x))


def evaluate(p: Profile, ctx: Context) -> GameState:
    params = ctx.params
    a = finance.assess(p, params)
    income = max(1, a.income)
    rent = p.current_rent if p.current_rent is not None else a.affordable_rent
    rent_ratio = (rent + p.monthly_debt) / income
    saving = income - a.living_cost - p.monthly_debt - rent
    saving_rate = saving / income
    emergency_cover = p.savings / max(1, a.emergency_fund)

    city = ctx.city_of(p.work_district)
    sub = eligibility.rent_subsidy(p, ctx.rent_rules, city, rent=rent, legal_housing=True)
    sub_amount = sub.figures.get("amount_monthly", 0) if sub.status != eligibility.NO else 0

    # 頭期款進度：以通勤範圍內最便宜的25坪2房為目標
    targets = []
    for r in ctx.market.to_dict("records"):
        m = ctx.commute_minutes(r["district"], p.work_district)
        if m is not None and m <= p.max_commute:
            targets.append(r["price_per_ping_wan"] * 10000 * 25)
    target = min(targets) if targets else a.safe_price
    need = target * params["down_payment_ratio"] + a.emergency_fund
    dp_progress = p.savings / max(1, need)

    safe = params["safe_housing_cost_ratio"]
    parts = [
        Part("housing", "居住支出在安心線內", 30 * _clip((0.5 - rent_ratio) / (0.5 - safe)), 30,
             f"居住支出加既有貸款占收入{rent_ratio:.0%}（安心線{safe:.0%}）"),
        Part("emergency", "緊急預備金", 20 * _clip(emergency_cover), 20,
             f"存款可支應{p.savings / max(1, a.living_cost):.1f}個月生活費（目標{params['emergency_fund_months']}個月）"),
        Part("saving", "每月儲蓄", 20 * _clip(saving_rate / 0.2), 20, f"每月可存{saving:,.0f}元，儲蓄率{saving_rate:.0%}（目標20%）"),
        Part("downpay", "頭期款進度", 15 * _clip(dp_progress), 15, f"已存{p.savings / 1e4:,.0f}萬，目標{need / 1e4:,.0f}萬（{_clip(dp_progress):.0%}）"),
        Part("subsidy", "用好政策資源", 15 if (sub.status == eligibility.NO or p.claimed_rent_subsidy) else 0, 15,
             "已申請租金補貼" if p.claimed_rent_subsidy else ("目前不符合租補資格，這項直接給滿分" if sub.status == eligibility.NO
                                                    else f"可能符合租補，示意每月{sub_amount:,}元還沒申請")),
    ]
    score = int(round(sum(x.points for x in parts)))

    lv = LEVELS[0]
    nxt = None
    for i, row in enumerate(LEVELS):
        if score >= row[0]:
            lv = row
            nxt = LEVELS[i + 1][0] if i + 1 < len(LEVELS) else None

    quests = []
    if p.current_rent is not None and rent_ratio > safe:
        target_rent = int(income * safe - p.monthly_debt)
        quests.append({"name": f"找月租{target_rent:,}元以內的房子", "gain": round(30 - parts[0].points), "how": "到「物件推薦」看符合安心線的物件"})
    if sub.status != eligibility.NO and not p.claimed_rent_subsidy:
        quests.append({"name": "申請300億租金補貼", "gain": 15, "how": f"線上申請，示意每月可省{sub_amount:,}元"})
    if not p.auto_saving and saving > 0:
        quests.append({"name": "設定發薪日自動轉存", "gain": 0, "how": f"每月自動存{int(saving * 0.8):,}元，先存再花（徽章任務）"})
    if emergency_cover < 1:
        gap = a.emergency_fund - p.savings
        months = None if saving <= 0 else -(-gap // saving)
        quests.append({"name": "存滿緊急預備金", "gain": round(20 - parts[1].points),
                       "how": f"還差{gap:,.0f}元" + (f"，約{months}個月" if months else "")})
    if saving_rate < 0.2 and saving > 0:
        quests.append({"name": "儲蓄率拉到20%", "gain": round(20 - parts[2].points), "how": f"每月再多存{income * 0.2 - saving:,.0f}元"})

    badges = [
        {"name": "安心線守門員", "got": rent_ratio <= safe, "desc": "居住支出在收入30%以內"},
        {"name": "防震存款", "got": emergency_cover >= 1, "desc": f"存滿{params['emergency_fund_months']}個月生活費"},
        {"name": "先存再花", "got": p.auto_saving, "desc": "設定發薪日自動轉存"},
        {"name": "政策達人", "got": p.claimed_rent_subsidy, "desc": "申請租金補貼"},
        {"name": "頭期款半程", "got": dp_progress >= 0.5, "desc": "頭期款進度過半"},
        {"name": "不被最高額度誘惑", "got": False, "desc": "在安心煞車頁選擇建議額度"},
    ]
    return GameState(score=score, level=lv[1], title=lv[2], next_goal=lv[3], next_level_at=nxt,
                     parts=parts, quests=quests, badges=badges,
                     numbers={"rent": rent, "rent_ratio": rent_ratio, "saving": saving, "target": target, "need": need})


# ---------- 人生事件卡 ----------
EVENTS = [
    {"key": "rent_up", "name": "房東漲租10%", "icon": "🏠", "kind": "壞消息"},
    {"key": "raise", "name": "加薪5%", "icon": "💼", "kind": "好消息"},
    {"key": "emergency", "name": "機車壞了、看牙醫：意外支出5萬", "icon": "🧾", "kind": "壞消息"},
    {"key": "jobless", "name": "換工作空窗3個月", "icon": "⏸️", "kind": "壞消息"},
    {"key": "married", "name": "結婚了！家庭收入變兩份", "icon": "💍", "kind": "人生大事"},
    {"key": "baby", "name": "迎接新生兒", "icon": "👶", "kind": "人生大事"},
    {"key": "rate_up", "name": "央行升息，房貸利率+1個百分點", "icon": "📈", "kind": "壞消息"},
]


def apply_event(p: Profile, key: str, ctx: Context) -> tuple[Profile, str]:
    """回傳事件後的使用者狀態與一句說明。"""
    a = finance.assess(p, ctx.params)
    rent = p.current_rent if p.current_rent is not None else a.affordable_rent
    if key == "rent_up":
        return replace(p, current_rent=int(rent * 1.1)), f"月租從{rent:,}元變成{int(rent * 1.1):,}元。"
    if key == "raise":
        return replace(p, monthly_income=int(p.monthly_income * 1.05),
                       household_monthly_income=int(p.household_income * 1.05)), "收入增加5%，記得把多的部分先存起來。"
    if key == "emergency":
        return replace(p, savings=max(0, p.savings - 50000)), "存款少了5萬元。有緊急預備金的人，這張卡只是小擦傷。"
    if key == "jobless":
        cost = 3 * (a.living_cost + rent + p.monthly_debt)
        return replace(p, savings=max(0, p.savings - cost)), f"3個月沒有收入，動用存款{cost:,}元。"
    if key == "married":
        return replace(p, marital="newlywed", household_size=p.household_size + 1,
                       household_monthly_income=p.household_income + p.monthly_income,
                       living_cost=int(a.living_cost * 1.6)), "家庭收入變兩份、生活費也增加；租補有新婚加碼，青安額度上限提高到1,200萬。"
    if key == "baby":
        return replace(p, minor_children=p.minor_children + 1, household_size=p.household_size + 1,
                       living_cost=int(a.living_cost * 1.3)), "生活費增加；租補每多一胎加碼五成，青安額度上限提高到1,500萬。"
    if key == "rate_up":
        return p, "如果你是照「最高可借」買房，月付會明顯增加；照安心額度買的人，本來就算進這個情境了。"
    raise KeyError(key)
