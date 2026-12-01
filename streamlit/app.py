"""居住安心導航｜臺大×華南金融科技黑客松原型

執行：streamlit run app.py
"""
from __future__ import annotations

import pandas as pd
import streamlit as st

import random

from navigator import eligibility, finance, game, listings, llm, pathcard, repair
from navigator.data import Context
from navigator.models import Profile

st.set_page_config(page_title="居住安心導航", page_icon="🏠", layout="wide")

CSS = """
<style>
.block-container {padding-top: 1.6rem; max-width: 1200px;}
.hero {background: linear-gradient(135deg,#0f5c4d,#1f8a70); color:#fff; padding:18px 22px; border-radius:14px; margin-bottom:14px;}
.hero h2 {margin:0; font-size:1.5rem;}
.hero p {margin:4px 0 0; opacity:.9;}
.verdict {font-size:1.35rem; font-weight:700;}
.card {border:1px solid #e3e7e5; border-radius:12px; padding:14px 16px; margin-bottom:10px; background:#fff;}
.card h4 {margin:0 0 6px; font-size:1.02rem;}
.muted {color:#6b7a75; font-size:.86rem;}
.badge {display:inline-block; padding:2px 9px; border-radius:999px; font-size:.78rem; font-weight:600; margin-right:4px;}
.ok {background:#e3f5ec; color:#11704b;} .maybe {background:#fff4dc; color:#8a5a00;} .no {background:#fde7e7; color:#a12a2a;}
.demo {background:#eef1ff; color:#3b4bb3;}
.big {font-size:1.6rem; font-weight:700;}
.brake-left {border-left:5px solid #c9ced3;} .brake-right {border-left:5px solid #1f8a70;}
.score {font-size:3.2rem; font-weight:800; color:#0f5c4d; line-height:1;}
.lv {display:inline-block; background:#0f5c4d; color:#fff; border-radius:8px; padding:3px 10px; font-weight:700;}
.bar {height:12px; background:#e8eeec; border-radius:6px; overflow:hidden; margin:6px 0 2px;}
.bar > div {height:100%; background:linear-gradient(90deg,#1f8a70,#7bc9a6);}
.badge-grid {display:flex; flex-wrap:wrap; gap:10px;}
.bdg {width:150px; border-radius:12px; padding:10px; text-align:center; border:1px solid #e3e7e5;}
.bdg.on {background:#fff7e0; border-color:#f0c24b;} .bdg.off {opacity:.45; filter:grayscale(1);}
.bdg .ico {font-size:1.8rem;}
.event {border-radius:14px; padding:16px 18px; background:#fbfaf6; border:2px dashed #d9cfa8;}
.up {color:#11704b; font-weight:700;} .down {color:#a12a2a; font-weight:700;}
</style>
"""
st.markdown(CSS, unsafe_allow_html=True)


@st.cache_resource
def get_ctx() -> Context:
    return Context.load()


@st.cache_resource
def get_assistant() -> llm.Assistant:
    return llm.Assistant()


ctx = get_ctx()
assistant = get_assistant()

PERSONAS = {
    "小婷：單身上班族": dict(name="小婷", age=28, monthly_income=50000, household_monthly_income=50000, household_size=1,
                       marital="single", minor_children=0, savings=400000, monthly_debt=0, living_cost=18000,
                       work_district="中山區", max_commute=40, goal="undecided", current_rent=16000),
    "阿哲與小雯：新婚小家庭": dict(name="阿哲與小雯", age=31, monthly_income=55000, household_monthly_income=100000,
                         household_size=2, marital="newlywed", minor_children=0, savings=1500000, monthly_debt=5000,
                         living_cost=30000, work_district="板橋區", max_commute=35, goal="buy", current_rent=22000),
    "大明：想買但負擔偏重": dict(name="大明", age=35, monthly_income=70000, household_monthly_income=70000, household_size=1,
                        marital="single", minor_children=0, savings=2200000, monthly_debt=12000, living_cost=22000,
                        work_district="信義區", max_commute=30, goal="buy", current_rent=18000),
}

