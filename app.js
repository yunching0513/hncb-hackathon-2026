import * as E from "./engine.js";
import { DATA } from "./data.js";
import { GEO } from "./geo.js";
import { welcome, panel, scene, setCompanion, toggleMotion, watchMotion } from "./companions.js";

const { fmt, wan, pct } = E;
const $ = (s) => document.querySelector(s);

const PERSONAS = [
  { id: "ting", label: "小婷", sub: "單身上班族・中山區", p: { name: "小婷", age: 28, monthlyIncome: 50000, householdIncome: 50000, householdSize: 1, marital: "single", savings: 400000, monthlyDebt: 0, livingCost: 18000, workDistrict: "中山區", maxCommute: 40, goal: "undecided", currentRent: 16000 } },
  { id: "couple", label: "阿哲與小雯", sub: "新婚小家庭・板橋區", p: { name: "阿哲與小雯", age: 31, monthlyIncome: 55000, householdIncome: 100000, householdSize: 2, marital: "newlywed", savings: 1500000, monthlyDebt: 5000, livingCost: 30000, workDistrict: "板橋區", maxCommute: 35, goal: "buy", currentRent: 22000 } },
  { id: "ming", label: "大明", sub: "想買房但負擔偏重・信義區", p: { name: "大明", age: 35, monthlyIncome: 70000, householdIncome: 70000, householdSize: 1, marital: "single", savings: 2200000, monthlyDebt: 12000, livingCost: 22000, workDistrict: "信義區", maxCommute: 30, goal: "buy", currentRent: 18000 } },
];

const SAMPLES = {
  "租屋：板橋2房": "【出租】板橋區 近府中捷運站 2房1廳 22.5坪 屋齡28年 有電梯 月租 19,500元 管理費另計",
  "租屋：頂加套房": "中山區 頂樓加蓋套房 9坪 屋齡42年 月租 9,000元 可短租",
  "購屋：新店老公寓": "新店區 4樓公寓 3房2廳 32坪 屋齡38年 無電梯 共10戶 總價 1,580萬",
};

const state = {
  persona: "ting", profile: E.defaultProfile(PERSONAS[0].p), choseSafe: false, event: null,
  kind: "rent", mapKind: "rent", sel: null, sample: "購屋：新店老公寓", checkText: SAMPLES["購屋：新店老公寓"], fund: 0,
  repair: { age: 35, households: 24, fund: 80, city: "臺北市", elevator: false, committee: true },
  screen: "start", q: 0, linked: false, linkPhase: "ask", ans: {}, tool: "check", fromResult: false,
  companionRewardUntil: 0, companionAffordable: null, companionRepairHigh: false, companionNoListings: false,
};