MARITAL = {"single": "單身或已婚超過2年", "newlywed": "新婚（結婚2年內）", "married": "已婚"}
GOALS = {"undecided": "還沒決定", "rent": "想長期租屋", "buy": "想買房"}


def badge(status: str) -> str:
    cls = {"符合": "ok", "可能符合": "maybe", "不符合": "no"}.get(status, "demo")
    return f'<span class="badge {cls}">{status}</span>'


def level_badge(level: str) -> str:
    cls = {"低": "ok", "中": "maybe", "高": "no"}[level]
    return f'<span class="badge {cls}">風險{level}</span>'


def wan(x: float) -> str:
    return f"{x / 1e4:,.0f}萬"


# ---------- 側欄：使用者自填 ----------
with st.sidebar:
    st.markdown("### 你的條件")
    persona = st.selectbox("Demo人物", list(PERSONAS), index=0)
    d = PERSONAS[persona]
    name = st.text_input("稱呼", d["name"], key=f"name_{persona}")
    age = st.number_input("年齡", 18, 70, d["age"], key=f"age_{persona}")
    income = st.number_input("本人月收入（元）", 0, 500000, d["monthly_income"], step=1000, key=f"inc_{persona}")
    hh_income = st.number_input("家庭月收入（元）", 0, 1000000, d["household_monthly_income"], step=1000, key=f"hh_{persona}")
    hh_size = st.number_input("家庭人數", 1, 10, d["household_size"], key=f"size_{persona}")
    marital = st.selectbox("婚姻狀況", list(MARITAL), format_func=MARITAL.get,
                           index=list(MARITAL).index(d["marital"]), key=f"mar_{persona}")
    kids = st.number_input("未成年子女數", 0, 6, d["minor_children"], key=f"kids_{persona}")
    savings = st.number_input("存款（元）", 0, 50000000, d["savings"], step=10000, key=f"sav_{persona}")
    debt = st.number_input("每月既有貸款或分期（元）", 0, 200000, d["monthly_debt"], step=1000, key=f"debt_{persona}")
    living = st.number_input("每月房租以外的生活費（元）", 0, 200000, d["living_cost"], step=1000, key=f"liv_{persona}")
    cur_rent = st.number_input("目前月租（元，未租屋填0）", 0, 200000, d["current_rent"], step=500, key=f"rent_{persona}")
    owns = st.checkbox("本人、配偶或未成年子女名下有房", False, key=f"own_{persona}")
    claimed = st.checkbox("已申請租金補貼", False, key=f"claim_{persona}")
    auto = st.checkbox("已設定發薪日自動轉存", False, key=f"auto_{persona}")
    st.markdown("### 工作與偏好")
    hubs = ctx.work_hubs
    work = st.selectbox("工作地點", hubs, index=hubs.index(d["work_district"]), key=f"work_{persona}")
    commute = st.slider("可接受單程通勤（分鐘）", 15, 60, d["max_commute"], step=5, key=f"com_{persona}")
    goal = st.radio("目前想法", list(GOALS), format_func=GOALS.get, index=list(GOALS).index(d["goal"]),
                    key=f"goal_{persona}", horizontal=True)
    st.caption("所有資料只在這次試算使用，不會儲存。")

profile = Profile(name=name, age=int(age), monthly_income=int(income), household_monthly_income=int(hh_income),
                  household_size=int(hh_size), marital=marital, minor_children=int(kids), savings=int(savings),
                  monthly_debt=int(debt), living_cost=int(living), owns_house=owns, work_district=work,
                  max_commute=int(commute), goal=goal, current_rent=int(cur_rent) or None,
                  claimed_rent_subsidy=claimed, auto_saving=auto)
card = pathcard.build(profile, ctx)
a = card["assessment"]
facts = llm.facts_from_card(card, ctx.params)