const statusTag = (s) => `<span class="status ${s === E.OK ? "s-ok" : s === E.MAYBE ? "s-maybe" : "s-no"}">${s}</span>`;
const ic = (id) => `<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const CAT = { id: "識別", move: "交通・通勤", event: "警示・事件", info: "資訊" };
const head = (zh, icon, cats = []) => `<div class="sec-head">${ic(icon)}<h2>${zh}</h2><div>${cats.map((c) => `<span class="cat c-${c}">${CAT[c]}</span>`).join(" ")}</div></div>`;
const note = (t) => `<div class="note">${ic("info")}<span>${t}</span></div>`;
const flag = (t) => `<div class="flag">${ic("alert")}<span>${t}</span></div>`;

// ---------- 人物票卡與表單 ----------
function renderTickets() {
  $("#tickets").innerHTML = PERSONAS.map((x) =>
    `<button class="ticket" data-persona="${x.id}" aria-pressed="${state.persona === x.id}"><span><b>${x.label}</b><span>${x.sub}</span></span><span class="go">看結果${ic("next")}</span></button>`).join("");
}

const FIELDS = [
  ["age", "年齡", "number"], ["monthlyIncome", "本人月收入（元）", "number"], ["householdIncome", "家庭月收入（元）", "number"],
  ["householdSize", "家庭人數", "number"], ["savings", "存款（元）", "number"], ["monthlyDebt", "每月既有貸款（元）", "number"],
  ["livingCost", "房租以外生活費（元）", "number"], ["currentRent", "目前月租（元）", "number"], ["minorChildren", "未成年子女", "number"],
  ["maxCommute", "可接受通勤（分鐘）", "number"],
];
function renderForm() {
  const p = state.profile;
  $("#form").innerHTML = FIELDS.map(([k, l]) => `<label>${l}<input type="number" min="0" step="any" data-k="${k}" value="${p[k] ?? ""}"></label>`).join("")
    + `<label>婚姻狀況<select data-k="marital">${[["single", "單身或已婚超過2年"], ["newlywed", "新婚（2年內）"], ["married", "已婚"]].map(([v, t]) => `<option value="${v}" ${p.marital === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>`
    + `<label>工作地點<select data-k="workDistrict">${E.ctx.hubs.map((h) => `<option ${p.workDistrict === h ? "selected" : ""}>${h}</option>`).join("")}</select></label>`
    + `<label class="chk"><input type="checkbox" data-k="claimedSubsidy" ${p.claimedSubsidy ? "checked" : ""}>已申請租金補貼</label>`
    + `<label class="chk"><input type="checkbox" data-k="autoSaving" ${p.autoSaving ? "checked" : ""}>已設定自動轉存</label>`;
}


// ---------- 開始流程：授權帶入（模擬）與一題一頁 ----------
const MOCK_ACCOUNT = { monthlyIncome: 52000, savings: 430000, monthlyDebt: 0 }; // 模擬帳戶資料，不連任何真實帳戶
const opt = (label, apply, sub = "") => ({ label, apply, sub });
const QUESTIONS = [
  { key: "age", icon: "cal", title: "你幾歲？", why: "青年安心成家貸款看年齡，也影響貸款年限。", options: [
    opt("20–24歲", (p) => (p.age = 22)), opt("25–29歲", (p) => (p.age = 27)), opt("30–34歲", (p) => (p.age = 32)),
    opt("35–39歲", (p) => (p.age = 37)), opt("40–44歲", (p) => (p.age = 42)), opt("45–49歲", (p) => (p.age = 47)), opt("50歲以上", (p) => (p.age = 52))] },
  { key: "household", icon: "people", title: "你跟誰住？", why: "租金補貼對新婚、有小孩的家庭有加碼。", options: [
    opt("自己一個人", (p) => Object.assign(p, { marital: "single", householdSize: 1, minorChildren: 0 })),
    opt("跟伴侶（已婚或同居）", (p) => Object.assign(p, { marital: "married", householdSize: 2, minorChildren: 0 })),
    opt("新婚2年內", (p) => Object.assign(p, { marital: "newlywed", householdSize: 2, minorChildren: 0 }), "補貼加碼"),
    opt("有小孩", null, "選了再問幾個")],
    follow: { when: 3, title: "幾個未滿18歲的孩子？", options: [1, 2, 3].map((n) => opt(n === 3 ? "3個以上" : `${n}個`, (p) => Object.assign(p, { marital: "married", minorChildren: n, householdSize: 2 + n }))) } },
  { key: "income", icon: "coin", linked: true, title: (p) => (p.householdSize > 1 ? "全家每月收入大約多少？" : "你每月收入大約多少？"), why: "選區間就好，用來算安心租金上限（收入的30%）。", options:
    [[28000, "3萬以下"], [35000, "3–4萬"], [45000, "4–5萬"], [55000, "5–6萬"], [70000, "6–8萬"], [90000, "8–10萬"], [125000, "10–15萬"], [170000, "15萬以上"]]
      .map(([v, l]) => opt(l, (p) => { p.householdIncome = v; p.monthlyIncome = p.householdSize > 1 ? Math.round(v * 0.55) : v; })) },
  { key: "savings", icon: "stack", linked: true, title: "現在存款大約多少？", why: "決定頭期款要存幾年、緊急預備金夠不夠。", options:
    [[50000, "10萬以下"], [200000, "10–30萬"], [450000, "30–60萬"], [800000, "60–100萬"], [1500000, "100–200萬"], [3000000, "200–400萬"], [5000000, "400萬以上"]].map(([v, l]) => opt(l, (p) => (p.savings = v))) },
  { key: "debt", icon: "doc", linked: true, title: "每月有在還的貸款嗎？", why: "車貸、學貸、信貸都算，會先扣掉再算房貸。", options:
    [[0, "沒有"], [3000, "5千以下"], [8000, "5千–1萬"], [15000, "1–2萬"], [25000, "2萬以上"]].map(([v, l]) => opt(l, (p) => (p.monthlyDebt = v))) },
  { key: "work", icon: "train", title: "你在哪一區上班？", why: "點地圖或下面的按鈕。原型先支援5個就業中心。", work: true },
  { key: "housing", icon: "home", title: "你現在住哪裡？", why: "看你現在的居住支出有沒有超過安心線。", options: [
    opt("租屋", null, "選了再問租金"), opt("住家裡", (p) => Object.assign(p, { currentRent: 0, ownsHouse: false })), opt("已經有房子", (p) => Object.assign(p, { currentRent: 0, ownsHouse: true }))],
    follow: { when: 0, title: "每月房租大約多少？", options: [[9000, "1萬以下"], [12500, "1–1.5萬"], [17500, "1.5–2萬"], [22500, "2–2.5萬"], [28000, "2.5萬以上"]].map(([v, l]) => opt(l, (p) => Object.assign(p, { currentRent: v, ownsHouse: false }))) } },
  { key: "goal", icon: "key", title: "接下來你比較想？", why: "決定路線的終點站。", options: [
    opt("先租得穩", (p) => (p.goal = "rent")), opt("存錢買房", (p) => (p.goal = "buy")), opt("還不確定", (p) => (p.goal = "undecided"))] },
];
const COMMUTE = [20, 30, 40, 60];
const activeQs = () => QUESTIONS.filter((q) => !(state.linked && q.linked));

function renderLink() {
  const box = $("#scrLink");
  if (state.linkPhase === "loading") {
    box.innerHTML = `<div class="flow"><div class="loading"><span></span><span></span><span></span></div><h2>正在讀取帳戶資料</h2><p class="muted">模擬：近6個月薪轉、存款餘額、每月貸款</p></div>`;
    return;
  }
  if (state.linkPhase === "done") {
    box.innerHTML = `<div class="flow">
      <div class="flow-top"><button class="iconbtn" data-act="linkBack" aria-label="上一步">${ic("back")}</button><span class="muted">已帶入</span></div>
      <h2 class="q">這些對嗎？</h2>
      <div class="linked">
        <div><span class="gi">${ic("coin")}</span><div><div class="muted">近6個月平均薪轉</div><b>${fmt(MOCK_ACCOUNT.monthlyIncome)}元／月</b></div></div>
        <div><span class="gi">${ic("stack")}</span><div><div class="muted">存款餘額</div><b>${wan(MOCK_ACCOUNT.savings)}</b></div></div>
        <div><span class="gi">${ic("doc")}</span><div><div class="muted">每月貸款</div><b>${MOCK_ACCOUNT.monthlyDebt ? fmt(MOCK_ACCOUNT.monthlyDebt) + "元" : "沒有"}</b></div></div>
      </div>
      <button class="btn big" data-act="linkOk">對，繼續${ic("next")}</button>
      <button class="btn ghost wide" data-act="linkNo">不對，我自己選</button>
      ${note("原型示範：帶入的是模擬資料，不會連到任何真實帳戶。")}</div>`;
    return;
  }
  box.innerHTML = `<div class="flow">
    <div class="flow-top"><button class="iconbtn" data-go="start" aria-label="回開始頁">${ic("back")}</button></div>
    <span class="gi big">${ic("key")}</span>
    <h2 class="q">要不要直接帶入你的帳戶資料？</h2>
    <p class="why">少答3題，只要確認就好。</p>
    <div class="consent">
      <div><b>會帶入</b><ul><li>近6個月平均薪轉收入</li><li>存款餘額</li><li>每月貸款金額</li></ul></div>
      <div><b>不會帶入</b><ul><li>交易明細</li><li>其他銀行的帳戶</li></ul></div>
    </div>
    <button class="btn big" data-act="link">授權帶入${ic("next")}</button>
    <button class="btn ghost wide" data-act="nolink">我自己選</button>
    ${note("原型示範：授權流程與帳戶資料都是模擬的。")}</div>`;
}

function workMap(p) {
  // 雙北行政區，5個就業中心可點
  const hubs = new Set(E.ctx.hubs), D = GEO.districts.filter((d) => hubs.has(d.name));
  const xs = D.map((d) => d.cx), ys = D.map((d) => d.cy), pad = 60;
  const vx = Math.min(...xs) - pad, vy = Math.min(...ys) - pad, vw = Math.max(...xs) - vx + pad, vh = Math.max(...ys) - vy + pad;
  let svg = `<svg class="workmap" viewBox="${vx} ${vy} ${vw} ${vh}" role="group" aria-label="點選上班的行政區" font-family="Inter, Noto Sans TC, sans-serif">`;
  for (const d of GEO.districts) {
    const hub = hubs.has(d.name), on = p.workDistrict === d.name && state.ans.work != null;
    svg += hub ? `<path class="wd hub${on ? " on" : ""}" d="${d.d}" data-work="${d.name}" tabindex="-1"><title>${d.name}</title></path>` : `<path class="wd" d="${d.d}"/>`;
  }
  for (const d of GEO.districts.filter((x) => hubs.has(x.name))) svg += `<text x="${d.cx}" y="${d.cy + 8}" text-anchor="middle" font-size="26" font-weight="700" fill="#24323f" paint-order="stroke" stroke="#fff" stroke-width="5" pointer-events="none">${d.name.replace("區", "")}</text>`;
  return svg + "</svg>";
}

function renderAsk() {
  const qs = activeQs(), i = Math.min(state.q, qs.length - 1), q = qs[i], p = state.profile, a = state.ans[q.key];
  const title = typeof q.title === "function" ? q.title(p) : q.title;
  const prog = `<div class="prog" aria-label="第${i + 1}題，共${qs.length}題">${qs.map((_, k) => `<span class="${k < i ? "done" : k === i ? "now" : ""}"></span>`).join("")}</div>`;
  let body = "";
  if (q.work) {
    body = `${workMap(p)}<div class="chips cols3">${E.ctx.hubs.map((h) => `<button class="chip" data-work="${h}" aria-pressed="${p.workDistrict === h && a != null}">${h}</button>`).join("")}</div>`;
    if (a != null) body += `<h3 class="follow">通勤最多可以接受多久？</h3><div class="chips cols4">${COMMUTE.map((m) => `<button class="chip" data-commute="${m}" aria-pressed="${state.ans.commute === m}">${m}分鐘</button>`).join("")}</div>`;
  } else {
    body = `<div class="chips">${q.options.map((o, k) => `<button class="chip" data-ans="${k}" aria-pressed="${a === k}"><span>${o.label}</span>${o.sub ? `<small>${o.sub}</small>` : ""}</button>`).join("")}</div>`;
    if (q.follow && a === q.follow.when) body += `<h3 class="follow">${q.follow.title}</h3><div class="chips cols3">${q.follow.options.map((o, k) => `<button class="chip" data-fans="${k}" aria-pressed="${state.ans[q.key + "F"] === k}">${o.label}</button>`).join("")}</div>`;
  }
  $("#scrAsk").innerHTML = `<div class="flow">
    <div class="flow-top"><button class="iconbtn" data-act="qBack" aria-label="上一題">${ic("back")}</button>${prog}<span class="muted">${i + 1}／${qs.length}</span></div>
    <span class="gi big">${ic(q.icon)}</span>
    <h2 class="q">${title}</h2><p class="why">${q.why}</p>
    ${body}
    <button class="skip" data-act="qSkip">跳過，先用常見的值</button></div>`;
}

function nextQ() {
  const qs = activeQs();
  if (state.fromResult || state.q >= qs.length - 1) { state.fromResult = false; state.persona = null; go("route"); return; }
  go("ask", state.q + 1);
}

// ---------- 1. 居住路線圖 ----------
function routeSVG(p, g, card) {
  const done = [
    g.rr <= DATA.params.safe_housing_cost_ratio,
    p.claimedSubsidy || card.rent.status === E.NO,
    g.cover >= 1,
    p.autoSaving,
    g.dp >= 0.5,
    g.dp >= 1 && card.a.safePrice >= card.plan.targetPrice,
  ];
  const names = ["租得穩", "補貼到手", "防震存款", "先存再花", "頭期款半程", p.goal === "rent" ? "長期安居" : "安心成家"];
  const subs = ["居住支出≤收入30%", "租補申請或不需要", "存滿6個月生活費", "發薪日自動轉存", "頭期款進度50%", "在安心額度內成家"];
  const cur = done.findIndex((d) => !d);
  const W = 1000, y = 64, xs = names.map((_, i) => 70 + i * (W - 140) / (names.length - 1));
  const lastDone = cur === -1 ? names.length - 1 : Math.max(0, cur);
  let s = `<svg viewBox="0 0 ${W} 180" role="img" aria-label="居住路線圖：目前在第${cur === -1 ? names.length : cur + 1}站" font-family="Inter, Noto Sans TC, sans-serif">`;
  s += `<line x1="${xs[0]}" y1="${y}" x2="${xs.at(-1)}" y2="${y}" stroke="#d5dbe0" stroke-width="10"/>`;
  s += `<line x1="${xs[0]}" y1="${y}" x2="${xs[lastDone]}" y2="${y}" stroke="#5fb4e5" stroke-width="10"/>`;
  names.forEach((n, i) => {
    const x = xs[i], here = i === cur, ok = done[i], r = here ? 15 : 11;
    const fill = here ? "#24323f" : ok ? "#5fb4e5" : "#ffffff";
    s += `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" fill="${fill}" stroke="#24323f" stroke-width="3"/>`;
    s += `<text x="${x}" y="${y - 26}" fill="#55606b" font-size="13" font-weight="500" text-anchor="middle">${String(i + 1).padStart(2, "0")}</text>`;
    s += `<text x="${x}" y="${y + 42}" fill="#24323f" font-size="18" font-weight="700" text-anchor="middle">${n}</text>`;
    s += `<text x="${x}" y="${y + 64}" fill="#55606b" font-size="13" text-anchor="middle">${ok ? "已完成" : subs[i]}</text>`;
    if (here) s += `<rect x="${x - 46}" y="${y + 76}" width="92" height="26" fill="#24323f"/><text x="${x}" y="${y + 94}" fill="#ffffff" font-size="14" font-weight="700" text-anchor="middle">你在這裡</text>`;
  });
  s += "</svg>";
  const list = `<ol class="route-v">${names.map((n, i) => `<li class="${done[i] ? "ok" : ""} ${i === cur ? "here" : ""}"><span class="sq"></span><div><b>${String(i + 1).padStart(2, "0")}　${n}</b>${i === cur ? `<span class="here-tag">你在這裡</span>` : ""}<div class="muted">${done[i] ? "已完成" : subs[i]}</div></div></li>`).join("")}</ol>`;
  return s + list;
}

function renderRoute(p, card, g) {
  const a = card.a, years = card.plan.years;
  const lines = E.explain(card);
  const explain = `<p class="conclusion">${lines[0]}</p><ul>${lines.slice(1).map((t) => `<li>${t}</li>`).join("")}</ul>`;
  const program = (res, extra) => `<div class="card pol"><h3>${res.program}${statusTag(res.status)}</h3>${extra}
    <details class="why-d"><summary>看判斷依據</summary><ul>${res.reasons.map((r) => `<li>${r}</li>`).join("")}${res.missing.map((m) => `<li>還需要確認：${m}</li>`).join("")}</ul>
    ${res.demo.map(note).join("")}</details></div>`;
  const f = card.youth.figures;
  const youthExtra = `<div>貸款上限 <b>${wan(f.loanCap)}</b>${f.priceCap ? `；${card.city}總價上限 <b>${wan(f.priceCap)}</b>` : ""}；前${f.years}年優惠利率${(f.rate * 100).toFixed(3)}%</div>`
    + (card.ys ? `<div class="muted">以安心額度試算：優惠期月付約${fmt(card.ys.during)}元，期滿後約${fmt(card.ys.after)}元</div>` : "");
  const rentExtra = card.rent.figures.amount ? `<div>示意補貼：每月約 <b>${fmt(card.rent.figures.amount)}元</b></div>` : "";
  const inc = a.income, debt = p.monthlyDebt || 0;
  const parts = [["居住", a.affordableRent, "#5fb4e5", "home"], ["生活", a.livingCost, "#d5dbe0", "stack"], ["貸款", debt, "#f39200", "doc"], ["可存", Math.max(0, a.monthlySaving), "#24323f", "key"]].filter((x) => x[1] > 0);
  const tot = parts.reduce((t, x) => t + x[1], 0) || 1;
  const over = p.currentRent && p.currentRent > a.affordableRent;
  const split = `<div class="split"><div class="split-k">每月${fmt(inc)}元，建議這樣分</div>
      <div class="split-bar">${parts.map(([k, v, c]) => `<span style="width:${(v / tot) * 100}%;background:${c}" title="${k}${fmt(v)}元"></span>`).join("")}</div>
      <div class="split-legend">${parts.map(([k, v, c, i]) => `<div><i style="background:${c}"></i><span>${k}</span><b>${fmt(v)}元</b></div>`).join("")}</div>
      ${over ? flag(`你現在月租${fmt(p.currentRent)}元，比安心上限多${fmt(p.currentRent - a.affordableRent)}元。`) : ""}</div>`;
  $("#route").innerHTML = `${head("你的居住路線", "route", ["id"])}
    <div class="muted">${p.name}的建議</div><div class="verdict">${card.verdict}</div>
    ${split}
    <div class="route">${routeSVG(p, g, card)}</div>
    <div class="metrics">
      <div class="metric id"><div class="k">居住支出安心上限</div><div class="v">${fmt(a.affordableRent)}元</div></div>
      <div class="metric"><div class="k">照這樣租屋每月可存</div><div class="v">${fmt(a.monthlySaving)}元</div></div>
      <div class="metric"><div class="k">安心房貸額度</div><div class="v">${wan(a.safeLoan)}</div></div>
      <div class="metric"><div class="k">存到頭期款</div><div class="v">${years === 0 ? "已足夠" : years === null ? "無法估算" : `約${years}年`}</div></div>
    </div>
    <h3 class="sub">可以申請的政策</h3>
    <div class="grid2">${program(card.rent, rentExtra)}${program(card.youth, youthExtra)}</div>
    <details class="more"><summary>${ic("info")}給你的完整說明</summary>${explain}${note("部分金額為示意值；說明文字由規則引擎產生，正式版由Amazon Bedrock改寫成白話。")}</details>
    <details class="more"><summary>${ic("train")}通勤${p.maxCommute}分鐘內各區行情</summary>
    <div class="scroll"><table><thead><tr><th>行政區</th><th class="n">到${p.workDistrict}</th><th class="n">套房月租（10坪）</th><th class="n">2房月租（25坪）</th><th class="n">2房總價（25坪）</th><th>套房在預算內</th></tr></thead>
    <tbody>${card.area.map((r) => `<tr><td>${r.district}</td><td class="n">${r.commute}分鐘</td><td class="n">${fmt(r.rentSuite)}元</td><td class="n">${fmt(r.rent2)}元</td><td class="n">${wan(r.price2)}</td><td>${r.rentOk ? `<span class="status s-ok" style="margin:0">是</span>` : "否"}</td></tr>`).join("")}</tbody></table></div>
    ${note("行情為示意值；接上實價登錄後換成真實中位數。")}</details>`;
}

// ---------- 2. 安心煞車 ----------
function renderBrake(p, card) {
  const a = card.a, inc = a.income, d = p.monthlyDebt;
  const pb = E.monthlyPayment(a.bankMaxLoan, a.rate, a.loanYears), pb2 = E.monthlyPayment(a.bankMaxLoan, a.stress, a.loanYears);
  const ps = E.monthlyPayment(a.safeLoan, a.rate, a.loanYears), ps2 = E.monthlyPayment(a.safeLoan, a.stress, a.loanYears);
  const rows = [["一般試算・現行利率", (pb + d) / inc, false], ["一般試算・利率+1%", (pb2 + d) / inc, false], ["安心導航・現行利率", (ps + d) / inc, true], ["安心導航・利率+1%", (ps2 + d) / inc, true]];
  const max = 0.7, safe = DATA.params.safe_housing_cost_ratio;
  $("#brake").innerHTML = `${head("安心煞車", "brake", ["event"])}
    <p class="lede" style="font-size:18px">同一個人，兩種建議。一般試算告訴你最多能借多少，我們告訴你借多少才住得穩。</p>
    <div class="grid2" style="margin-top:24px">
      <div class="card"><div class="muted">一般房貸試算・最高可借</div><div class="price">${wan(a.bankMaxLoan)}</div>
        <div>可買房價約 ${wan(a.bankMaxPrice)}</div><div>月付 ${fmt(pb)}元，占收入${pct((pb + d) / inc)}</div></div>
      <div class="card solid"><div class="muted" style="color:var(--deep)">居住安心導航・建議額度</div><div class="price">${wan(a.safeLoan)}</div>
        <div>房貸撐得起的房價約 ${wan(a.safePrice)}；以目前存款，現在買得起約 ${wan(a.buyNowPrice)}</div>
        <div>月付 ${fmt(ps)}元，占收入${pct((ps + d) / inc)}</div></div>
    </div>
    <h3 style="margin-top:32px">房貸月付占收入比例</h3>
    <div class="bars">${rows.map(([who, r, isSafe]) => `<div class="barrow ${isSafe ? "safe" : r > safe ? "over" : ""}"><div>${who}</div>
      <div class="track"><div class="fill" style="width:${Math.min(100, r / max * 100)}%"></div>${who.startsWith("一般試算・現") ? `<div class="safemark" style="left:${safe / max * 100}%"><span>安心線30%</span></div>` : `<div class="safemark" style="left:${safe / max * 100}%"></div>`}</div>
      <div class="pct">${pct(r)}</div></div>`).join("")}</div>
    <p>最高可借比安心額度多出 <b>${pct(card.gap)}</b>。差額不是「多借的機會」，而是升息時的風險。安心額度另外保留了 <b>${fmt(a.emergencyFund)}元</b> 緊急預備金。</p>
    <button class="btn" data-act="safe" ${state.choseSafe ? "disabled" : ""}>${state.choseSafe ? "已選擇建議額度" : "我選擇建議額度"}</button>`;
}

// ---------- 3. 安心養成 ----------
const BADGE_ICON = { "安心線守門員": "home", "防震存款": "shield", "先存再花": "stack", "政策達人": "doc", "頭期款半程": "key", "不被最高額度誘惑": "brake" };

function renderGame(p, g) {
  g.badges.find((b) => b.name === "不被最高額度誘惑").got = state.choseSafe;
  let event = "";
  if (state.event) {
    const ev = E.EVENTS.find((e) => e.key === state.event);
    const [q, msg] = E.applyEvent(p, state.event), after = E.game(q), diff = after.score - g.score;
    event = `<div class="event fade ${ev.kind === "逆風" ? "" : "good"}"><span class="cat ${ev.kind === "逆風" ? "c-event" : "c-move"}">${ev.kind}</span><h3 style="margin-top:8px">${ic("ticket")} ${ev.name}</h3><p>${msg}</p>
      <div class="delta">${g.score} → ${after.score}（${diff >= 0 ? "+" : ""}${diff}分）</div>
      <div>Lv.${after.level} ${after.title}　<b>${after.score >= 60 || diff >= 0 ? "撐住了" : "有點吃緊，看看上方任務"}</b></div></div>`;
  }
  $("#game").innerHTML = `${head("安心養成", "score", ["id", "event"])}
    <div class="grid2">
      <div class="scorebox"><div class="score">${g.score}</div><div><div class="muted">居住安心分數（滿分100）</div>
        <div class="verdict" style="font-size:24px">Lv.${g.level} ${g.title}</div>
        <div class="meter">${Array.from({ length: 20 }, (_, i) => `<i class="${i < Math.round(g.score / 5) ? "on" : ""}"></i>`).join("")}</div>
        <div class="muted">${g.next === null ? "已到最高等級" : `再${g.next - g.score}分升級`}・下一個目標：${g.goal}</div></div>
        <div style="grid-column:1/-1">${note("分數只獎勵穩健的居住財務行為，借得越多不會加分。")}</div></div>
      <div class="card">${g.parts.map((x) => `<div style="margin-bottom:10px"><b>${x.name}</b>　${Math.round(x.pts)}／${x.full}
        <div class="bar"><i style="width:${x.pts / x.full * 100}%"></i></div><div class="muted">${x.note}</div></div>`).join("")}</div>
    </div>
    <div class="rule">本週任務</div>
    <div class="grid3">${g.quests.map((q) => `<div class="card"><h3>${q.name}</h3><div class="muted">${q.how}</div>
      <div style="margin-top:10px">${q.gain ? `<span class="status s-ok">+${q.gain}分</span>` : `<span class="status s-maybe">徽章任務</span>`}
      ${q.id === "claim" ? `<button class="btn ghost" data-act="claim" style="margin-left:8px;padding:4px 12px">我申請了</button>` : ""}
      ${q.id === "auto" ? `<button class="btn ghost" data-act="auto" style="margin-left:8px;padding:4px 12px">我設定好了</button>` : ""}</div></div>`).join("") || `<p>目前沒有待辦任務，維持下去就好。</p>`}</div>
    <div class="rule">徽章</div>
    <div class="badges">${g.badges.map((b) => `<div class="badge ${b.got ? "on" : ""}">${ic(BADGE_ICON[b.name])}<b>${b.name}</b><div>${b.desc}</div></div>`).join("")}</div>
    <div class="rule">${ic("ticket")}人生事件卡 <span class="cat c-event">警示・事件</span></div>
    <p>抽一張卡，看看突發狀況發生時，你的分數撐不撐得住。</p>
    <button class="btn" data-act="draw">抽一張人生事件卡</button>${event}`;
}

// ---------- 4. 物件推薦 ----------
function listingCard(c, kind, i) {
  const L = c.listing;
  return `<div class="card"><div class="card-top"><span class="rank">${i + 1}</span><span class="muted">${L.district}・${L.ping}坪・屋齡${L.age}年・${+L.elevator ? "有" : "無"}電梯</span></div><h3>${L.title}</h3>
    <div class="price">${kind === "rent" ? `${fmt(L.rent)}元/月` : `總價${wan(L.price)}`}</div>
    <ul>${c.reasons.map((r) => `<li>${r}</li>`).join("")}</ul>${c.flags.map(flag).join("")}
    <div class="muted" style="margin-top:6px">配對分數 ${c.score.toFixed(1)}／100</div></div>`;
}
function renderListings(p, a) {
  const recs = E.recommend(p, state.kind, 6, a);
  $("#listings").innerHTML = `${head("物件推薦", "building", ["move"])}
    <div class="seg"><button data-kind="rent" aria-pressed="${state.kind === "rent"}">租屋</button><button data-kind="sale" aria-pressed="${state.kind === "sale"}">購屋</button></div>
    ${note("先篩掉超過安心線與通勤上限的物件，再依補貼後實付、價格合理度、通勤時間排序。物件皆為模擬資料。")}<div style="height:16px"></div>
    ${recs.length ? `<div class="grid3">${recs.map((c, i) => listingCard(c, state.kind, i)).join("")}</div>`
      : `<div class="card" style="text-align:center">沒有符合條件的${state.kind === "sale" ? "購屋" : "租屋"}物件。購屋物件常因壓力情境月付超過安心線被篩掉，這正是煞車在作用。</div>`}`;
}


// ---------- 物件地圖 ----------
// 底圖：內政部國土測繪中心通用版電子地圖（WMTS）。圖磚載不到時（例如在不允許外部圖片的環境）退回自繪SVG地圖。
const TILE_URL = "https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/{z}/{y}/{x}";
const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
const toLL = ([x, y]) => { const [x0, y0, x1, y1] = GEO.bbox; return [y1 - (y / GEO.H) * (y1 - y0), x0 + (x / GEO.W) * (x1 - x0)]; };
const ringsLL = (d) => d.split("Z").filter(Boolean).map((r) => r.slice(1).split("L").map((pt) => toLL(pt.split(" ").map(Number))));
let tileState = window.L ? "pending" : "fail", LM = null, LG = null, fitKey = "", placePins = () => {};

function mapFallback() {
  if (tileState === "fail") return;
  tileState = "fail";
  if (LM) { LM.remove(); LM = null; }
  const y = window.scrollY; render(); window.scrollTo(0, y);
}

function leafletMap(p, kind, recs, rank, all, near) {
  const box = $("#mapCanvas");
  if (!LM) {
    box.innerHTML = ""; box.classList.add("leaf");
    LM = L.map(box, { zoomSnap: 0.5, scrollWheelZoom: false, dragging: !L.Browser.mobile, minZoom: 10, maxZoom: 18 });
    LM.attributionControl.setPrefix(false);
    L.control.scale({ imperial: false, position: "bottomleft" }).addTo(LM);
    const tiles = L.tileLayer(TILE_URL, {
      maxZoom: 18,
      attribution: '底圖：<a href="https://maps.nlsc.gov.tw/" target="_blank" rel="noopener">內政部國土測繪中心</a>｜行政區界：內政部（taiwan-atlas，MIT）',
    }).addTo(LM);
    let errs = 0;
    tiles.on("tileload", () => { tileState = "ok"; });
    tiles.on("tileerror", () => { if (tileState !== "ok" && ++errs >= 3) mapFallback(); });
    setTimeout(() => { if (tileState === "pending") mapFallback(); }, 8000);
    LG = { dist: L.layerGroup().addTo(LM), pins: L.layerGroup().addTo(LM) };
    LM.on("zoomend", () => placePins());
  }
  LG.dist.clearLayers(); LG.pins.clearLayers();
  for (const D of GEO.districts.filter((x) => x.used)) {
    const w = D.name === p.workDistrict, n = near(D.name);
    L.polygon(ringsLL(D.d), {
      interactive: false, color: w ? "#24323f" : n ? "#2f7d2b" : "#55606b", weight: w ? 2.5 : 1.2, dashArray: n || w ? null : "4 4",
      fillColor: "#4cb648", fillOpacity: w ? 0.38 : n ? 0.12 : 0,
    }).addTo(LG.dist);
    if (w) L.marker(toLL([D.cx, D.cy]), { interactive: false, keyboard: false, icon: L.divIcon({ className: "lf-work", html: `<span>工作地・${D.name}</span>`, iconSize: null }) }).addTo(LG.dist);
  }
  for (const Lx of all) if (!rank[Lx.id]) L.marker(toLL(GEO.pos[Lx.id]), { keyboard: false, title: `${Lx.title}：不符合安心線或通勤條件`, icon: L.divIcon({ className: "lf-miss", iconSize: [12, 12] }) }).addTo(LG.pins);
  placePins = () => {
    LG.pins.eachLayer((m) => m.options.rec && LG.pins.removeLayer(m));
    // 在目前縮放層級的螢幕座標中把推薦標記互相推開，再拉細線指回原位
    const P = recs.map((c) => ({ c, o: LM.latLngToLayerPoint(toLL(GEO.pos[c.listing.id])) }));
    P.forEach((q) => (q.p = q.o.clone()));
    for (let it = 0; it < 40; it++) for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const A = P[i].p, B = P[j].p; let dx = B.x - A.x, dy = B.y - A.y; const d = Math.hypot(dx, dy) || 0.01;
      if (d < 32) { const m = (32 - d) / 2; dx /= d; dy /= d; A.x -= dx * m; A.y -= dy * m; B.x += dx * m; B.y += dy * m; }
    }
    for (const { c, o, p: q } of P) {
      const id = c.listing.id, on = id === state.sel, s = on ? 34 : 26, at = LM.layerPointToLatLng(q);
      if (o.distanceTo(q) > 6) L.polyline([LM.layerPointToLatLng(o), at], { rec: true, interactive: false, color: "#24323f", weight: 1.5 }).addTo(LG.pins);
      L.marker(at, {
        rec: true, title: `第${rank[id]}名：${c.listing.title}`, alt: `第${rank[id]}名`, zIndexOffset: on ? 1000 : 100 - rank[id],
        icon: L.divIcon({ className: `lf-pin${on ? " on" : ""}`, html: `<span>${rank[id]}</span>`, iconSize: [s, s] }),
      }).on("click", () => selectPin(id)).addTo(LG.pins);
    }
  };
  const key = kind + "|" + p.workDistrict + "|" + recs.map((c) => c.listing.id).join(",");
  if (key !== fitKey) {
    fitKey = key;
    const pts = (recs.length ? recs.map((c) => c.listing) : all).map((Lx) => toLL(GEO.pos[Lx.id]));
    const work = GEO.districts.find((D) => D.name === p.workDistrict); if (work) pts.push(toLL([work.cx, work.cy]));
    LM.fitBounds(pts, { padding: [36, 36], maxZoom: 14, animate: false });
  }
  placePins();
  setTimeout(() => LM && LM.invalidateSize(), 0);
}

function svgMap(p, kind, recs, rank, all, near) {
  // 依推薦物件與工作地自動縮放視窗，維持原圖長寬比
  const work = GEO.districts.find((D) => D.name === p.workDistrict);
  const pts = (recs.length ? recs.map((c) => c.listing) : all).map((L) => GEO.pos[L.id]).concat(work ? [[work.cx, work.cy]] : []);
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const ratio = GEO.W / GEO.H, pad = 90;
  let vx = Math.min(...xs) - pad, vy = Math.min(...ys) - pad, vw = Math.max(...xs) - vx + pad, vh = Math.max(...ys) - vy + pad;
  if (!pts.length) { vx = 0; vy = 0; vw = GEO.W; vh = GEO.H; }
  vw = Math.max(vw, 460); vh = Math.max(vh, 460 / ratio);
  if (vw / vh > ratio) { const nh = vw / ratio; vy -= (nh - vh) / 2; vh = nh; } else { const nw = vh * ratio; vx -= (nw - vw) / 2; vw = nw; }
  if (vw > GEO.W) { vx = 0; vy = 0; vw = GEO.W; vh = GEO.H; }
  vx = Math.max(0, Math.min(vx, GEO.W - vw)); vy = Math.max(0, Math.min(vy, GEO.H - vh));
  const k = vw / GEO.W * 1.35; // 縮放後字級與標記等比放大
  // 推薦標記互相推開，避免重疊
  const P = Object.fromEntries(recs.map((c) => [c.listing.id, [...GEO.pos[c.listing.id]]]));
  const ids = Object.keys(P), gap = 34 * k;
  for (let it = 0; it < 40; it++) for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const A = P[ids[i]], B = P[ids[j]]; let dx = B[0] - A[0], dy = B[1] - A[1]; const d = Math.hypot(dx, dy) || 0.01;
    if (d < gap) { const m = (gap - d) / 2; dx /= d; dy /= d; A[0] -= dx * m; A[1] -= dy * m; B[0] += dx * m; B[1] += dy * m; }
  }
  let svg = `<svg viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" role="img" aria-label="雙北物件地圖：${recs.length}筆推薦物件" font-family="Inter, Noto Sans TC, sans-serif">`;
  for (const D of GEO.districts) {
    const cls = D.name === p.workDistrict ? "work" : D.used && near(D.name) ? "near" : D.used ? "data" : "";
    svg += `<path class="dist ${cls}" d="${D.d}" vector-effect="non-scaling-stroke"><title>${D.county}${D.name}</title></path>`;
  }
  for (const D of GEO.districts.filter((x) => x.used)) {
    const w = D.name === p.workDistrict;
    svg += `<text x="${D.cx}" y="${D.cy}" text-anchor="middle" font-size="${(w ? 22 : 16) * k}" font-weight="${w ? 700 : 500}" fill="#24323f" paint-order="stroke" stroke="${w ? "#4cb648" : "#ffffff"}" stroke-width="${4 * k}">${D.name.replace("區", "")}</text>`;
  }
  for (const L of all) if (!rank[L.id]) { const [x, y] = GEO.pos[L.id], h = 5 * k; svg += `<rect x="${x - h}" y="${y - h}" width="${2 * h}" height="${2 * h}" fill="#ffffff" stroke="#55606b" stroke-width="${2 * k}"><title>${esc(L.title)}：不符合安心線或通勤條件</title></rect>`; }
  for (const c of [...recs].reverse()) {
    const L = c.listing, [ox, oy] = GEO.pos[L.id], [x, y] = P[L.id], on = L.id === state.sel, r = (on ? 17 : 13) * k;
    const lead = Math.hypot(x - ox, y - oy) > 6 * k ? `<path d="M${ox} ${oy}L${x} ${y}" stroke="#24323f" stroke-width="${1.5 * k}"/><rect x="${ox - 2 * k}" y="${oy - 2 * k}" width="${4 * k}" height="${4 * k}" fill="#24323f"/>` : "";
    svg += `<g class="pin" data-pin="${L.id}" tabindex="0" role="button" aria-label="第${rank[L.id]}名：${esc(L.title)}">${lead}
      <rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" fill="${on ? "#5fb4e5" : "#24323f"}" stroke="#24323f" stroke-width="${3 * k}"/>
      <text x="${x}" y="${y + r * 0.38}" text-anchor="middle" font-size="${r * 1.1}" font-weight="700" fill="${on ? "#24323f" : "#ffffff"}">${rank[L.id]}</text></g>`;
  }
  // 比例尺與指北
  const km = vw * GEO.kmPerUnit > 18 ? 5 : 2, bar = km / GEO.kmPerUnit, bx = vx + 20 * k, by = vy + vh - 18 * k, fs = 15 * k;
  svg += `<rect x="${bx - 10 * k}" y="${by - 26 * k}" width="${bar + 20 * k}" height="${40 * k}" fill="#ffffff" stroke="#24323f" stroke-width="${1.5 * k}"/><rect x="${bx}" y="${by}" width="${bar}" height="${7 * k}" fill="#24323f"/><rect x="${bx + bar / 2}" y="${by}" width="${bar / 2}" height="${7 * k}" fill="#ffffff" stroke="#24323f" stroke-width="${2 * k}"/>
    <text x="${bx}" y="${by - 7 * k}" font-size="${fs}" fill="#24323f">0</text><text x="${bx + bar}" y="${by - 7 * k}" font-size="${fs}" text-anchor="end" fill="#24323f">${km}公里</text>
    <g transform="translate(${vx + vw - 34 * k} ${vy + 22 * k}) scale(${k})"><path d="M0 40V0M-12 12L0 0l12 12" stroke="#24323f" stroke-width="3" fill="none" stroke-linecap="square"/><text x="0" y="64" text-anchor="middle" font-size="18" font-weight="700" fill="#24323f">N</text></g></svg>`;
  return svg;
}