st.markdown(f"""<div class="hero"><h2>居住安心導航</h2>
<p>不是幫你借到最多的錢，而是幫你住得穩、住得起。　<span class="badge demo">原型：行情為示意、物件為模擬</span></p></div>""",
            unsafe_allow_html=True)

tab_card, tab_game, tab_brake, tab_recs, tab_check, tab_repair = st.tabs(
    ["居住路徑卡", "安心養成", "安心煞車對照", "物件推薦", "物件健檢", "社區修繕"])

# ---------- 1. 路徑卡 ----------
with tab_card:
    st.markdown(f'<div class="card"><div class="muted">{profile.name}的居住路徑</div>'
                f'<div class="verdict">建議：{card["verdict"]}</div></div>', unsafe_allow_html=True)
    c1, c2, c3, c4 = st.columns(4)
    c1.metric("每月居住支出安心上限", f"{a['affordable_rent']:,}元", help="收入的30%，可在 rules/params.json 調整")
    c2.metric("照這樣租屋每月可存", f"{a['monthly_saving_if_renting']:,}元")
    c3.metric("安心房貸額度", wan(a["safe_loan"]), help="以利率多1個百分點的壓力情境，月付不超過收入30%")
    years = card["plan"]["years"]
    c4.metric("存到頭期款", "已足夠" if years == 0 else ("無法估算" if years is None else f"約{years}年"),
              help=f"目標：通勤範圍內最便宜的25坪2房，行情約{wan(card['plan']['target_price'])}")

    key = repr(sorted(facts.items()))
    if st.session_state.get("explain_key") != key:
        st.session_state["explain"] = assistant.explain(facts)
        st.session_state["explain_key"] = key
    text, src = st.session_state["explain"]
    st.markdown(f'<div class="card"><h4>給你的說明　<span class="badge demo">{src}</span></h4>'
                + text.replace("\n", "<br>") + "</div>", unsafe_allow_html=True)

    left, right = st.columns(2)
    for col, res in ((left, card["rent_subsidy"]), (right, card["youth"])):
        with col:
            body = "".join(f"<li>{r}</li>" for r in res["reasons"])
            miss = "".join(f"<li>還需要確認：{m}</li>" for m in res["missing"])
            extra = ""
            if res["program"] == "300億租金補貼" and res["figures"].get("amount_monthly"):
                extra = f'<div>示意補貼：每月約 <b>{res["figures"]["amount_monthly"]:,}元</b></div>'
            if res["program"] == "青安3.0":
                f = res["figures"]
                extra = (f'<div>貸款額度上限 <b>{wan(f["loan_cap"])}</b>；'
                         + (f'{card["work_city"]}總價上限 <b>{wan(f["price_cap"])}</b>；' if "price_cap" in f else "")
                         + f'前{f["subsidy_years"]}年優惠利率{f["subsidized_rate"]:.3%}</div>')
                if card["youth_schedule"]:
                    ys = card["youth_schedule"]
                    extra += (f'<div class="muted">以安心額度試算：優惠期月付約{ys["during"]:,}元，'
                              f'期滿後回到市場利率約{ys["after"]:,}元</div>')
            demo = "".join(f'<div class="muted">※ {x}</div>' for x in res["demo_values"])
            st.markdown(f'<div class="card"><h4>{res["program"]}　{badge(res["status"])}</h4>{extra}'
                        f'<ul>{body}{miss}</ul>{demo}</div>', unsafe_allow_html=True)

    st.markdown("#### 通勤範圍內的行政區")
    if card["area"]:
        df = pd.DataFrame(card["area"])
        df["套房月租(10坪)"] = df["rent_suite"].map(lambda x: f"{x:,}")
        df["2房月租(25坪)"] = df["rent_2room"].map(lambda x: f"{x:,}")
        df["2房總價(25坪)"] = df["price_2room"].map(wan)
        df["套房在預算內"] = df["rent_ok"].map({True: "是", False: "否"})
        st.dataframe(df.rename(columns={"district": "行政區", "commute": f"到{work}(分鐘)"})[
            ["行政區", f"到{work}(分鐘)", "套房月租(10坪)", "2房月租(25坪)", "2房總價(25坪)", "套房在預算內"]],
            hide_index=True, use_container_width=True)
        st.caption("行情為示意值；接上實價登錄後由 scripts/build_lvr_medians.py 產生真實中位數。")
    else:
        st.info("通勤範圍內沒有行政區，試著放寬通勤時間。")

    st.markdown("#### 推薦物件")
    cols = st.columns(3)
    for col, c in zip(cols, card["rent_recs"]):
        L = c.listing
        with col:
            st.markdown(f'<div class="card"><h4>{L["title"]}</h4>'
                        f'<div class="big">{L["rent"]:,}元/月</div>'
                        f'<div class="muted">{L["ping"]}坪・屋齡{L["age"]}年・{"有" if L["elevator"] else "無"}電梯</div>'
                        f'<ul>{"".join(f"<li>{r}</li>" for r in c.reasons)}</ul></div>', unsafe_allow_html=True)
    if not card["rent_recs"]:
        st.info("目前沒有符合預算與通勤條件的模擬物件。")

    st.markdown("#### 下一步")
    n1, n2, n3 = st.columns(3)
    n1.link_button("申請300億租金補貼", "https://www.nlma.gov.tw/", use_container_width=True)
    n2.link_button("查詢社會住宅招租", "https://www.hurc.org.tw/", use_container_width=True)
    n3.button("開立頭期款目標帳戶（示意）", use_container_width=True, disabled=True)

    q = st.text_input("有問題想問？例如：如果我明年結婚，會差多少？")
    if q:
        ans, src = assistant.answer(q, facts)
        st.markdown(f'<div class="card"><span class="badge demo">{src}</span><br>{ans}</div>', unsafe_allow_html=True)