function renderMap(p, a) {
  const kind = state.mapKind;
  const recs = E.recommend(p, kind, 10, a);
  state.companionNoListings = recs.length === 0;
  const rank = Object.fromEntries(recs.map((c, i) => [c.listing.id, i + 1]));
  if (!recs.some((c) => c.listing.id === state.sel)) state.sel = recs[0]?.listing.id ?? null;
  const all = DATA.listings.filter((Lx) => Lx.kind === kind);
  const near = (d) => { const m = E.ctx.commute(d, p.workDistrict); return m !== null && m <= p.maxCommute; };
  const live = tileState !== "fail";
  if (!$("#mapCanvas")) {
    $("#map").innerHTML = `${head("物件地圖", "map", ["move", "id"])}
      <p class="lede" style="font-size:18px" id="mapLede"></p><div id="mapSeg"></div>
      <div class="mapwrap"><div class="mapfig" id="mapCanvas"></div><div id="mapPanel"></div></div><div id="mapNote"></div>`;
  }
  $("#mapLede").textContent = `通勤${p.maxCommute}分鐘內、付得起的${kind === "rent" ? "租屋" : "購屋"}物件。點方塊看推薦理由。`;
  $("#mapSeg").innerHTML = `<div class="seg" style="margin-top:16px"><button data-mapkind="rent" aria-pressed="${kind === "rent"}">租屋</button><button data-mapkind="sale" aria-pressed="${kind === "sale"}">購屋</button></div>`;
  if (live) leafletMap(p, kind, recs, rank, all, near);
  else { $("#mapCanvas").classList.remove("leaf"); $("#mapCanvas").innerHTML = svgMap(p, kind, recs, rank, all, near); }
  const sel = recs.find((c) => c.listing.id === state.sel);
  const detail = sel ? `<div class="card" style="margin:0 0 16px"><div class="card-top"><span class="rank">${rank[sel.listing.id]}</span><span class="muted">${sel.listing.district}・${sel.listing.ping}坪・屋齡${sel.listing.age}年</span></div>
      <h3>${sel.listing.title}</h3><div class="price">${kind === "rent" ? `${fmt(sel.listing.rent)}元/月` : `總價${wan(sel.listing.price)}`}</div>
      <ul>${sel.reasons.map((r) => `<li>${r}</li>`).join("")}</ul>${sel.flags.map(flag).join("")}
      <button class="btn ghost" data-act="tocheck" data-id="${sel.listing.id}" style="margin-top:10px">用物件健檢看詳細</button></div>` : "";
  $("#mapPanel").innerHTML = `${detail}<div class="legend">
        <span><i style="background:${live ? "rgba(76,182,72,.45)" : "var(--green)"}"></i>工作地點：${p.workDistrict}</span>
        <span><i style="background:${live ? "rgba(76,182,72,.15)" : "#e3f3e2"}"></i>通勤${p.maxCommute}分鐘內</span>
        <span><i style="background:var(--deep)"></i>推薦物件（數字＝名次）</span>
        <span><i style="background:#fff;border-color:var(--muted);width:12px;height:12px"></i>超過安心線或通勤上限</span></div>
      ${recs.length ? `<ol class="reclist">${recs.map((c, i) => `<li><button data-sel="${c.listing.id}" aria-pressed="${c.listing.id === state.sel}"><span class="rank">${i + 1}</span><span>${c.listing.title.replace("【模擬】", "")}<br><span class="muted">${c.listing.district}・${c.commute ?? "-"}分鐘</span></span><span class="p">${kind === "rent" ? `${fmt(c.listing.rent)}元` : wan(c.listing.price)}</span></button></li>`).join("")}</ol>`
        : `<div class="card">沒有符合條件的${kind === "sale" ? "購屋" : "租屋"}物件。購屋物件常因壓力情境月付超過安心線被篩掉，這正是煞車在作用。</div>`}`;
  $("#mapNote").innerHTML = note(`物件皆為模擬資料，地圖上的位置是行政區內的示意位置，不是實際地址。${live ? "底圖：內政部國土測繪中心臺灣通用電子地圖。" : ""}行政區界：內政部（taiwan-atlas，MIT授權）。`);
}