# ---------- 安心養成（遊戲化） ----------
BADGE_ICON = {"安心線守門員": "🛡️", "防震存款": "🧱", "先存再花": "🐷", "政策達人": "📜", "頭期款半程": "🔑", "不被最高額度誘惑": "🧘"}


def _set_flag(key: str) -> None:
    st.session_state[key] = True


with tab_game:
    g = game.evaluate(profile, ctx)
    for b in g.badges:
        if b["name"] == "不被最高額度誘惑":
            b["got"] = bool(st.session_state.get("chose_safe"))
    left, right = st.columns([1, 2])
    with left:
        to_next = "" if g.next_level_at is None else f"再{g.next_level_at - g.score}分升到下一級"
        st.markdown(f'<div class="card" style="text-align:center"><div class="muted">居住安心分數</div>'
                    f'<div class="score">{g.score}</div><div class="muted">滿分100</div><br>'
                    f'<span class="lv">Lv.{g.level}　{g.title}</span>'
                    f'<div class="bar"><div style="width:{g.score}%"></div></div>'
                    f'<div class="muted">{to_next}</div>'
                    f'<div style="margin-top:8px">下一個目標：{g.next_goal}</div></div>', unsafe_allow_html=True)
        st.caption("分數只獎勵穩健的居住財務行為；借得越多不會加分。")
    with right:
        st.markdown("#### 分數組成")
        for part in g.parts:
            pct = 0 if part.full == 0 else part.points / part.full
            st.markdown(f'<div><b>{part.name}</b>　{part.points:.0f}／{part.full:.0f}'
                        f'<div class="bar"><div style="width:{pct:.0%}"></div></div>'
                        f'<div class="muted">{part.note}</div></div>', unsafe_allow_html=True)

    st.markdown("#### 本週任務")
    if not g.quests:
        st.success("目前沒有待辦任務，維持下去就好。")
    qcols = st.columns(max(1, min(3, len(g.quests))))
    for i, q in enumerate(g.quests):
        with qcols[i % len(qcols)]:
            gain = f'<span class="badge ok">+{q["gain"]}分</span>' if q["gain"] else '<span class="badge maybe">徽章任務</span>'
            st.markdown(f'<div class="card"><h4>{q["name"]}　{gain}</h4><div class="muted">{q["how"]}</div></div>',
                        unsafe_allow_html=True)
            if q["name"].startswith("申請300億"):
                st.button("我申請了", key="q_claim", on_click=_set_flag, args=(f"claim_{persona}",))
            elif q["name"].startswith("設定發薪日"):
                st.button("我設定好了", key="q_auto", on_click=_set_flag, args=(f"auto_{persona}",))

    st.markdown("#### 徽章")
    st.markdown('<div class="badge-grid">' + "".join(
        f'<div class="bdg {"on" if b["got"] else "off"}"><div class="ico">{BADGE_ICON.get(b["name"], "⭐")}</div>'
        f'<b>{b["name"]}</b><div class="muted">{b["desc"]}</div></div>' for b in g.badges) + "</div>",
        unsafe_allow_html=True)

    st.markdown("#### 人生事件卡")
    st.markdown("抽一張卡，看看突發狀況發生時，你的居住安心分數撐不撐得住。")
    if st.button("抽一張人生事件卡", type="primary"):
        st.session_state["event"] = random.choice(game.EVENTS)["key"]
    ev_key = st.session_state.get("event")
    if ev_key:
        ev = next(e for e in game.EVENTS if e["key"] == ev_key)
        after_p, msg = game.apply_event(profile, ev_key, ctx)
        after = game.evaluate(after_p, ctx)
        diff = after.score - g.score
        cls = "up" if diff > 0 else "down" if diff < 0 else ""
        extra = ""
        if ev_key == "rate_up":
            pb = finance.monthly_payment(a["bank_max_loan"], a["market_rate"], a["loan_years"])
            pb2 = finance.monthly_payment(a["bank_max_loan"], a["stress_rate"], a["loan_years"])
            ps = finance.monthly_payment(a["safe_loan"], a["market_rate"], a["loan_years"])
            ps2 = finance.monthly_payment(a["safe_loan"], a["stress_rate"], a["loan_years"])
            extra = (f'<div>照最高可借：月付 {pb:,.0f} → <span class="down">{pb2:,.0f}元</span>（占收入{(pb2 + profile.monthly_debt) / a["income"]:.0%}）</div>'
                     f'<div>照安心額度：月付 {ps:,.0f} → <span class="up">{ps2:,.0f}元</span>（占收入{(ps2 + profile.monthly_debt) / a["income"]:.0%}）</div>')
        verdict = "撐住了" if after.score >= 60 or diff >= 0 else "有點吃緊，看看下方任務"
        st.markdown(f'<div class="event"><div style="font-size:2rem">{ev["icon"]}</div>'
                    f'<span class="badge demo">{ev["kind"]}</span><h4>{ev["name"]}</h4><div>{msg}</div>{extra}'
                    f'<div style="margin-top:8px">居住安心分數：{g.score} → <span class="{cls}">{after.score}</span>'
                    f'（{diff:+d}）　Lv.{after.level} {after.title}　<b>{verdict}</b></div></div>', unsafe_allow_html=True)