// ---------- 5. 物件健檢 ----------
function renderCheck(p, a) {
  const parsed = E.parseListing(state.checkText);
  const L = { kind: parsed.kind || "rent", district: parsed.district || "中山區", ping: parsed.ping || 20, age: parsed.age ?? 20, rent: parsed.rent || 0, price: parsed.price || 0,
    households: parsed.households || 20, community_fund: state.fund * 10000, rooftop_addition: parsed.rooftop_addition, elevator: parsed.elevator, has_committee: parsed.has_committee };
  L.city = E.ctx.cityOf(L.district);
  const c = E.checkListing(L, p, a), res = L.kind === "rent" ? c.subsidy : c.youth;
  state.companionAffordable = c.affordable;
  const got = [["類型", L.kind === "rent" ? "租屋" : "購屋"], ["行政區", parsed.district || "未抓到（預設中山區）"], ["坪數", parsed.ping ? `${parsed.ping}坪` : "未抓到"],
    ["屋齡", parsed.age !== undefined ? `${parsed.age}年` : "未抓到"], [L.kind === "rent" ? "月租" : "總價", L.kind === "rent" ? `${fmt(L.rent)}元` : wan(L.price)],
    ["頂樓加蓋", L.rooftop_addition ? "是" : "否"], ["電梯", L.elevator ? "有" : "無"]];
  let rep = "";
  if (c.repair) {
    const r = c.repair;
    rep = `<div class="card"><h3>社區修繕（未來10年）<span class="status ${r.level === "高" ? "r-high" : r.level === "中" ? "r-mid" : "r-low"}">風險${r.level}</span></h3>
      <div>估計修繕費 ${wan(r.total)}，可能補助 ${wan(r.subsidy)}，扣掉公共基金後缺口 ${wan(r.gap)}（每戶每月約多提撥${fmt(r.monthly)}元）</div>
      <ul>${r.items.map((i) => `<li>${i.name}：${wan(i.cost)}（${i.due}）</li>`).join("")}</ul>${r.notes.map(note).join("")}</div>`;
  }
  $("#check").innerHTML = `${head("物件健檢", "check", ["info", "event"])}
    <p class="lede" style="font-size:18px">貼上你在房仲或租屋網站看到的物件文字，幫你看價格合不合理、負不負擔得起、能不能用政策、社區修繕風險。</p>
    <div class="seg" style="margin-top:18px">${Object.keys(SAMPLES).map((k) => `<button data-sample="${k}" aria-pressed="${state.sample === k}">${k}</button>`).join("")}</div>
    <textarea id="checkText" aria-label="物件文字">${state.checkText}</textarea>
    <p class="muted">${got.map(([k, v]) => `${k}：${v}`).join("　")}</p>
    <div class="metrics">
      <div class="metric"><div class="k">價格</div><div class="v">${c.fairness}</div><div class="k">${c.ratio ? `行情的${pct(c.ratio)}` : ""}</div></div>
      <div class="metric ${c.affordable ? "" : "warn"}"><div class="k">占收入</div><div class="v">${pct(c.costRatio)}</div><div class="k">${c.affordable ? "在安心線內" : "超過安心線"}</div></div>
      <div class="metric"><div class="k">${res.program}</div><div class="v">${res.status}</div></div>
      <div class="metric ${L.kind === "sale" && c.repair.level === "高" ? "warn" : ""}"><div class="k">${L.kind === "rent" ? "補貼後每月實付" : "社區修繕風險"}</div><div class="v">${L.kind === "rent" ? `${fmt(c.afterSubsidy)}元` : c.repair.level}</div></div>
    </div>
    ${c.flags.length ? `<div class="card"><h3>要注意</h3>${c.flags.map(flag).join("")}</div>` : `<div class="card">沒有發現明顯問題。簽約前仍建議實地看屋、確認權狀與租約。</div>`}
    <div class="grid2" style="margin-top:18px"><div class="card"><h3>${res.program}${statusTag(res.status)}</h3><ul>${res.reasons.map((r) => `<li>${r}</li>`).join("")}${res.missing.map((m) => `<li>還需要確認：${m}</li>`).join("")}</ul>${res.demo.map(note).join("")}</div>${rep || `<div class="card"><h3>行情比較</h3><p>${c.ratio ? `開價是${L.district}行情中位數的${pct(c.ratio)}。` : "無法比較。"}</p>${note("行情為示意值，未依屋齡、樓層調整。")}</div>`}</div>
    <p class="muted" style="margin-top:16px">物件健檢是銀行的中立評估，不向任何一方收取物件廣告費；帶看、議價與簽約請洽持照的房仲或租賃住宅服務業者。</p>`;
}