# ---------- 2. 安心煞車 ----------
with tab_brake:
    st.markdown("同一個人，兩種建議。一般試算告訴你**最多能借多少**，居住安心導航告訴你**借多少才住得穩**。")
    pay_bank = finance.monthly_payment(a["bank_max_loan"], a["market_rate"], a["loan_years"])
    pay_bank_stress = finance.monthly_payment(a["bank_max_loan"], a["stress_rate"], a["loan_years"])
    pay_safe = finance.monthly_payment(a["safe_loan"], a["market_rate"], a["loan_years"])
    pay_safe_stress = finance.monthly_payment(a["safe_loan"], a["stress_rate"], a["loan_years"])
    l, r = st.columns(2)
    with l:
        st.markdown(f"""<div class="card brake-left"><h4>一般房貸試算</h4>
        <div class="muted">最高可借</div><div class="big">{wan(a['bank_max_loan'])}</div>
        <div>可買房價約 {wan(a['bank_max_price'])}</div>
        <div>每月房貸 {pay_bank:,.0f}元（占收入{(pay_bank + profile.monthly_debt) / a['income']:.0%}）</div>
        <div>利率多1個百分點：{pay_bank_stress:,.0f}元（占收入{(pay_bank_stress + profile.monthly_debt) / a['income']:.0%}）</div>
        </div>""", unsafe_allow_html=True)
    with r:
        st.markdown(f"""<div class="card brake-right"><h4>居住安心導航</h4>
        <div class="muted">建議額度</div><div class="big">{wan(a['safe_loan'])}</div>
        <div>房貸撐得起的房價約 {wan(a['safe_price'])}；以目前存款，現在買得起約 {wan(a['buy_now_price'])}</div>
        <div>每月房貸 {pay_safe:,.0f}元（占收入{(pay_safe + profile.monthly_debt) / a['income']:.0%}）</div>
        <div>利率多1個百分點：{pay_safe_stress:,.0f}元（占收入{(pay_safe_stress + profile.monthly_debt) / a['income']:.0%}）</div>
        </div>""", unsafe_allow_html=True)
    st.markdown(f"最高可借比安心額度多出 **{card['gap_ratio']:.0%}**。差額不是「多借的機會」，而是升息時的風險。"
                f"安心額度另外保留了 **{a['emergency_fund']:,}元**（{ctx.params['emergency_fund_months']}個月生活費）緊急預備金。")
    chart = pd.DataFrame({
        "方案": ["一般試算", "一般試算", "居住安心導航", "居住安心導航"],
        "情境": ["現行利率", "利率+1%", "現行利率", "利率+1%"],
        "占收入比例": [(pay_bank + profile.monthly_debt) / a["income"], (pay_bank_stress + profile.monthly_debt) / a["income"],
                  (pay_safe + profile.monthly_debt) / a["income"], (pay_safe_stress + profile.monthly_debt) / a["income"]],
    })
    st.bar_chart(chart, x="情境", y="占收入比例", color="方案", stack=False, height=260)
    if st.button("我選擇建議額度", type="primary"):
        st.session_state["chose_safe"] = True
        st.toast("解鎖徽章：不被最高額度誘惑")
    if st.session_state.get("chose_safe"):
        st.success("已解鎖徽章「不被最高額度誘惑」，到「安心養成」看看。")

# ---------- 3. 物件推薦 ----------
with tab_recs:
    kind = st.radio("物件類型", ["rent", "sale"], format_func={"rent": "租屋", "sale": "購屋"}.get, horizontal=True)
    recs = listings.recommend(profile, ctx, kind=kind, top=8)
    st.caption("先篩掉超過安心上限與通勤上限的物件，再依補貼後實付、價格合理度、通勤時間排序。物件皆為模擬資料。")
    if not recs:
        st.warning("沒有符合條件的物件。購屋物件常因月付超過安心線被篩掉，這正是煞車機制在作用。")
    for c in recs:
        L = c.listing
        price = f"{L['rent']:,}元/月" if kind == "rent" else f"總價{wan(L['price'])}，壓力情境月付{c.monthly_cost:,}元"
        flags = "".join(f'<li style="color:#a12a2a">{f}</li>' for f in c.flags)
        st.markdown(f'<div class="card"><h4>{L["title"]}　<span class="badge demo">分數 {c.score}</span></h4>'
                    f'<div>{price}</div><div class="muted">{L["district"]}・{L["ping"]}坪・屋齡{L["age"]}年</div>'
                    f'<ul>{"".join(f"<li>{r}</li>" for r in c.reasons)}{flags}</ul></div>', unsafe_allow_html=True)