// ---------- 6. 社區修繕 ----------
function renderRepair() {
  const s = state.repair, r = E.repair(s.age, s.households, s.fund * 10000, s.committee, s.elevator, s.city);
  state.companionRepairHigh = r.level === "高";
  $("#repair").innerHTML = `${head("社區修繕", "repair", ["info"])}
    <p class="lede" style="font-size:18px">給已入住的屋主與管委會：估算未來10年的修繕費、可研究的補助，以及公共基金缺口。</p>
    <form class="form" id="repairForm" onsubmit="return false" style="margin:18px 0 0">
      <label>屋齡（年）<input type="number" data-r="age" value="${s.age}"></label>
      <label>戶數<input type="number" data-r="households" value="${s.households}"></label>
      <label>公共基金（萬元）<input type="number" data-r="fund" value="${s.fund}"></label>
      <label>縣市<select data-r="city">${["臺北市", "新北市"].map((c) => `<option ${s.city === c ? "selected" : ""}>${c}</option>`).join("")}</select></label>
      <label class="chk"><input type="checkbox" data-r="elevator" ${s.elevator ? "checked" : ""}>有電梯</label>
      <label class="chk"><input type="checkbox" data-r="committee" ${s.committee ? "checked" : ""}>有管委會</label>
    </form>
    <div class="metrics">
      <div class="metric"><div class="k">10年修繕費（估）</div><div class="v">${wan(r.total)}</div></div>
      <div class="metric"><div class="k">可能補助（估）</div><div class="v">${wan(r.subsidy)}</div></div>
      <div class="metric"><div class="k">公共基金缺口</div><div class="v">${wan(r.gap)}</div></div>
      <div class="metric"><div class="k">每戶每月多提撥</div><div class="v">${fmt(r.monthly)}元</div></div>
    </div>
    <div class="grid2"><div class="card"><h3>修繕項目</h3><ul>${r.items.map((i) => `<li>${i.name}：${wan(i.cost)}（${i.due}）</li>`).join("") || "<li>10年內沒有主要修繕項目</li>"}</ul></div>
    <div class="card"><h3>可以研究的補助</h3><ul>${r.subsidies.map((x) => `<li>${x}</li>`).join("") || "<li>屋齡尚未達到主要補助門檻</li>"}</ul>${r.notes.map(note).join("")}</div></div>
    <div class="card solid" style="margin-top:18px">銀行可以提供的服務（示意）：公共基金專戶、社區修繕專案貸款、補助申請文件清單。公共基金能否交付信託，需依法務部函釋與相關規定再確認。</div>`;
}

// ---------- 主流程 ----------
function renderCompanionUI() {
  const p = state.profile, card = E.pathCard(p), g = E.game(p), scr = state.screen;
  const eventKind = scr === "game" && state.event ? E.EVENTS.find(e => e.key === state.event)?.kind : null;
  const context = scene({ screen: scr,
    overBudget: scr === "route" && ((p.currentRent || 0) > card.a.affordableRent || card.a.monthlySaving < 0),
    noListings: scr === "map" && state.companionNoListings,
    affordable: scr === "tools" && state.tool === "check" ? state.companionAffordable : null,
    repairHigh: scr === "tools" && state.tool === "repair" && state.companionRepairHigh,
    reward: ["route", "game"].includes(scr) && state.companionRewardUntil > Date.now(), eventKind });
  $("#companionDock").hidden = scr === "start";
  if (scr === "start") $("#startCompanions").innerHTML = welcome();
  else $("#companionDock").innerHTML = panel({ ...context, level: g.level, expanded: scr === "game" });
}
let companionRewardTimer;
function celebrateCompanion() {
  state.companionRewardUntil = Date.now() + 3500;
  clearTimeout(companionRewardTimer);
  companionRewardTimer = setTimeout(() => { state.companionRewardUntil = 0; renderCompanionUI(); }, 3500);
}