# ---------- 4. 物件健檢 ----------
SAMPLES = {
    "租屋：板橋2房": "【出租】板橋區 近府中捷運站 2房1廳 22.5坪 屋齡28年 有電梯 月租 19,500元 管理費另計",
    "租屋：頂加套房": "中山區 頂樓加蓋套房 9坪 屋齡42年 月租 9,000元 可短租",
    "購屋：新店老公寓": "新店區 4樓公寓 3房2廳 32坪 屋齡38年 無電梯 共10戶 總價 1,580萬",
}
with tab_check:
    st.markdown("貼上你在房仲或租屋網站看到的物件文字，幫你看**價格合不合理、負不負擔得起、能不能用政策、社區修繕風險**。")
    pick = st.selectbox("或選一個範例", ["自己貼上"] + list(SAMPLES), index=1)
    raw = st.text_area("物件文字", SAMPLES.get(pick, ""), height=90)
    if raw.strip():
        parsed, how = assistant.parse_listing(raw, ctx.districts, listings.parse_listing_text)
        st.caption(f"解析方式：{how}。抓錯或沒抓到的欄位可以直接修改。")
        with st.form("fix"):
            f1, f2, f3, f4 = st.columns(4)
            kind = f1.selectbox("類型", ["rent", "sale"], index=0 if parsed.get("kind", "rent") == "rent" else 1,
                                format_func={"rent": "租屋", "sale": "購屋"}.get)
            dist_list = ctx.districts
            district = f2.selectbox("行政區", dist_list, index=dist_list.index(parsed["district"]) if parsed.get("district") in dist_list else 0)
            ping = f3.number_input("坪數", 1.0, 200.0, float(parsed.get("ping") or 20.0))
            age_b = f4.number_input("屋齡", 0, 80, int(parsed.get("age") or 20))
            g1, g2, g3, g4 = st.columns(4)
            amount = g1.number_input("月租（元）" if kind == "rent" else "總價（萬元）", 0,
                                     10_000_000, int(parsed.get("rent") or 15000) if kind == "rent" else int((parsed.get("price") or 15_000_000) / 1e4))
            households = g2.number_input("社區戶數", 1, 1000, int(parsed.get("households") or 20))
            fund = g3.number_input("公共基金餘額（萬元）", 0, 100000, 0)
            g4.write("")
            rooftop = g4.checkbox("頂樓加蓋", bool(parsed.get("rooftop_addition")))
            h1, h2, _ = st.columns([1, 1, 2])
            elevator = h1.checkbox("有電梯", bool(parsed.get("elevator")))
            committee = h2.checkbox("有管委會", bool(parsed.get("has_committee")))
            st.form_submit_button("開始健檢", type="primary")
        L = {"kind": kind, "district": district, "city": ctx.city_of(district), "ping": ping, "age": age_b,
             "rent": amount if kind == "rent" else 0, "price": amount * 10000 if kind == "sale" else 0,
             "households": households, "community_fund": fund * 10000, "rooftop_addition": int(rooftop),
             "elevator": int(elevator), "has_committee": int(committee), "title": "你貼上的物件"}
        c = listings.check(L, profile, ctx)
        k1, k2, k3, k4 = st.columns(4)
        k1.metric("價格", c.fairness)
        if c.fairness_ratio is not None:
            k1.caption(f"開價是{district}行情中位數的{c.fairness_ratio:.0%}（行情為示意值，未依屋齡、樓層調整）")
        k2.metric("占收入", f"{c.cost_ratio:.0%}", "在安心線內" if c.affordable else "超過安心線",
                  delta_color="normal" if c.affordable else "inverse")
        if kind == "rent":
            k3.metric("租金補貼", c.subsidy.status)
            k4.metric("補貼後每月實付", f"{c.after_subsidy:,}元")
        else:
            k3.metric("青安3.0", c.youth.status)
            k4.metric("社區修繕風險", c.repair.level)
        if c.flags:
            st.markdown('<div class="card"><h4>要注意</h4><ul>' + "".join(f"<li>{x}</li>" for x in c.flags) + "</ul></div>",
                        unsafe_allow_html=True)
        else:
            st.success("沒有發現明顯問題。簽約前仍建議實地看屋、確認權狀與租約內容。")
        res = c.subsidy if kind == "rent" else c.youth
        st.markdown(f'<div class="card"><h4>{res.program}　{badge(res.status)}</h4><ul>'
                    + "".join(f"<li>{x}</li>" for x in res.reasons + [f"還需要確認：{m}" for m in res.missing])
                    + "</ul>" + "".join(f'<div class="muted">※ {x}</div>' for x in res.demo_values)
                    + "</div>", unsafe_allow_html=True)
        if c.repair:
            ro = c.repair
            st.markdown(f'<div class="card"><h4>社區修繕（未來10年）　{level_badge(ro.level)}</h4>'
                        f'<div>估計修繕費 {wan(ro.total_cost)}，可能補助 {wan(ro.subsidy_est)}，扣掉公共基金後缺口 {wan(ro.gap)}'
                        f'（每戶每月約多提撥 {ro.monthly_per_household:,}元）</div>'
                        f'<ul>{"".join(f"<li>{i["name"]}：{wan(i["cost"])}（{i["due"]}）</li>" for i in ro.items)}</ul>'
                        f'{"".join(f"<div class=muted>※ {n}</div>" for n in ro.notes)}</div>', unsafe_allow_html=True)
        st.caption("物件健檢是銀行的中立評估，不向任何一方收取物件廣告費；帶看、議價與簽約請洽持照的房仲或租賃住宅服務業者。")