function render() {
  const p = state.profile, card = E.pathCard(p), g = E.game(p), scr = state.screen;
  document.querySelectorAll(".screen").forEach((el) => (el.hidden = el.dataset.screen !== scr));
  const result = ["route", "map", "game", "tools"].includes(scr);
  $("#tabbar").hidden = !result; $("#editBtn").hidden = !result; document.body.classList.toggle("has-tabs", result);
  $("#tribute").hidden = !(result || scr === "start");
  document.querySelectorAll("#tabbar a").forEach((x) => x.setAttribute("aria-current", x.dataset.tab === scr ? "page" : "false"));
  if (scr === "start") renderTickets();
  else if (scr === "link") renderLink();
  else if (scr === "ask") renderAsk();
  else if (scr === "route") { renderRoute(p, card, g); renderBrake(p, card); renderForm(); }
  else if (scr === "map") renderMap(p, card.a);
  else if (scr === "game") renderGame(p, g);
  else if (scr === "tools") {
    $("#toolSeg").innerHTML = `<button data-tool="check" aria-pressed="${state.tool === "check"}">${ic("check")}物件健檢</button><button data-tool="repair" aria-pressed="${state.tool === "repair"}">${ic("repair")}社區修繕</button>`;
    $("#check").hidden = state.tool !== "check"; $("#repair").hidden = state.tool !== "repair";
    if (state.tool === "check") renderCheck(p, card.a); else renderRepair();
  }
  renderCompanionUI();
}

// 以網址hash切換頁面，手機返回鍵也能用
function go(screen, q) {
  const h = screen === "ask" ? `#/ask/${q ?? 0}` : `#/${screen}`;
  if (location.hash !== h) location.hash = h; else route();
}
function route() {
  const [, scr = "start", n] = location.hash.split("/");
  const ok = ["start", "link", "ask", "route", "map", "game", "tools"].includes(scr) ? scr : "start";
  const prev = state.screen; state.screen = ok; if (ok === "ask") state.q = +n || 0;
  if (ok === "map" && prev !== "map") fitKey = "";
  if (ok !== "link" && state.linkPhase === "loading") state.linkPhase = "ask";
  render(); if (prev !== ok || ok === "ask") window.scrollTo(0, 0);
  if (ok === "map" && LM) setTimeout(() => LM && LM.invalidateSize(), 50);
}
window.addEventListener("hashchange", route);

function selectPin(id) { state.sel = id; const y = window.scrollY; render(); window.scrollTo(0, y); }
document.addEventListener("keydown", (e) => {
  const g = e.target.closest && e.target.closest("[data-pin]");
  if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); selectPin(g.dataset.pin); document.querySelector(`[data-pin="${g.dataset.pin}"]`)?.focus(); }
});
document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-pin]");
  if (g) { selectPin(g.dataset.pin); return; }
  const wp = e.target.closest("path[data-work]");
  const t = wp || e.target.closest("button");
  if (!t) return;
  const ds = t.dataset;
  if (ds.companion) {
    setCompanion(ds.companion); renderCompanionUI();
    document.querySelector(`${state.screen === "start" ? "#startCompanions" : "#companionDock"} [data-companion="${ds.companion}"]`)?.focus({ preventScroll: true }); return;
  }
  if (ds.crewMotion) { toggleMotion(); renderCompanionUI(); document.querySelector(`${state.screen === "start" ? "#startCompanions" : "#companionDock"} [data-crew-motion]`)?.focus({ preventScroll: true }); return; }
  if (ds.go) { if (ds.go === "link") { state.linkPhase = "ask"; } go(ds.go); return; }
  if (ds.act === "link") { state.linkPhase = "loading"; render(); setTimeout(() => { if (state.linkPhase === "loading") { state.linkPhase = "done"; render(); } }, 1400); return; }
  if (ds.act === "linkOk") { Object.assign(state.profile, MOCK_ACCOUNT, { householdIncome: null, name: "你" }); state.linked = true; state.persona = null; go("ask", 0); return; }
  if (ds.act === "linkNo" || ds.act === "nolink") { state.linked = false; state.profile.name = "你"; state.persona = null; go("ask", 0); return; }
  if (ds.act === "linkBack") { state.linkPhase = "ask"; render(); return; }
  if (ds.act === "qBack") { if (state.q > 0) go("ask", state.q - 1); else go("link"); return; }
  if (ds.act === "qSkip") { nextQ(); return; }
  if (ds.ans != null) {
    const q = activeQs()[state.q], o = q.options[+ds.ans]; state.ans[q.key] = +ds.ans;
    if (o.apply) { o.apply(state.profile); if (q.key === "household" && state.linked) state.profile.householdIncome = null; setTimeout(nextQ, 180); }
    render(); return;
  }
  if (ds.fans != null) { const q = activeQs()[state.q]; state.ans[q.key + "F"] = +ds.fans; q.follow.options[+ds.fans].apply(state.profile); render(); setTimeout(nextQ, 180); return; }
  if (ds.work) { state.profile.workDistrict = ds.work; state.ans.work = ds.work; render(); return; }
  if (ds.commute) { state.profile.maxCommute = +ds.commute; state.ans.commute = +ds.commute; render(); setTimeout(nextQ, 180); return; }
  if (ds.tool) { state.tool = ds.tool; render(); return; }
  if (ds.persona) { state.persona = ds.persona; state.profile = E.defaultProfile(PERSONAS.find((x) => x.id === ds.persona).p); state.event = null; state.choseSafe = false; go("route"); return; }
  else if (t.dataset.act === "safe") { state.choseSafe = true; celebrateCompanion(); }
  else if (t.dataset.act === "claim") { state.profile.claimedSubsidy = true; renderForm(); celebrateCompanion(); }
  else if (t.dataset.act === "auto") { state.profile.autoSaving = true; renderForm(); celebrateCompanion(); }
  else if (t.dataset.act === "draw") { const pool = E.EVENTS.filter((x) => x.key !== state.event); state.event = pool[Math.floor(Math.random() * pool.length)].key; }
  else if (t.dataset.kind) state.kind = t.dataset.kind;
  else if (t.dataset.mapkind) { state.mapKind = t.dataset.mapkind; state.sel = null; }
  else if (t.dataset.sel) state.sel = t.dataset.sel;
  else if (t.dataset.act === "tocheck") {
    const L = DATA.listings.find((x) => x.id === t.dataset.id);
    state.checkText = `${L.district} ${L.room_type} ${L.ping}坪 屋齡${L.age}年 ${+L.elevator ? "有電梯" : "無電梯"} ${+L.rooftop_addition ? "頂樓加蓋 " : ""}共${L.households}戶 ${L.kind === "rent" ? `月租 ${L.rent}元` : `總價 ${L.price / 10000}萬`}`;
    state.sample = null; state.tool = "check"; go("tools"); return;
  }
  else if (t.dataset.sample) { state.sample = t.dataset.sample; state.checkText = SAMPLES[t.dataset.sample]; }
  else return;
  const y = window.scrollY; render(); window.scrollTo(0, y);
});

document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.k) {
    const k = el.dataset.k;
    state.profile[k] = el.type === "checkbox" ? el.checked : el.type === "number" ? (el.value === "" ? null : +el.value) : el.value;
  } else if (el.dataset.r) {
    const k = el.dataset.r; state.repair[k] = el.type === "checkbox" ? el.checked : el.type === "number" ? +el.value : el.value;
  } else return;
  const y = window.scrollY; render(); window.scrollTo(0, y);
});

document.addEventListener("input", (e) => {
  if (e.target.id !== "checkText") return;
  state.checkText = e.target.value; state.sample = null;
  clearTimeout(window._t); window._t = setTimeout(() => {
    const pos = e.target.selectionStart, y = window.scrollY; render();
    const ta = $("#checkText"); ta.focus(); ta.setSelectionRange(pos, pos); window.scrollTo(0, y);
  }, 500);
});

if (!location.hash) history.replaceState(null, "", "#/start");
watchMotion(renderCompanionUI);
document.addEventListener("error", (e) => {
  const el = e.target;
  if (el.dataset?.crewPoster && el.getAttribute("src") !== el.dataset.crewPoster) el.src = el.dataset.crewPoster;
}, true);
route();