# ---------- 5. 社區修繕 ----------
with tab_repair:
    st.markdown("給已入住的屋主與管委會：估算未來10年的修繕費、可申請的補助，以及公共基金的缺口。")
    r1, r2, r3 = st.columns(3)
    b_age = r1.number_input("屋齡（年）", 0, 80, 35)
    b_house = r2.number_input("戶數", 1, 1000, 24)
    b_fund = r3.number_input("公共基金餘額（萬元）", 0, 100000, 80)
    r4, r5, r6 = st.columns(3)
    b_city = r4.selectbox("縣市", ["臺北市", "新北市"])
    b_elev = r5.checkbox("有電梯", False)
    b_comm = r6.checkbox("有管委會", True)
    ro = repair.assess(b_age, b_house, b_fund * 10000, b_comm, b_elev, b_city, ctx.repair_rules)
    m1, m2, m3, m4 = st.columns(4)
    m1.metric("10年修繕費（估）", wan(ro.total_cost))
    m2.metric("可能補助（估）", wan(ro.subsidy_est))
    m3.metric("公共基金缺口", wan(ro.gap))
    m4.metric("每戶每月多提撥", f"{ro.monthly_per_household:,}元")
    if ro.items:
        st.dataframe(pd.DataFrame([{"項目": i["name"], "估計費用": wan(i["cost"]), "時間": i["due"]} for i in ro.items]),
                     hide_index=True, use_container_width=True)
    if ro.subsidies:
        st.markdown("**可以研究的補助**\n" + "\n".join(f"- {s}" for s in ro.subsidies))
    for n in ro.notes:
        st.caption(n)
    st.info("華南可以提供的服務（示意）：公共基金專戶、社區修繕專案貸款、補助申請文件清單。公共基金能否交付信託，需依法務部函釋與相關規定再確認。")

st.divider()
st.caption("資料說明：政策規則依主管機關公告與報導整理，標示「示意」的金額與行情尚待更新；物件皆為模擬資料。"
           "本服務提供的是建議，不是核貸承諾，實際資格與金額以主管機關及銀行審核為準。"
           + ("" if assistant.online else "　｜　目前為離線模式（未設定 BEDROCK_MODEL_ID），說明文字由範本產生。"))
