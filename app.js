import * as E from "./engine.js";
import { DATA } from "./data.js";
import { GEO } from "./geo.js";
import * as P from "./policies.js";
import * as B from "./bank.js";
import { SPOT, ICON, POLICY_ICON, IDEA_ICON } from "./illos.js";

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
  persona: null, profile: E.defaultProfile({ name: "你" }), choseSafe: false, event: null,
  kind: "rent", mapKind: "rent", sel: null, sample: "購屋：新店老公寓", checkText: SAMPLES["購屋：新店老公寓"], fund: 0,
  repair: { age: 35, households: 24, fund: 80, city: "臺北市", elevator: false, committee: true },
  sll: { amount: 10, green: true, access: true, walk: false, tod: false, open: false },
  chat: [], chips: [], filled: new Set(), pending: null, done: false, linked: false, typing: false, mood: "idle",
  view: "chat", tab: "route", tool: "check", whatIf: null,
};

const statusTag = (s) => `<span class="status ${s === E.OK ? "s-ok" : s === E.MAYBE ? "s-maybe" : "s-no"}">${s}</span>`;
const ic = (id) => `<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`;
const CAT = { id: "識別", move: "交通・通勤", event: "警示・事件", info: "資訊" };
const head = (zh, icon, cats = []) => `<div class="sec-head${SPOT[icon] ? " has-illo" : ""}">${ic(icon)}<h2>${zh}</h2><div>${cats.map((c) => `<span class="cat c-${c}">${CAT[c]}</span>`).join(" ")}</div>${SPOT[icon] || ""}</div>`;
const note = (t) => `<div class="note">${ic("info")}<span>${t}</span></div>`;
const flag = (t) => `<div class="flag">${ic("alert")}<span>${t}</span></div>`;

// 模擬帳戶資料，不連任何真實帳戶
const MOCK_ACCOUNT = { monthlyIncome: 52000, savings: 430000, monthlyDebt: 0 };

// ---------- 1. 居住路線圖 ----------
function routeSVG(p, g, card) {
  const a = card.a, years = card.plan.years == null ? null : Math.round(card.plan.years * 10) / 10;
  const done = [
    g.rr <= DATA.params.safe_housing_cost_ratio,
    p.claimedSubsidy || card.rent.status === E.NO,
    g.cover >= 1,
    p.autoSaving,
    g.dp >= 0.5,
    g.dp >= 1 && card.a.safePrice >= card.plan.targetPrice,
  ];
  const names = ["租得穩星", "補給站", "存得下星", "燃料星", "頭期款星", p.goal === "rent" ? "安居星" : "成家星"];
  const subs = ["居住支出≤收入30%", "租補申請或不需要", "存滿6個月生活費", "發薪日自動轉存", "頭期款進度50%", "在安心額度內成家"];
  const amt = card.rent.figures && card.rent.figures.amount;
  const vals = [`房租上限 ${fmt(a.affordableRent)}元`, card.rent.status === E.NO ? "不需要租補" : amt ? `租補 每月${fmt(amt)}元` : "可申請租補",
    `預備金 ${Math.min(100, Math.round(g.cover * 100))}%`, `每月加油 ${fmt(a.monthlySaving)}元`, `頭期款 ${Math.min(100, Math.round(g.dp * 100))}%`, `安心房價 ${wan(a.safePrice)}`];
  const lastDone = done.lastIndexOf(true), here = Math.min(names.length - 1, done.every(Boolean) ? names.length - 1 : lastDone + (done[lastDone + 1] === false && lastDone < names.length - 1 ? 1 : 0));
  const cur = here;
  const W = 1000, H = 440, P = [[96, 352], [262, 246], [430, 322], [596, 196], [762, 270], [912, 120]];
  const col = ["#4cb648", "#ffdd00", "#5fb4e5", "#f39200", "#e46b8c", "#8fd0f5"];
  let seed = 7; const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const curve = (pts) => pts.map((q, i) => i === 0 ? `M${q[0]} ${q[1]}` : (() => { const p0 = pts[i - 1], mx = (p0[0] + q[0]) / 2; return `C${mx} ${p0[1]} ${mx} ${q[1]} ${q[0]} ${q[1]}`; })()).join(" ");
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="居住星系導航圖：目前在${names[here]}" font-family="Inter, Noto Sans TC, sans-serif">
    <defs><radialGradient id="ncbg" cx="70%" cy="10%" r="90%"><stop offset="0" stop-color="#1f3d66"/><stop offset=".6" stop-color="#0f1b2e"/><stop offset="1" stop-color="#0a1322"/></radialGradient>
    <filter id="ncglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <rect width="${W}" height="${H}" fill="url(#ncbg)"/>`;
  for (let i = 0; i < 90; i++) s += `<circle cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * H).toFixed(0)}" r="${(rnd() * 1.4 + .3).toFixed(1)}" fill="#fff" opacity="${(rnd() * .6 + .2).toFixed(2)}"/>`;
  for (let r = 120; r <= 520; r += 100) s += `<circle cx="${W - 40}" cy="${H + 40}" r="${r}" fill="none" stroke="#5fb4e5" stroke-opacity=".08" stroke-width="1.5"/>`;
  for (let x = 100; x < W; x += 100) s += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#5fb4e5" stroke-opacity=".05"/>`;
  // 羅盤
  s += `<g transform="translate(${W - 62} ${H - 58})" opacity=".7"><circle r="26" fill="none" stroke="#86ccf3" stroke-width="1.5"/><path d="M0 -22 L5 0 L0 22 L-5 0Z" fill="#86ccf3"/><path d="M0 -22 L5 0 L-5 0Z" fill="#ffdd00"/><text y="-32" fill="#86ccf3" font-size="12" text-anchor="middle" font-weight="700">N</text></g>`;
  // HUD
  s += `<g transform="translate(26 26)"><rect width="300" height="${years != null ? 96 : 72}" rx="12" fill="#0a1322" fill-opacity=".75" stroke="#2b3e57"/>
    <text x="16" y="28" fill="#86ccf3" font-size="13" font-weight="700" letter-spacing="2">居住星系導航圖</text>
    <text x="16" y="54" fill="#fff" font-size="18" font-weight="700">目前航段：${names[here]}${here < names.length - 1 ? ` → ${names[here + 1]}` : ""}</text>
    ${years != null ? `<text x="16" y="80" fill="#ffdd00" font-size="15" font-weight="700">${years > 0 ? `預計${years}年抵達頭期款星` : "頭期款已經備妥"}</text>` : ""}</g>`;
  // 航線
  s += `<path d="${curve(P)}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/>`;
  if (here > 0) s += `<path d="${curve(P.slice(0, here + 1))}" fill="none" stroke="#5fb4e5" stroke-width="5" stroke-linecap="round" filter="url(#ncglow)"/>`;
  names.forEach((n, i) => {
    const [x, y] = P[i], ok = done[i] && i !== here, isHere = i === here, r = isHere ? 30 : 22, skipped = !done[i] && i < here;
    if (isHere) s += `<circle cx="${x}" cy="${y}" r="${r + 14}" fill="${col[i]}" opacity=".18"><animate attributeName="r" values="${r + 8};${r + 18};${r + 8}" dur="2.4s" repeatCount="indefinite"/></circle>`;
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${col[i]}" stroke="#e6edf5" stroke-width="${isHere ? 4 : 2.5}" opacity="${ok || isHere ? 1 : .55}"/>`;
    if (i === 2 || i === 5) s += `<ellipse cx="${x}" cy="${y}" rx="${r + 12}" ry="${r * .32}" fill="none" stroke="#e6edf5" stroke-width="2.5" transform="rotate(-18 ${x} ${y})" opacity="${ok || isHere ? 1 : .55}"/>`;
    if (ok) s += `<path d="M${x - 9} ${y} l6 7 l12 -14" fill="none" stroke="#0d1726" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    const below = y < 230 || isHere, ly = below ? y + r + 30 : y - r - 40;
    s += `<text x="${x}" y="${ly}" fill="#fff" font-size="${isHere ? 20 : 17}" font-weight="700" text-anchor="middle">${n}</text>`;
    s += `<text x="${x}" y="${ly + 22}" fill="${isHere ? "#ffdd00" : skipped ? "#f39200" : "#9fb1c5"}" font-size="14" font-weight="${isHere || skipped ? 700 : 500}" text-anchor="middle">${skipped ? "還沒完成：" + subs[i] : vals[i]}</text>`;
  });
  // 探索家
  const [hx, hy] = P[here];
  s += `<g><image href="${BUDDIES[buddy][2]}-happy.png" x="${hx - 66}" y="${hy - 168}" width="132" height="132"><animateTransform attributeName="transform" type="translate" values="0 0;0 -5;0 0" dur="2.6s" repeatCount="indefinite"/></image>
    <rect x="${hx + 30}" y="${hy - 92}" width="84" height="26" rx="13" fill="#ffdd00"/><text x="${hx + 72}" y="${hy - 74}" fill="#0d1726" font-size="13" font-weight="800" text-anchor="middle">你在這裡</text></g>`;
  s += "</svg>";
  const list = `<ol class="route-v">${names.map((n, i) => `<li class="${done[i] ? "ok" : ""} ${i === cur ? "here" : ""}"><span class="sq"></span><div><b>${String(i + 1).padStart(2, "0")}　${n}</b>${i === cur ? `<span class="here-tag">你在這裡</span>` : ""}<div class="muted">${done[i] ? "已完成" : subs[i]}・${vals[i]}</div></div></li>`).join("")}</ol>`;
  return { svg: `<div class="nav-chart">${s}</div>`, list, here: names[here], next: names[here + 1] };
}

function renderRoute(p, card, g) {
  const a = card.a, years = card.plan.years == null ? null : Math.round(card.plan.years * 10) / 10;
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
  const nav = routeSVG(p, g, card);
  const special = p.ownsHouse ? ownerRoute(p, card) : p.age >= 65 ? seniorRoute(p, card) : "";
  if (special) {
    $("#route").innerHTML = `${head("你的人生航線", "route", ["id"])}
      <div class="verdict-row"><div><div class="muted">${p.name}的建議</div><div class="verdict">${card.verdict}</div></div><img class="verdict-buddy" src="${anim("happy")}" alt="${bname()}" width="120" height="120"></div>
      ${special}${split}`;
    return;
  }
  $("#route").innerHTML = `${head("你的人生航線", "route", ["id"])}
    <div class="verdict-row"><div><div class="muted">${p.name}的建議</div><div class="verdict">${card.verdict}</div></div><img class="verdict-buddy" src="${anim(over ? "worried" : "happy")}" alt="${bname()}" width="120" height="120"></div>
    ${nav.svg}<div class="route">${nav.list}</div>
    <button class="lvl-link" data-tab="game"><span>${ICON.coins}</span><span><b>艦長等級 Lv.${g.level}</b><span class="muted">${g.title}・安心分數${g.score}</span></span><span aria-hidden="true">›</span></button>
    ${split}
    <div class="metrics">
      <div class="metric id">${ICON.wallet}<div class="k">居住支出安心上限</div><div class="v">${fmt(a.affordableRent)}元</div></div>
      <div class="metric">${ICON.piggy}<div class="k">照這樣租屋每月可存</div><div class="v">${fmt(a.monthlySaving)}元</div></div>
      <div class="metric">${ICON.house}<div class="k">安心房貸額度</div><div class="v">${wan(a.safeLoan)}</div></div>
      <div class="metric"><div class="k">存到頭期款</div><div class="v">${years === 0 ? "已足夠" : years === null ? "無法估算" : `約${years}年`}</div></div>
    </div>
    <h3 class="sub">可以申請的政策</h3>
    <div class="grid2">${program(card.rent, rentExtra)}${program(card.youth, youthExtra)}</div>
    <details class="more"><summary>${ic("info")}給你的完整說明</summary>${explain}${note("部分金額為示意值；說明文字由規則引擎產生，正式版由Amazon Bedrock改寫成白話。")}</details>
    <details class="more"><summary>${ic("train")}通勤${p.maxCommute}分鐘內各區行情</summary>
    <div class="scroll"><table><thead><tr><th>行政區</th><th class="n">到${p.workDistrict}</th><th class="n">套房月租（10坪）</th><th class="n">2房月租（25坪）</th><th class="n">2房總價（25坪）</th><th>套房在預算內</th></tr></thead>
    <tbody>${card.area.map((r) => { const M = E.ctx.district(r.district) || {}; return `<tr><td>${r.district}${M.estimated ? `<span class="muted">（推估）</span>` : M.lowN ? `<span class="muted">（樣本少）</span>` : ""}</td><td class="n">${r.commute}分鐘${E.ctx.commuteEstimated(r.district, p.workDistrict) ? "＊" : ""}</td><td class="n">${fmt(r.rentSuite)}元</td><td class="n">${fmt(r.rent2)}元</td><td class="n">${wan(r.price2)}</td><td>${r.rentOk ? `<span class="status s-ok" style="margin:0">是</span>` : "否"}</td></tr>`; }).join("")}</tbody></table></div>
    ${note(`涵蓋${DATA.marketMeta.coverage}。＊為依行政區中心距離粗估的通勤時間。行情：內政部實價登錄，${DATA.marketMeta.period}，買賣${DATA.market.reduce((t, m) => t + (m.sale_n || 0), 0).toLocaleString()}筆、租賃${DATA.market.reduce((t, m) => t + (m.rent_n || 0), 0).toLocaleString()}筆。每坪以登記面積（含公設）計算，排除極端值。`)}</details>`;
}

// ---------- 2. 安心煞車 ----------
// 已經有房子的人：修繕，或當善良房東
const optCard = (icon, title, body, btn) => `<div class="card opt"><div class="opt-h">${ICON[icon]}<h3>${title}</h3></div>${body}${btn || ""}</div>`;
function ownerRoute(p, card) {
  const D = E.ctx.district(p.workDistrict) || {}, rentEst = Math.round((D.rent_per_ping || 0) * 20 / 500) * 500;
  return `<p class="lede" style="font-size:18px">你已經降落在自己的星球了。接下來的任務不是存頭期款，而是把家顧好，也可以把空間分享給還在找家的人。</p>
  <div class="grid2">
    ${optCard("wrench", "路線一：把家修好", `<ul><li>老公寓可以申請<b>修繕利息補貼</b>、<b>整建維護與電梯補助</b></li><li>用「社區修繕」算未來10年的修繕費、補助和公共基金缺口</li><li>管委會可以走<b>自主更新與整建維護融資</b>，不必等建商</li></ul>`, `<button class="btn" data-tab="tools" data-settool="repair">算社區修繕</button>`)}
    ${optCard("key", "路線二：當善良房東", `<ul><li>把空房交給<b>社宅包租代管</b>，成為公益出租人，有租金所得與房屋稅、地價稅的優惠</li><li>業者幫忙找房客、收租、修繕，房客也能申請租金補貼</li>${rentEst ? `<li>${p.workDistrict}一間20坪的房子，行情月租約<b>${fmt(rentEst)}元</b>（實價登錄平均）</li>` : ""}</ul>`, `<button class="btn ghost" data-tab="policies">看包租代管與補助</button>`)}
    ${p.age >= 55 ? optCard("lock", "路線三：讓房子陪你安老", `<ul><li><b>留房養老、以租養老</b>：產權和租金交給銀行信託，每月撥生活費</li><li><b>安養信託＋都更</b>：重建期間的租金、醫療和分回的房子都有保障</li><li>想住得更安全，可以先裝扶手、增設電梯</li></ul>`, `<button class="btn ghost" data-tab="policies" data-jump="bankSec">看補給艦提案</button>`) : ""}
  </div>`;
}
// 65歲以上租屋：多一點租屋選項與社區照顧資訊
function seniorRoute(p, card) {
  const a = card.a, soc = DATA.socialHousing.filter((s) => { const m = E.ctx.commute(s.district, p.workDistrict); return m !== null && m <= 30 && SH_ON(s); }).length;
  return `<p class="lede" style="font-size:18px">這一段航程不趕路。重點是租得安心、住得安全，身邊有人照應。安心租金上限是每月<b>${fmt(a.affordableRent)}元</b>。</p>
  <div class="grid2">
    ${optCard("apartment", "租屋選項一：社會住宅", `<ul><li>65歲以上是住宅法的優先照顧對象，社宅有保留戶，租金低於市價</li><li>住家30分鐘內營運中的社宅有<b>${soc}處</b></li><li>社宅多半有電梯與無障礙設計</li></ul>`, `<button class="btn" data-tab="map" data-setmap="social">看附近社宅</button>`)}
    ${optCard("handshake", "租屋選項二：包租代管", `<ul><li>由政府委託的業者當房東或代管，比較不會因為年紀被拒絕</li><li>租約有保障，還能一起申請租金補貼</li><li>看房時優先找<b>有電梯、低樓層、近市場和診所</b>的房子</li></ul>`, `<button class="btn ghost" data-tab="policies">看租金補貼與包租代管</button>`)}
    ${optCard("heart", "社區照顧與健康老化", `<ul><li><b>長照專線1966</b>：居家服務、日間照顧、交通接送、輔具與無障礙改善都從這裡申請</li><li><b>社區照顧關懷據點</b>：共餐、健康促進、關懷訪視，多半在里辦公處或活動中心</li><li>選住處時，把走路10分鐘內有沒有公園、診所、據點一起考慮</li></ul><p class="muted">一般資訊，實際服務請洽各縣市長期照顧管理中心。</p>`)}
    ${optCard("shield", "租屋安全檢查", `<ul><li>避免頂樓加蓋和沒有電梯的高樓層</li><li>浴室要有防滑和扶手，可以申請輔具與居家無障礙補助</li><li>把物件文字貼給我，我幫你做物件健檢</li></ul>`, `<button class="btn ghost" data-tab="tools">物件健檢</button>`)}
  </div>`;
}
function renderBrake(p, card) {
  if (p.ownsHouse || p.age >= 65) { $("#brake").innerHTML = ""; return; }
  const a = card.a, inc = a.income, d = p.monthlyDebt;
  const pb = E.monthlyPayment(a.bankMaxLoan, a.rate, a.loanYears), pb2 = E.monthlyPayment(a.bankMaxLoan, a.stress, a.loanYears);
  const ps = E.monthlyPayment(a.safeLoan, a.rate, a.loanYears), ps2 = E.monthlyPayment(a.safeLoan, a.stress, a.loanYears);
  const rows = [["一般試算・現行利率", (pb + d) / inc, false], ["一般試算・利率+1%", (pb2 + d) / inc, false], ["安心導航・現行利率", (ps + d) / inc, true], ["安心導航・利率+1%", (ps2 + d) / inc, true]];
  const max = 0.7, safe = DATA.params.safe_housing_cost_ratio;
  $("#brake").innerHTML = `${head("減速推進器（安心煞車）", "brake", ["event"])}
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
    event = `<div class="event fade ${ev.kind === "逆風" ? "" : "good"}"><span class="cat ${ev.kind === "逆風" ? "c-event" : "c-move"}">太空天氣・${ev.kind === "逆風" ? "亂流" : ev.kind === "順風" ? "順風" : "人生大事"}</span><h3 style="margin-top:8px">${ic("ticket")} ${ev.name}</h3><p>${msg}</p>
      <div class="delta">${g.score} → ${after.score}（${diff >= 0 ? "+" : ""}${diff}分）</div>
      <div>Lv.${after.level} ${after.title}　<b>${after.score >= 60 || diff >= 0 ? "穩住航線了" : "燃料吃緊，看看上方任務"}</b></div></div>`;
  }
  const BAD = [
    ["flag", "起飛", "完成航線設定", true, "薪轉帳戶：收入進來就看得到"],
    ["wallet", "租得穩", "居住支出在安心線內", g.rr <= DATA.params.safe_housing_cost_ratio, "房租自動扣繳，不怕忘記"],
    ["coins", "補給到手", "申請租金補貼", !!p.claimedSubsidy, "補貼直接撥進帳戶"],
    ["piggy", "自動加油", "發薪日自動轉存", !!p.autoSaving, "零存整付，存款自己長大"],
    ["shield", "防護罩", "存滿6個月預備金", g.cover >= 1, "緊急預備金專戶"],
    ["chart", "頭期款半程", "頭期款進度50%", g.dp >= 0.5, "購屋儲蓄計畫"],
    ["house", "登陸成家", "頭期款到位", g.dp >= 1, "安心房貸，只借住得穩的額度"],
  ];
  const got = BAD.filter((b) => b[3]).length, nextB = BAD.find((b) => !b[3]);
  const grow = `<div class="grow"><div class="grow-h"><div><div class="grow-k">和華南一起成長</div><b>成家進度 ${got}／${BAD.length}</b></div><div class="grow-bar"><i style="width:${got / BAD.length * 100}%"></i></div></div>
    <ol class="badges">${BAD.map(([i, n, d, ok, bank]) => `<li class="${ok ? "on" : ""}"><span class="bd">${ICON[i]}</span><b>${n}</b><span>${d}</span><em>${bank}</em></li>`).join("")}</ol>
    ${nextB ? `<div class="grow-next">下一枚徽章：<b>${nextB[1]}</b>（${nextB[2]}）。每完成一步，${bname()}都會陪你慶祝。</div>` : `<div class="grow-next">七枚徽章都到手了，歡迎回家！</div>`}
    <p class="muted" style="margin:6px 0 0">徽章旁的銀行服務為概念提案。</p></div>`;
  $("#game").innerHTML = `${head("艦長等級", "score", ["id", "event"])}${grow}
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
    <div class="rule">${ic("ticket")}太空天氣（人生事件） <span class="cat c-event">警示・事件</span></div>
    <p>抽一張卡，看看突發狀況發生時，你的分數撐不撐得住。</p>
    <button class="btn" data-act="draw">來一場太空天氣</button>${event}`;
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
      : `<div class="card" style="text-align:center">沒有符合條件的${state.kind === "sale" ? "購屋" : "租屋"}物件。購屋物件常因壓力情境月付超過安心線被篩掉，這正是減速推進器在作用。</div>`}`;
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

function ensureLM() {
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
}

function leafletDistricts(p, near) {
  for (const D of GEO.districts.filter((x) => x.used)) {
    const w = D.name === p.workDistrict, n = near(D.name);
    L.polygon(ringsLL(D.d), {
      interactive: false, color: w ? "#24323f" : n ? "#2f7d2b" : "#55606b", weight: w ? 2.5 : 1.2, dashArray: n || w ? null : "4 4",
      fillColor: "#4cb648", fillOpacity: w ? 0.38 : n ? 0.12 : 0,
    }).addTo(LG.dist);
    if (w) L.marker(toLL([D.cx, D.cy]), { interactive: false, keyboard: false, icon: L.divIcon({ className: "lf-work", html: `<span>工作地・${D.name}</span>`, iconSize: null }) }).addTo(LG.dist);
  }
}

function leafletMap(p, kind, recs, rank, all, near) {
  ensureLM(); leafletDistricts(p, near);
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

// ---------- 社會住宅圖層 ----------
const SH_ON = (s) => s.status === "營運中" || s.status === "招租中";
function socialItems(p) {
  return DATA.socialHousing.map((s) => ({ s, commute: E.ctx.commute(s.district, p.workDistrict), elig: P.socialCheck(p, s.city) }))
    .sort((a, b) => (a.commute ?? 999) - (b.commute ?? 999) || SH_ON(b.s) - SH_ON(a.s) || (b.s.units || 0) - (a.s.units || 0));
}
function leafletSocial(p, items, near) {
  ensureLM(); leafletDistricts(p, near);
  placePins = () => {};
  for (const { s, commute } of items) {
    const on = s.id === state.sel, inR = commute !== null && commute <= p.maxCommute, sz = on ? 30 : inR ? 22 : 14;
    L.marker(toLL(GEO.pos[s.id]), {
      title: `${s.name}（${s.city}${s.district}，${s.status}${s.units ? `，${s.units}戶` : ""}）`, alt: s.name, zIndexOffset: on ? 1000 : inR ? 100 : 0,
      icon: L.divIcon({ className: `lf-sh${SH_ON(s) ? "" : " plan"}${on ? " on" : ""}${inR ? "" : " far"}`, html: inR || on ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11 12 4l8 7v9H4z" fill="currentColor"/></svg>` : "", iconSize: [sz, sz] }),
    }).on("click", () => selectPin(s.id)).addTo(LG.pins);
  }
  const key = "social|" + p.workDistrict + "|" + p.maxCommute;
  if (key !== fitKey) {
    fitKey = key;
    const pts = items.filter((x) => x.commute !== null && x.commute <= p.maxCommute).map((x) => toLL(GEO.pos[x.s.id]));
    const work = GEO.districts.find((D) => D.name === p.workDistrict); if (work) pts.push(toLL([work.cx, work.cy]));
    const B = pts.length > 1 ? pts : GEO.districts.map((D) => toLL([D.cx, D.cy]));
    LM.fitBounds(B, { padding: [36, 36], maxZoom: 13, animate: false });
    setTimeout(() => { if (LM) { LM.invalidateSize(); LM.fitBounds(B, { padding: [36, 36], maxZoom: 13, animate: false }); } }, 120);
  } else setTimeout(() => LM && LM.invalidateSize(), 0);
}
function svgSocial(p, items, near) {
  const work = GEO.districts.find((D) => D.name === p.workDistrict);
  const pts = items.filter((x) => x.commute !== null && x.commute <= p.maxCommute).map((x) => GEO.pos[x.s.id]).concat(work ? [[work.cx, work.cy]] : []);
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), ratio = GEO.W / GEO.H, pad = 60;
  let vx = Math.min(...xs) - pad, vy = Math.min(...ys) - pad, vw = Math.max(...xs) - vx + pad, vh = Math.max(...ys) - vy + pad;
  vw = Math.max(vw, 300); vh = Math.max(vh, 300 / ratio);
  if (vw / vh > ratio) { const nh = vw / ratio; vy -= (nh - vh) / 2; vh = nh; } else { const nw = vh * ratio; vx -= (nw - vw) / 2; vw = nw; }
  if (vw > GEO.W) { vx = 0; vy = 0; vw = GEO.W; vh = GEO.H; }
  vx = Math.max(0, Math.min(vx, GEO.W - vw)); vy = Math.max(0, Math.min(vy, GEO.H - vh));
  const k = vw / GEO.W * 1.35;
  let svg = `<svg viewBox="${vx.toFixed(1)} ${vy.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}" role="img" aria-label="社會住宅地圖" font-family="Inter, Noto Sans TC, sans-serif">`;
  for (const D of GEO.districts) svg += `<path class="dist ${D.name === p.workDistrict ? "work" : near(D.name) ? "near" : "data"}" d="${D.d}" vector-effect="non-scaling-stroke"><title>${D.county}${D.label || D.name}</title></path>`;
  for (const D of GEO.districts) if (D.cx > vx && D.cx < vx + vw && D.cy > vy && D.cy < vy + vh) svg += `<text x="${D.cx}" y="${D.cy}" text-anchor="middle" font-size="${12 * k}" fill="#55606b" paint-order="stroke" stroke="#fff" stroke-width="${3 * k}">${(D.label || D.name).replace("區", "")}</text>`;
  for (const { s, commute } of [...items].reverse()) {
    const [x, y] = GEO.pos[s.id], on = s.id === state.sel, inR = commute !== null && commute <= p.maxCommute, r = (on ? 12 : inR ? 8 : 4) * k;
    svg += `<g class="pin" data-pin="${s.id}" tabindex="${inR ? 0 : -1}" role="button" aria-label="${esc(s.name)}"><rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" rx="${r * 0.35}" fill="${on ? "#5fb4e5" : SH_ON(s) ? "#1f6f78" : "#ffffff"}" stroke="#1f6f78" stroke-width="${2 * k}"><title>${esc(s.name)}</title></rect></g>`;
  }
  return svg + "</svg>";
}
function socialDetail(p, it) {
  const { s, commute, elig } = it, R = DATA.socialRules[s.city], C = DATA.socialRules.common;
  return `<div class="card sh-card" style="margin:0 0 16px">${SPOT.social.replace('class="illo"', 'class="illo sh-illo"')}<div class="card-top"><span class="status ${SH_ON(s) ? "s-ok" : "s-maybe"}" style="margin:0">${s.status}</span><span class="muted">${s.city}${s.district.replace(/^基隆/, "")}${s.units ? `・${fmt(s.units)}戶` : ""}・${s.operator}</span></div>
    <h3>${esc(s.name)}</h3>${s.address ? `<p class="muted" style="margin:4px 0 0">${esc(s.address)}</p>` : ""}
    <div class="price" style="font-size:20px">到${p.workDistrict}約${commute ?? "-"}分鐘${E.ctx.commuteEstimated(s.district, p.workDistrict) ? `<span class="muted" style="font-size:13px;font-weight:400">（距離粗估）</span>` : ""}</div>
    <p style="margin:10px 0 4px"><b>你的資格：</b><span class="status ${elig.status === E.NO ? "s-no" : "s-maybe"}" style="margin:0 0 0 4px">${elig.status === E.NO ? "目前不符合" : "可登記抽籤"}</span></p>
    <ul>${elig.reasons.map((r) => `<li>${r}</li>`).join("")}</ul>
    <details class="sh-rules"><summary>${s.city}社宅申請條件</summary><ul>
      <li>${C.age}；${R.residency}</li><li>${C.noHouse}</li>
      <li>家庭年所得${R.famYear ? `低於${wan(R.famYear)}` : "門檻以公告為準"}、每人每月所得${fmt(R.perMonth)}元以下${R.verified ? "" : "（粗估，未查證）"}</li>
      <li>${C.tenure}；${C.lottery}</li><li>${R.note}</li></ul>
      <p class="muted" style="margin:6px 0 0">申請：<a href="${R.url}" target="_blank" rel="noopener">${R.where}</a></p></details></div>`;
}
function renderSocial(p) {
  const items = socialItems(p), byId = Object.fromEntries(items.map((x) => [x.s.id, x]));
  const inR = items.filter((x) => x.commute !== null && x.commute <= p.maxCommute);
  if (!byId[state.sel]) state.sel = (inR.find((x) => SH_ON(x.s)) || inR[0] || items[0]).s.id;
  const near = (d) => { const m = E.ctx.commute(d, p.workDistrict); return m !== null && m <= p.maxCommute; };
  const live = tileState !== "fail";
  $("#mapLede").textContent = `通勤${p.maxCommute}分鐘內的社會住宅有${inR.length}處（營運中${inR.filter((x) => SH_ON(x.s)).length}處）。點房子圖示看你的申請資格。`;
  if (live) leafletSocial(p, items, near);
  else { $("#mapCanvas").classList.remove("leaf"); $("#mapCanvas").innerHTML = svgSocial(p, items, near); }
  const st = { 臺北市: 0, 新北市: 0, 桃園市: 0, 基隆市: 0 }; for (const x of items) st[x.s.city] += 1;
  $("#mapPanel").innerHTML = `${socialDetail(p, byId[state.sel])}<div class="legend">
      <span><i style="background:#1f6f78"></i>營運中／招租中</span><span><i style="background:#fff;border-color:#1f6f78"></i>興建中或規劃中</span>
      <span><i style="background:${live ? "rgba(76,182,72,.15)" : "#e3f3e2"}"></i>通勤${p.maxCommute}分鐘內</span></div>
    ${inR.length ? `<ol class="reclist">${inR.slice(0, 12).map((x) => `<li><button data-sel="${x.s.id}" aria-pressed="${x.s.id === state.sel}"><span class="rank sh">社</span><span>${esc(x.s.name)}<br><span class="muted">${x.s.district.replace(/^基隆/, "基隆")}・${x.commute}分鐘・${x.s.status}</span></span><span class="p">${x.s.units ? `${fmt(x.s.units)}戶` : "—"}</span></button></li>`).join("")}</ol>${inR.length > 12 ? `<p class="muted">另有${inR.length - 12}處，在地圖上可以看到。</p>` : ""}`
      : `<div class="card">通勤${p.maxCommute}分鐘內沒有社宅，可以放寬通勤時間看看。</div>`}`;
  $("#mapNote").innerHTML = note(`社宅清單：臺北市${st.臺北市}處、新北市${st.新北市}處、桃園市${st.桃園市}處、基隆市${st.基隆市}處，共${fmt(DATA.socialHousing.reduce((a, x) => a + (x.units || 0), 0))}戶（含興建、規劃中）。${DATA.socialMeta.note} 來源：${DATA.socialMeta.sources.map((x) => `<a href="${x.url}" target="_blank" rel="noopener">${x.title}</a>`).join("、")}。`);
}

function renderMap(p, a) {
  const kind = state.mapKind;
  if (!$("#mapCanvas")) {
    $("#map").innerHTML = `${head("找房星圖", "map", ["move", "id"])}
      <p class="lede" style="font-size:18px" id="mapLede"></p><div id="mapSeg"></div>
      <div class="mapwrap"><div class="mapfig" id="mapCanvas"></div><div id="mapPanel"></div></div><div id="mapNote"></div>`;
  }
  if (kind === "social") {
    $("#mapSeg").innerHTML = `<div class="seg" style="margin-top:16px"><button data-mapkind="rent" aria-pressed="false">租屋</button><button data-mapkind="sale" aria-pressed="false">購屋</button><button data-mapkind="social" aria-pressed="true">社宅</button></div>`;
    return renderSocial(p);
  }
  const recs = E.recommend(p, kind, 10, a);
  const rank = Object.fromEntries(recs.map((c, i) => [c.listing.id, i + 1]));
  if (!recs.some((c) => c.listing.id === state.sel)) state.sel = recs[0]?.listing.id ?? null;
  const all = DATA.listings.filter((Lx) => Lx.kind === kind);
  const near = (d) => { const m = E.ctx.commute(d, p.workDistrict); return m !== null && m <= p.maxCommute; };
  const live = tileState !== "fail";
  if (!$("#mapCanvas")) {
    $("#map").innerHTML = `${head("找房星圖", "map", ["move", "id"])}
      <p class="lede" style="font-size:18px" id="mapLede"></p><div id="mapSeg"></div>
      <div class="mapwrap"><div class="mapfig" id="mapCanvas"></div><div id="mapPanel"></div></div><div id="mapNote"></div>`;
  }
  $("#mapSeg").innerHTML = `<div class="seg" style="margin-top:16px"><button data-mapkind="rent" aria-pressed="${kind === "rent"}">租屋</button><button data-mapkind="sale" aria-pressed="${kind === "sale"}">購屋</button><button data-mapkind="social" aria-pressed="${kind === "social"}">社宅</button></div>`;
  if (kind === "social") return renderSocial(p);
  $("#mapLede").textContent = `通勤${p.maxCommute}分鐘內、付得起的${kind === "rent" ? "租屋" : "購屋"}物件。點方塊看推薦理由。`;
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
        : `<div class="card">沒有符合條件的${kind === "sale" ? "購屋" : "租屋"}物件。購屋物件常因壓力情境月付超過安心線被篩掉，這正是減速推進器在作用。</div>`}`;
  $("#mapNote").innerHTML = note(`物件皆為模擬資料，地圖上的位置是行政區內的示意位置，不是實際地址。${live ? "底圖：內政部國土測繪中心臺灣通用電子地圖。" : ""}行政區界：內政部（taiwan-atlas，MIT授權）。`);
}

// ---------- 5. 物件健檢 ----------
function renderCheck(p, a) {
  const parsed = E.parseListing(state.checkText);
  const L = { kind: parsed.kind || "rent", district: parsed.district || "中山區", ping: parsed.ping || 20, age: parsed.age ?? 20, rent: parsed.rent || 0, price: parsed.price || 0,
    households: parsed.households || 20, community_fund: state.fund * 10000, rooftop_addition: parsed.rooftop_addition, elevator: parsed.elevator, has_committee: parsed.has_committee };
  L.city = E.ctx.cityOf(L.district);
  const c = E.checkListing(L, p, a), res = L.kind === "rent" ? c.subsidy : c.youth;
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
    <div class="seg samples" style="margin-top:18px">${Object.keys(SAMPLES).map((k) => `<button data-sample="${k}" aria-pressed="${state.sample === k}">${k}</button>`).join("")}</div>
    <textarea id="checkText" aria-label="物件文字">${state.checkText}</textarea>
    <p class="muted">${got.map(([k, v]) => `${k}：${v}`).join("　")}</p>
    <div class="metrics">
      <div class="metric"><div class="k">價格</div><div class="v">${c.fairness}</div><div class="k">${c.ratio ? `行情的${pct(c.ratio)}` : ""}</div></div>
      <div class="metric ${c.affordable ? "" : "warn"}"><div class="k">占收入</div><div class="v">${pct(c.costRatio)}</div><div class="k">${c.affordable ? "在安心線內" : "超過安心線"}</div></div>
      <div class="metric"><div class="k">${res.program}</div><div class="v">${res.status}</div></div>
      <div class="metric ${L.kind === "sale" && c.repair.level === "高" ? "warn" : ""}"><div class="k">${L.kind === "rent" ? "補貼後每月實付" : "社區修繕風險"}</div><div class="v">${L.kind === "rent" ? `${fmt(c.afterSubsidy)}元` : c.repair.level}</div></div>
    </div>
    ${c.flags.length ? `<div class="card"><h3>要注意</h3>${c.flags.map(flag).join("")}</div>` : `<div class="card">沒有發現明顯問題。簽約前仍建議實地看屋、確認權狀與租約。</div>`}
    <div class="grid2" style="margin-top:18px"><div class="card"><h3>${res.program}${statusTag(res.status)}</h3><ul>${res.reasons.map((r) => `<li>${r}</li>`).join("")}${res.missing.map((m) => `<li>還需要確認：${m}</li>`).join("")}</ul>${res.demo.map(note).join("")}</div>${rep || `<div class="card"><h3>行情比較</h3><p>${c.ratio ? `開價是${L.district}實價登錄行情的${pct(c.ratio)}。` : "無法比較。"}</p>${note("行情為內政部實價登錄近12個月行政區平均，未依屋齡、樓層調整。")}</div>`}</div>
    ${L.age >= 30 && !L.elevator ? `<div class="card solid" style="margin-top:18px"><b>補給艦提示（概念提案）</b>：屋齡${L.age}年、沒有電梯。${L.kind === "sale" ? "買下後可以搭配" : "如果房東願意整修，可以搭配"}老屋節能修繕貸款或自主更新與整建維護融資，把外牆隔熱、增設電梯的成本攤平。<button class="btn ghost" data-tab="policies" data-jump="bankSec" style="margin-left:8px">看提案</button></div>` : ""}
    <p class="muted" style="margin-top:16px">物件健檢是銀行的中立評估，不向任何一方收取物件廣告費；帶看、議價與簽約請洽持照的房仲或租賃住宅服務業者。</p>`;
}

// ---------- 6. 社區修繕 ----------
function renderRepair() {
  const s = state.repair, r = E.repair(s.age, s.households, s.fund * 10000, s.committee, s.elevator, s.city);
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
    <div class="card solid" style="margin-top:18px"><b>補給艦可以怎麼幫（概念提案）</b><ul>
      <li><b>自主更新與整建維護融資</b>：用公共基金專戶與政府補助當還款來源，管委會不必等建商也能拉皮、補強${s.elevator ? "" : "、增設電梯"}。</li>
      ${s.elevator ? "" : `<li><b>老屋節能修繕貸款</b>：外牆隔熱、增設無障礙電梯可享減碼（示意）。</li>`}
      ${s.age >= 30 ? `<li><b>安養信託＋都更一條龍</b>：社區有長輩擔心重建期間的住處與產權時，由銀行當公正第三方保障租金、醫療支出與分回房屋。</li>` : ""}
      </ul><button class="btn ghost" data-tab="policies" data-jump="bankSec">看四個槓桿</button>
      <p class="muted" style="margin:8px 0 0">公共基金能否交付信託，需依法務部函釋與相關規定再確認。</p></div>`;
}

// ---------- 政策清單 ----------
function renderPolicies(p, card) {
  const list = P.ranked(p, card);
  const total = list.filter((x) => x.status !== E.NO).reduce((t, x) => t + (x.value || 0), 0);
  $("#policies").innerHTML = `${head("補給站：你可以用的政策", "doc", ["info"])}
    <p class="lede" style="font-size:18px">依你的條件比對${list.length}項中央與地方住房政策。${total ? `能直接換算成錢的部分，一年約<b>${fmt(total)}元</b>。` : ""}</p>
    <div class="pol-list">${list.map((x) => `<details class="card pol" ${x.status === E.OK ? "open" : ""}>
      <summary><span class="pol-ico">${ICON[POLICY_ICON[x.id]] || ICON.coins}</span><span class="pol-st">${statusTag(x.status)}</span><span class="pol-name"><b>${x.short}</b><span class="muted">${x.agency}｜${x.stage}</span></span><span class="pol-head">${x.headline}</span></summary>
      <p>${x.summary}</p>
      <ul>${x.reasons.map((r) => `<li>${r}</li>`).join("")}</ul>
      <div class="muted">申請期間：${x.period}<br>怎麼申請：${x.how}</div>
      <div class="pol-src">來源：${x.sources.map((s) => `<a href="${s.url}" target="_blank" rel="noopener">${s.title}</a>`).join("、")}</div>
    </details>`).join("")}</div>
    ${note("規則依2026年12月查到的公告與報導整理；實際資格以主管機關審查為準。財產（動產、不動產）條件本工具未判斷。")}
    ${bankSection(p, card)}`;
}

// ---------- 補給艦：銀行怎麼改變居住系統（概念提案） ----------
function sllCard() {
  const s = state.sll, r = B.sllCalc(s.amount, s);
  return `<div class="card sll"><h4>試算：人本空間SLL（示意）</h4>
    <label class="sll-amt">融資金額<input type="number" min="1" max="500" data-sll="amount" value="${s.amount}">億元</label>
    <div class="sll-kpi">${B.SLL_KPI.map(([k, n]) => `<label class="chk"><input type="checkbox" data-sll="${k}" ${s[k] ? "checked" : ""}>${n}</label>`).join("")}</div>
    <div class="sll-out"><span>達成<b>${r.n}</b>項，減碼<b>${(r.bp / 100).toFixed(2)}</b>個百分點</span><span>每年少付利息約<b>${wan(r.yearly)}</b></span></div>
    <p class="muted" style="margin:6px 0 0">每項指標減碼0.05個百分點、最多0.25個百分點，為示意參數；實際條件由銀行與借款人約定。</p></div>`;
}
function bankSection(p, card) {
  const mine = B.forUser(p, card.a), byId = Object.fromEntries(B.IDEAS.map((x) => [x.id, x]));
  const idea = (x) => `<details class="card idea"><summary><span class="idea-ico">${ICON[IDEA_ICON[x.id]] || ICON.coins}</span><span><b>${x.name}</b><span class="muted">${x.who}</span></span></summary>
      <p>${x.what}</p><p><b>對銀行：</b>${x.bank}</p><p><b>對你：</b>${x.you}</p>
      ${x.sources.length ? `<div class="pol-src">依據：${x.sources.map((s) => `<a href="${s.url}" target="_blank" rel="noopener">${s.title}</a>`).join("、")}</div>` : ""}</details>`;
  return `<section class="bank" id="bankSec" aria-labelledby="bankH">
    <h3 class="bank-h" id="bankH">補給艦：金融怎麼改變居住系統${SPOT.bank}</h3>
    <p class="lede" style="font-size:17px">補給站是政府的補助，補給艦是銀行。以下是我們對華南銀行的概念提案：從「提供不動產資金」走向「一起改變居住系統」，用四個槓桿讓資金流向可負擔、人本、永續的住宅。</p>
    <div class="esg">${B.ESG.map((x) => `<div class="esg-c esg-${x.k}"><div class="esg-top"><div class="esg-k">${x.k}</div>${ICON[{ E: "leaf", S: "heart", G: "shield" }[x.k]]}</div><b>${x.name}</b><p>${x.what}</p><p class="muted">${x.value}</p></div>`).join("")}</div>
    <div class="card bank-you"><b>和你有關的</b><ul>${mine.map(([id, t]) => `<li><b>${byId[id].name}</b>：${t}</li>`).join("")}</ul></div>
    ${B.LEVERS.map((L) => `<div class="lever"><div class="lever-h"><span class="lv-n">槓桿${L.id}</span><b>${L.name}</b><span class="muted">${L.line}</span></div>
      ${B.IDEAS.filter((x) => x.lever === L.id).map(idea).join("")}${L.id === 2 ? sllCard() : ""}</div>`).join("")}
    ${note("這一區是參賽團隊對華南銀行的概念提案，不是華南銀行現有產品或官方立場；利率減碼等數字為示意。")}</section>`;
}

// ---------- 主畫面 ----------
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function enter(el, cls = "enter-pop") {
  if (!el || reduceMotion()) return;
  el.classList.remove("enter-pop", "enter-right", "enter-left"); void el.offsetWidth; el.classList.add(cls);
  el.addEventListener("animationend", () => el.classList.remove(cls), { once: true });
}
let wiping = false;
function wipe(swap) {
  const w = $("#wipe");
  if (reduceMotion() || wiping) { swap(); return; }
  wiping = true; w.className = "in";
  setTimeout(() => { swap(); w.className = "out"; }, 430);
  setTimeout(() => { w.className = ""; wiping = false; }, 900);
}
const TABS = [["route", "航線", "route"], ["map", "星圖", "map"], ["policies", "補給站", "doc"], ["game", "等級", "score"], ["tools", "工具艙", "tools"]];

function celebrate(big, small) {
  if (reduceMotion()) return;
  const d = document.createElement("div"); d.className = "celebrate";
  d.innerHTML = `<div class="cel-card"><img src="${bsrc("happy", "png")}" alt="" width="96" height="96"><b>${big}</b><span>${small}</span></div>` + Array.from({ length: 22 }, (_, i) => `<i style="--a:${i * 16.4}deg;--d:${120 + (i * 53) % 160}px;--c:${["#ffdd00", "#5fb4e5", "#4cb648", "#f39200", "#fff"][i % 5]};animation-delay:${(i % 6) * 30}ms"></i>`).join("");
  document.body.appendChild(d); setTimeout(() => d.remove(), 2200);
}
function renderDash() {
  if (!state.done) return;
  const p = state.profile, card = E.pathCard(p), g = E.game(p), t = state.tab;
  $("#dashTabs").innerHTML = TABS.map(([k, l, i]) => `<button data-tab="${k}" aria-pressed="${t === k}">${ic(i)}<span>${l}</span></button>`).join("");
  document.querySelectorAll(".pane").forEach((el) => (el.hidden = el.dataset.pane !== t));
  $("#guide").innerHTML = guide(t, p, card, g);
  if (state.lastScore != null && g.score > state.lastScore) celebrate(`安心分數 +${g.score - state.lastScore}`, g.level > (state.lastLevel || 0) ? `升級！Lv.${g.level} ${g.title}` : "又往成家星靠近一步");
  state.lastScore = g.score; state.lastLevel = g.level;
  if (t === "route") { renderRoute(p, card, g); renderBrake(p, card); }
  else if (t === "map") renderMap(p, card.a);
  else if (t === "policies") renderPolicies(p, card);
  else if (t === "game") renderGame(p, g);
  else if (t === "tools") {
    $("#toolSeg").innerHTML = `<button data-tool="check" aria-pressed="${state.tool === "check"}">${ic("check")}物件健檢</button><button data-tool="repair" aria-pressed="${state.tool === "repair"}">${ic("repair")}社區修繕</button>`;
    $("#check").hidden = state.tool !== "check"; $("#repair").hidden = state.tool !== "repair";
    if (state.tool === "check") renderCheck(p, card.a); else renderRepair();
  }
}
function render() {
  document.body.classList.toggle("has-dash", state.done);
  document.body.dataset.view = state.done ? state.view : "chat";
  $("#viewSwitch").hidden = !state.done;
  $("#viewSwitch").innerHTML = `<button data-view="chat" aria-pressed="${state.view === "chat"}">${ic("people")}對話</button><button data-view="dash" aria-pressed="${state.view === "dash"}">${ic("route")}儀表板</button>`;
  $("#dash").hidden = !state.done;
  const BN = [["chat", bname(), null], ["route", "航線", "route"], ["map", "星圖", "map"], ["policies", "補給站", "doc"], ["tools", "工具艙", "tools"]];
  const cur = state.view === "chat" ? "chat" : state.tab === "game" ? "route" : state.tab;
  $("#bottomNav").hidden = !state.done;
  $("#bottomNav").innerHTML = BN.map(([k, l, i]) => `<button data-nav="${k}" aria-current="${cur === k ? "page" : "false"}">${i ? ic(i) : `<img src="${BUDDIES[buddy][2]}-idle.png" alt="" width="28" height="28">`}<span>${l}</span></button>`).join("");
  renderChat(); renderDash();
  const last = [...state.chat].reverse().find((m) => m.who === "bot");
  $("#fabText").textContent = last ? last.plain : "";
  $("#fabImg").src = anim(state.mood);
}
function setTab(tab) {
  state.tab = tab; if (tab === "map") fitKey = "";
  renderDash(); enter(document.querySelector(`.pane[data-pane="${tab}"]`));
  if (tab === "map" && LM) setTimeout(() => LM && LM.invalidateSize(), 60);
}
function showDash(tab) {
  if (tab) state.tab = tab;
  if (window.matchMedia("(max-width: 999px)").matches) { state.view = "dash"; render(); window.scrollTo(0, 0); }
  else { renderDash(); enter(document.querySelector(`.pane[data-pane="${state.tab}"]`)); }
  if (state.tab === "map") { fitKey = ""; setTimeout(() => { renderDash(); LM && LM.invalidateSize(); }, 80); }
}

// ---------- 對話助手：探索家（原創角色；太空探險敘事） ----------
// 規則引擎算數字，對話層用規則與範本產生回覆（離線可跑）；設定 window.HN_LLM_ENDPOINT 可把聽不懂的問題交給LLM改寫。
const SLOTS = ["age", "household", "income", "savings", "debt", "work", "commute", "housing", "goal"];
const LABEL = { age: "年齡", household: "家庭", income: "收入", savings: "存款", debt: "貸款", work: "工作地點", commute: "通勤", housing: "現在住處", goal: "目標" };
const HUBS = E.ctx.hubs;
const ALL_D = [...E.ctx.districts].sort((a, b) => b.length - a.length);
// 口語別名：只講城市時，用該市的中心區
const D_ALIAS = [["基隆市", "仁愛區"], ["基隆", "仁愛區"], ["桃園市", "桃園區"], ["中壢", "中壢區"]];
const findDistrict = (t) => ALL_D.find((x) => t.includes(x) || t.includes(x.replace("區", ""))) || (D_ALIAS.find(([k]) => t.includes(k)) || [])[1] || null;
const esc2 = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

function bot(html, { mood = "idle", chips = null, card = null } = {}) {
  const plain = html.replace(/<[^>]+>/g, "");
  state.chat.push({ who: "bot", html, plain, card }); state.mood = mood;
  if (chips) state.chips = chips;
}
function me(text) { state.chat.push({ who: "me", html: esc2(text), plain: text }); }
const chip = (label, act, extra = "") => ({ label, act, extra });
const MOOD_ZH = { idle: "巡航中", happy: "訊號良好", worried: "偵測到亂流", brake: "啟動減速推進器" };
// 三位原創領航員，使用者可以自己選
const BUDDIES = { tantan: ["探索家", "探勘車：一步一步穩穩探路", "assets/tantan"], fangzhou: ["方舟", "小火箭：帶著家一起起飛", "assets/companions/fangzhou"], huanhuan: ["環環", "小行星：頭上頂著一個家", "assets/companions/huanhuan"] };
let buddy = "tantan";
try { const b = localStorage.getItem("hn-buddy"); if (BUDDIES[b]) buddy = b; } catch (e) { /* 預覽環境沒有儲存空間 */ }
const bsrc = (mood, ext) => `${BUDDIES[buddy][2]}-${mood}.${ext}`;
const bname = () => BUDDIES[buddy][0];
const anim = (mood) => bsrc(mood, reduceMotion() ? "png" : "webp");
const buddyPicker = () => `<div class="buddy-pick" role="group" aria-label="選擇你的領航員">${Object.entries(BUDDIES).map(([k, [n, d, base]]) => `<button data-buddy="${k}" aria-pressed="${k === buddy}"><img src="${base}-happy.png" alt="" width="84" height="84"><b>${n}</b><span>${d}</span></button>`).join("")}</div>`;

function renderChat() {
  const box = $("#msgs");
  box.innerHTML = state.chat.map((m, i) => m.who === "bot"
    ? `<div class="msg bot${i === state.chat.length - 1 ? "" : " old"}"><img src="${BUDDIES[buddy][2]}-${i === state.chat.length - 1 || !state.chat.slice(i + 1).some((x) => x.who === "bot") ? state.mood : "idle"}.png" alt="" class="av">
        <div class="bubble">${m.html}${m.card || ""}</div></div>`
    : `<div class="msg me${i === state.chat.length - 1 ? "" : " old"}"><div class="bubble">${m.html}</div></div>`).join("") + (state.typing ? `<div class="msg bot"><img src="${BUDDIES[buddy][2]}-idle.png" alt="" class="av"><div class="bubble typing"><span></span><span></span><span></span></div></div>` : "");
  $("#chatChips").innerHTML = state.typing ? "" : state.chips.map((c, i) => `<button class="qchip" data-chip="${i}">${c.label}</button>`).join("");
  const hn = document.querySelector(".chat-head b"); if (hn) hn.textContent = bname();
  const hi = $("#chatHeadImg"), want = anim(state.mood);
  if (!hi.src.endsWith(want)) { hi.src = want; hi.classList.remove("react"); void hi.offsetWidth; hi.classList.add("react"); }
  $("#chatMood").textContent = MOOD_ZH[state.mood];
  requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
}
// 模擬打字延遲，讓對話有節奏
function reply(fn, delay = 650) {
  state.typing = true; render();
  setTimeout(() => { state.typing = false; fn(); render(); }, reduceMotion() ? 0 : delay);
}

// --- 解析一句話裡的數字與條件 ---
const ZH = { 零: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
function money(numStr, unit, tail) {
  let n = parseFloat(numStr); if (isNaN(n)) n = ZH[numStr] ?? NaN;
  if (unit === "萬" || unit === "w" || unit === "W") n = n * 10000 + (tail ? +tail * 1000 : 0);
  else if (unit === "千" || unit === "k" || unit === "K") n *= 1000;
  return Math.round(n);
}
const NUM = "(\\d+(?:\\.\\d+)?|[一二兩三四五六七八九十])\\s*(萬|w|W|千|k|K)?(\\d(?!\\d))?";
function parse(raw) {
  const t = raw.replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/,/g, "");
  const f = {}; let m;
  if ((m = t.match(/(\d{2})\s*歲/))) f.age = +m[1];
  if ((m = t.match(new RegExp("年薪[^\\d一二兩三四五六七八九十]{0,4}" + NUM)))) f.income = Math.round(money(m[1], m[2] || "萬", m[3]) / 12);
  else if ((m = t.match(new RegExp("(月薪|薪水|收入|月收|賺|薪資|加薪到|加薪)[^\\d一二兩三四五六七八九十]{0,6}" + NUM)))) { const v = money(m[2], m[3], m[4]); f.income = v < 1000 ? v * 10000 : v; }
  if ((m = t.match(new RegExp("(存款|存了|存有|積蓄|存到|存)[^\\d一二兩三四五六七八九十]{0,4}" + NUM)))) { const v = money(m[2], m[3], m[4]); f.savings = v < 1000 ? v * 10000 : v; }
  if (f.income && /(月薪|薪水|我的收入|加薪)/.test(t)) f.personal = true;
  if (/(沒有|無|不用還|沒)(任何)?(貸款|負債|車貸|學貸)/.test(t)) f.debt = 0;
  else if ((m = t.match(new RegExp("(車貸|學貸|信貸|貸款|負債|還款)[^\\d一二兩三四五六七八九十]{0,6}" + NUM)))) f.debt = money(m[2], m[3], m[4]);
  if ((m = t.match(new RegExp("(房租|租金|月租|租)[^\\d一二兩三四五六七八九十]{0,4}" + NUM)))) { const v = money(m[2], m[3], m[4]); if (v >= 1000) f.rent = v; }
  if ((m = t.match(/通勤[^\d]{0,6}(\d+)\s*分/)) || (m = t.match(/(\d+)\s*分鐘/))) f.commute = +m[1];
  const d = findDistrict(t);
  if (d && /(上班|工作|公司|辦公室|通勤|在.{0,3}(上班|工作))/.test(t)) f.work = d;
  else if (d && HUBS.includes(d) && !/(住|租)/.test(t)) f.work = d;
  else if (d && (state.profile.retired || f.retired) && !/搬/.test(t)) f.work = d;
  else if (d && state.pending === "work") f.work = d;
  if (/(退休|沒有上班|沒在上班|不用上班|不用通勤|沒在通勤)/.test(t)) f.retired = true;
  if (/(過世|喪偶|獨居|一個人住)/.test(t)) f.household = { marital: "single", householdSize: 1, minorChildren: 0 };
  else if (/新婚|剛結婚/.test(t)) f.household = { marital: "newlywed", householdSize: 2, minorChildren: 0 };
  else if (/(已婚|結婚|老婆|老公|太太|先生|伴侶|另一半|跟男友|跟女友|同居)/.test(t)) f.household = { marital: "married", householdSize: 2, minorChildren: 0 };
  else if (/(單身|一個人|自己住)/.test(t)) f.household = { marital: "single", householdSize: 1, minorChildren: 0 };
  const solo = /單親/.test(t);
  if ((m = t.match(/(\d|[一兩二三四])\s*個?[\u4e00-\u9fff]{0,3}(小孩|孩子|小朋友|寶寶|兒子|女兒)/))) { const k = +m[1] || ZH[m[1]]; f.household = { ...(f.household || { marital: solo ? "single" : "married" }), minorChildren: k, householdSize: (solo ? 1 : 2) + k }; }
  else if (solo || /跟小孩住|帶小孩/.test(t)) f.household = { marital: "single", minorChildren: 1, householdSize: 2 };
  if (solo && f.household) { f.household.marital = "single"; f.household.householdSize = 1 + (f.household.minorChildren || 1); f.household.minorChildren = f.household.minorChildren || 1; }
  if (/(住家裡|跟爸媽住|住爸媽家|住老家)/.test(t)) f.housing = { currentRent: 0, ownsHouse: false };
  else if (/(有房子|自己的房子|有自有|買了房)/.test(t) && !/沒有/.test(t)) f.housing = { currentRent: 0, ownsHouse: true };
  else if (f.rent) f.housing = { currentRent: f.rent, ownsHouse: false };
  if (/(想買房|買房|買得起|成家)/.test(t) && !/不想買/.test(t)) f.goal = "buy";
  else if (/(先租|繼續租|不想買)/.test(t)) f.goal = "rent";
  return f;
}
function applyFacts(p, f) {
  const done = [];
  if (f.age) { p.age = f.age; done.push("age"); }
  if (f.household) { Object.assign(p, f.household); done.push("household"); }
  if (f.retired) { p.retired = true; p.maxCommute = Math.min(p.maxCommute, 30); done.push("commute"); }
  if (f.income) {
    if (state.done && f.personal && p.householdIncome) { p.householdIncome += f.income - p.monthlyIncome; p.monthlyIncome = f.income; }
    else { p.householdIncome = p.householdSize > 1 && !state.linked ? f.income : null; p.monthlyIncome = p.householdSize > 1 && !state.linked ? Math.round(f.income * 0.55) : f.income; }
    done.push("income");
  }
  if (f.savings != null) { p.savings = f.savings; done.push("savings"); }
  if (f.debt != null) { p.monthlyDebt = f.debt; done.push("debt"); }
  if (f.work) { p.workDistrict = f.work; done.push("work"); }
  if (f.commute) { p.maxCommute = f.commute; done.push("commute"); }
  if (f.housing) { Object.assign(p, f.housing); done.push("housing"); }
  if (f.goal) { p.goal = f.goal; done.push("goal"); }
  return done;
}
const echo = (p, keys) => keys.map((k) => ({
  age: `${p.age}歲`, household: p.minorChildren ? `${p.marital === "single" ? "單親，" : ""}家裡有${p.minorChildren}個孩子` : p.marital === "newlywed" ? "新婚" : p.householdSize > 1 ? "跟伴侶住" : "單身",
  income: `月收入${fmt(p.householdIncome || p.monthlyIncome)}元`, savings: `存款${wan(p.savings)}`, debt: p.monthlyDebt ? `每月還款${fmt(p.monthlyDebt)}元` : "沒有貸款",
  work: p.retired ? `住在${p.workDistrict}` : `在${p.workDistrict}上班`, commute: p.retired ? "已退休，找住家附近30分鐘內" : `通勤${p.maxCommute}分鐘內`, housing: p.ownsHouse ? "已經有房子" : p.currentRent ? `現在月租${fmt(p.currentRent)}元` : "住家裡",
  goal: p.goal === "buy" ? "想買房" : p.goal === "rent" ? "先租得穩" : "還不確定",
}[k])).join("、");

// --- 每一題怎麼問 ---
const Q = {
  age: { q: "先從簡單的開始：你幾歲？", chips: [["20–24歲", 22], ["25–29歲", 27], ["30–34歲", 32], ["35–39歲", 37], ["40–49歲", 44], ["50–64歲", 57], ["65歲以上", 68]].map(([l, v]) => chip(l, "set", { age: v })) },
  household: { q: "你跟誰住？新婚、有小孩的家庭補貼會加碼。", chips: [chip("自己一個人", "set", { household: { marital: "single", householdSize: 1, minorChildren: 0 } }), chip("跟伴侶", "set", { household: { marital: "married", householdSize: 2, minorChildren: 0 } }), chip("新婚2年內", "set", { household: { marital: "newlywed", householdSize: 2, minorChildren: 0 } }), chip("有1個孩子", "set", { household: { marital: "married", householdSize: 3, minorChildren: 1 } }), chip("有2個孩子", "set", { household: { marital: "married", householdSize: 4, minorChildren: 2 } })] },
  income: { q: () => (state.profile.householdSize > 1 ? "全家每月收入大約多少？選區間或直接打數字都可以。" : "你每月收入大約多少？選區間或直接打數字都可以。"), chips: [[30000, "3萬左右"], [40000, "4萬"], [50000, "5萬"], [60000, "6萬"], [80000, "8萬"], [100000, "10萬以上"]].map(([v, l]) => chip(l, "set", { income: v })) },
  savings: { q: "現在存款大約多少？這會決定頭期款要存幾年。", chips: [[100000, "10萬以下"], [300000, "30萬"], [500000, "50萬"], [1000000, "100萬"], [2000000, "200萬以上"]].map(([v, l]) => chip(l, "set", { savings: v })) },
  debt: { q: "每月有在還的貸款嗎？車貸、學貸、信貸都算。", chips: [[0, "沒有"], [3000, "3千左右"], [8000, "8千左右"], [15000, "1萬5左右"]].map(([v, l]) => chip(l, "set", { debt: v })) },
  work: { q: () => (state.profile.retired ? "那你住在哪一區？我用它找附近的房子、社宅和照顧資源。可以直接打區名。" : "你在哪一區上班？我會用它來算通勤範圍。已退休或不用通勤也可以選。"), get chips() { return [...(state.profile.retired ? [] : [chip("已退休／不用通勤", "set", { retired: true })]), ...HUBS.map((h) => chip(h, "set", { work: h }))]; } },
  commute: { q: "通勤最多能接受多久？", chips: [20, 30, 40, 60].map((m) => chip(`${m}分鐘`, "set", { commute: m })) },
  housing: { q: "你現在住哪裡？如果在租屋，直接告訴我月租就好。", chips: [chip("住家裡", "set", { housing: { currentRent: 0, ownsHouse: false } }), ...[[9000, "租屋，1萬內"], [13000, "租屋，1萬3"], [17000, "租屋，1萬7"], [22000, "租屋，2萬2"]].map(([v, l]) => chip(l, "set", { housing: { currentRent: v, ownsHouse: false } })), chip("已經有房子", "set", { housing: { currentRent: 0, ownsHouse: true } })] },
  goal: { q: "最後一題：接下來你比較想？", chips: [chip("先租得穩", "set", { goal: "rent" }), chip("存錢買房", "set", { goal: "buy" }), chip("還不確定", "set", { goal: "undecided" })] },
};
function askNext() {
  if (state.profile.ownsHouse && state.filled.has("housing")) state.filled.add("goal");
  const k = SLOTS.find((s) => !state.filled.has(s));
  if (!k) return finishCollect();
  state.pending = k;
  const q = Q[k], left = SLOTS.filter((s) => !state.filled.has(s)).length;
  bot(`${typeof q.q === "function" ? q.q() : q.q}<span class="left">還有${left}題</span>`, { chips: [...q.chips, chip("跳過", "skip")] });
}

// --- 收集完：打開儀表板，開始滾動式回饋 ---
const yr = (y) => (y == null ? null : Math.round(y * 10) / 10);
const snap = (p) => { const c = E.pathCard(p); const sub = c.rent.status !== E.NO ? c.rent.figures.amount || 0 : 0; return { rent: c.a.affordableRent, save: c.a.monthlySaving, years: yr(c.plan.years), loan: c.a.safeLoan, sub, verdict: c.verdict, card: c }; };
function finishCollect() {
  state.pending = null;
  const first = !state.done;
  const s = snap(state.profile), p = state.profile;
  const over = p.currentRent && p.currentRent > s.rent;
  const go = () => {
    state.done = true;
    if (state.profile.ownsHouse || state.profile.age >= 65) bot(`艦長，航線畫好了！我的建議是「<b>${s.verdict}</b>」，右邊（手機請點下方的「航線」）有幾條適合你的路線。`, { mood: "happy" });
    else bot(`艦長，航線畫好了！右邊（手機請點下方的「航線」）就是你的駕駛艙儀表板。<br><b>${s.verdict}</b>：居住支出建議在每月<b>${fmt(s.rent)}元</b>以內，照這樣每月可以存<b>${fmt(s.save)}元</b>${s.years ? `，大約<b>${s.years}年</b>存到頭期款` : ""}。`,
      { mood: over ? "worried" : "happy", chips: nextChips() });
    if (over) bot(`不過你現在月租${fmt(p.currentRent)}元，比安心上限多${fmt(p.currentRent - s.rent)}元。要不要我幫你找通勤範圍內、比較剛好的房子？`, { mood: "worried" });
    const top = P.ranked(p, s.card).find((x) => x.status !== E.NO && x.value > 0);
    if (top) bot(`另外，你可能可以用「${top.short}」：${top.headline}。在「補給站」分頁看得到判斷依據。`, { mood: "happy" });
    state.chips = nextChips();
  };
  if (first) wipe(() => { go(); render(); showDash("route"); }); else go();
}
function nextChips() {
  const p = state.profile;
  return [chip("幫我找房", "ask", "找房"), chip("附近有社宅嗎？", "ask", "附近社宅"), chip("銀行還能怎麼幫？", "ask", "銀行還能怎麼幫"), chip("我能申請哪些補助？", "ask", "補助"), chip("如果月收入多5千？", "ask", "如果月薪多5000"),
    chip(p.goal === "rent" ? "租多久比較划算？" : "買房要存多久？", "ask", "頭期款"), chip("升息會怎樣？", "ask", "升息"), chip("來一場太空天氣", "ask", "事件"), chip("貼物件給我健檢", "ask", "健檢")];
}

// --- 數字變化說明 ---
function deltaText(a, b) {
  const out = [];
  if (a.rent !== b.rent) out.push(`安心租金上限 ${fmt(a.rent)} → <b>${fmt(b.rent)}元</b>`);
  if (a.save !== b.save) out.push(`每月可存 ${fmt(a.save)} → <b>${fmt(b.save)}元</b>`);
  if (a.years !== b.years) out.push(`存到頭期款 ${a.years != null ? a.years + "年" : "存不到"} → <b>${b.years != null ? b.years + "年" : "目前存不到"}</b>`);
  if (a.loan !== b.loan) out.push(`安心房貸額度 ${wan(a.loan)} → <b>${wan(b.loan)}</b>`);
  if (a.sub !== b.sub) out.push(`租金補貼 ${fmt(a.sub)} → <b>${fmt(b.sub)}元/月</b>`);
  return out.length ? `<ul class="delta">${out.map((x) => `<li>${x}</li>`).join("")}</ul>` : "主要數字沒有變。";
}

// --- 收集完之後的問答 ---
function answer(text) {
  const p = state.profile, t = text;
  const s = snap(p), c = s.card;
  // 假設情境：「如果…」先試算，不直接改
  // 物件健檢：貼上物件資訊
  if (/坪/.test(t) && /(月租|總價|租金|萬)/.test(t)) return checkInChat(t, p, c);
  if (/(如果|假如|要是|假設)/.test(t)) {
    let rest = t, q = { ...p };
    const inc = t.match(new RegExp("(多|加|增加|提高|漲|少|減少|降)\\s*" + NUM));
    if (inc) {
      const v = money(inc[2], inc[3], inc[4]) * (/少|減|降/.test(inc[1]) ? -1 : 1);
      if (/(房租|租金)/.test(t)) q.currentRent = Math.max(0, (p.currentRent || 0) + v);
      else if (/(存款|存)/.test(t)) q.savings = Math.max(0, p.savings + v);
      else { q.monthlyIncome = Math.max(0, p.monthlyIncome + v); if (p.householdIncome) q.householdIncome = Math.max(0, p.householdIncome + v); }
      rest = t.replace(inc[0], "");
    }
    if (!inc) applyFacts(q, parse(rest));
    const mv = /搬|住到|換到|住在/.test(t) && findDistrict(t);
    if (mv) {
      const D = E.ctx.district(mv), cm = E.ctx.commute(mv, p.workDistrict), ping = Math.floor(s.rent / D.rent_per_ping);
      bot(`${mv}的實價登錄行情（近12個月）：每坪月租約${fmt(D.rent_per_ping)}元、每坪房價約${D.price_per_ping_wan}萬。<br>以你的安心上限${fmt(s.rent)}元，在那裡大約租得到<b>${ping}坪</b>${cm != null ? `，到${p.workDistrict}約<b>${cm}分鐘</b>${cm > p.maxCommute ? `，超過你設定的${p.maxCommute}分鐘` : ""}` : ""}。`, { mood: cm != null && cm > p.maxCommute ? "worried" : "happy", chips: nextChips() });
      if (!inc && !Object.keys(parse(rest)).filter((k) => k !== "work").length) return;
    }
    const s2 = snap(q);
    state.whatIf = q;
    bot(`我先幫你試算，還沒有改你的資料：${deltaText(s, s2)}`, { mood: s2.save > s.save ? "happy" : s2.save < s.save ? "worried" : "idle", chips: [chip("套用這個情境", "applyWhatIf"), chip("先不要", "ask", "不用")] });
    return;
  }
  // 社會住宅：位置與資格（放在更新條件之前，避免「中壢有社宅嗎」被當成換工作地點）
  if (/(社宅|社會住宅|公宅|公共住宅|安居|好室)/.test(t)) return socialInChat(t, p);
  if (/(華南|補給艦|永續|ESG|社會責任|SLL|信託|系統改變|銀行(還)?(能|可以|會)(做|怎麼|幫|改變))/i.test(t)) {
    const mine = B.forUser(p, E.assess(p)), byId = Object.fromEntries(B.IDEAS.map((x) => [x.id, x]));
    bot(`補給站是政府的補助，<b>補給艦</b>是銀行。我們提案華南銀行用四個槓桿，從「提供不動產資金」走向「一起改變居住系統」：${B.LEVERS.map((L) => `<br>${L.id}. <b>${L.name}</b>：${L.line}`).join("")}
      <br>跟你最有關的是「${byId[mine[0][0]].name}」：${mine[0][1]}<div class="muted">這是參賽團隊的概念提案，不是華南銀行現有產品。</div>`, { mood: "happy", chips: nextChips() });
    showDash("policies"); setTimeout(() => document.getElementById("bankSec")?.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" }), 450);
    return;
  }
  const isQ = /[?？]|嗎|呢$|怎|多久|幾年|什麼|哪|優惠|來源|可以.*嗎|一坪|每坪|該不該|要不要/.test(t);
  if (/(租得起|付得起|負擔得起|夠不夠)/.test(t)) {
    const rent = p.currentRent || 0, sub = s.sub || 0, ok = rent <= s.rent;
    bot(rent ? `你現在月租${fmt(rent)}元，安心上限是<b>${fmt(s.rent)}元</b>（收入的${Math.round(DATA.params.safe_housing_cost_ratio * 100)}%）：<b>${ok ? "租得起，在安心線內" : `超過${fmt(rent - s.rent)}元`}</b>。${sub ? `如果領到租金補貼每月${fmt(sub)}元，實付約${fmt(rent - sub)}元${rent - sub <= s.rent ? "，就回到安心線內了" : ""}。` : ""}` : `你的安心租金上限是每月<b>${fmt(s.rent)}元</b>，在這個數字以內都算租得起。`, { mood: ok ? "happy" : "worried", chips: nextChips() });
    showDash("route"); return;
  }
  if (/(漲租|漲房租|房東.*(漲|趕|不租|不讓))/.test(t)) {
    bot(`遇到房東漲租或不續約，可以這樣做：<br>・<b>看租約</b>：租期內房東不能單方面漲租；到期續約才談新租金<br>・<b>比行情</b>：${p.workDistrict}實價登錄每坪月租約${fmt((E.ctx.district(p.workDistrict) || {}).rent_per_ping || 0)}元，漲幅超過行情可以拿來談<br>・<b>改走包租代管或社宅</b>：租金低於市價、租約較穩，房東也有稅賦優惠，比較願意配合報稅與申請補貼<br>・<b>申訴與調解</b>：各縣市政府有租賃糾紛調解與免費法律諮詢，也可以打1950消費者服務專線<br>安心租金上限是${fmt(s.rent)}元，漲過這條線就值得認真看其他選項。<div class="muted">這是一般資訊，個案請洽地方政府地政局或法律扶助。</div>`, { mood: "worried", chips: nextChips() });
    return;
  }
  if (/(該不該買|要不要買|適合買|買還是租|租還是買)/.test(t)) {
    const pl = c.plan;
    bot(`我的建議是「<b>${s.verdict}</b>」。安心房價約${wan(c.a.safePrice)}（安心房貸${wan(c.a.safeLoan)}）${pl.years ? `，照現在的速度約${yr(pl.years)}年存到頭期款` : "，頭期款已經夠了"}。銀行最多可能借到${wan(c.a.bankMaxLoan)}，但超過安心額度的部分，遇到升息就會吃緊。`, { mood: "idle", chips: nextChips() });
    showDash("route"); return;
  }
  if (/(資料|數字|數據).*(來源|哪裡|怎麼算|可信)|來源是/.test(t)) {
    bot(`數字都有出處：<br>・行情：內政部實價登錄，${DATA.marketMeta.period}的行政區平均<br>・補助：115年度租金補貼標準、青安等9項政策，每一項在「補給站」都附來源連結<br>・社宅：各市政府與國家住都中心的公開清單<br>・試算：安心線是居住支出不超過收入的${Math.round(DATA.params.safe_housing_cost_ratio * 100)}%，房貸另外用利率加1%做壓力測試<div class="muted">待租物件與帳戶資料是模擬的。</div>`, { mood: "idle", chips: nextChips() });
    return;
  }
  if (/(一坪|每坪|行情|房價)/.test(t) && isQ) {
    const d = findDistrict(t) || p.workDistrict, D = E.ctx.district(d);
    if (D) { bot(`${d}的實價登錄行情（近12個月平均）：每坪房價約<b>${D.price_per_ping_wan}萬</b>、每坪月租約<b>${fmt(D.rent_per_ping)}元</b>${D.estimated ? "（推估）" : ""}。以你的安心房價${wan(c.a.safePrice)}，大約買得到<b>${Math.floor(c.a.safePrice / (D.price_per_ping_wan * 10000))}坪</b>。`, { mood: "idle", chips: nextChips() }); return; }
  }
  if (/(新婚|結婚|生小孩|小孩|育兒|懷孕)/.test(t) && isQ) {
    const M = DATA.rent.multipliers, caps = DATA.youth && DATA.youth.loan_caps;
    bot(`結婚、生小孩之後，補給會變多：<br>・<b>租金補貼</b>：新婚加碼到${M.newlywed}倍，有1個小孩${M.child[0]}倍、2個${M.child[1]}倍、3個${M.child[2]}倍；所得門檻也放寬<br>${caps ? `・<b>青安貸款</b>額度：一般${wan(caps.base)}，新婚${wan(caps.newlywed_within_2y)}，有未成年子女${wan(caps.with_minor_child)}<br>` : ""}・生活費會增加，我會把每多一位家人的開銷算進去<br>想看數字的變化，可以到「等級」分頁抽一張人生事件，或直接跟我說「我結婚了」「我有1個小孩」。`, { mood: "happy", chips: nextChips() });
    return;
  }
  // 直接更新條件：「我加薪了，月薪6萬」
  const f = parse(t), keys = isQ && !/(放寬|改成|改為|變成|調到)/.test(t) ? [] : Object.keys(f).filter((k) => k !== "rent" || !f.housing);
  if (keys.length) {
    const before = s, ks = applyFacts(p, f);
    ks.forEach((k) => state.filled.add(k));
    const after = snap(p);
    const dt = deltaText(before, after);
    bot(`收到，已經更新：${echo(p, ks)}。${dt === "主要數字沒有變。" ? (ks.includes("commute") ? `星圖會改用通勤${p.maxCommute}分鐘的範圍重新找。` : "安心租金和存款速度不受影響。") : dt}`, { mood: after.save >= before.save ? "happy" : "worried", chips: nextChips() });
    return;
  }
  if (/不用|先不要|算了/.test(t)) { state.whatIf = null; bot("好，維持原本的資料。還想看什麼？", { chips: nextChips() }); return; }
  if (/(找房|物件|推薦|房子|租哪|住哪)/.test(t)) {
    const kd = p.goal === "buy" || /買/.test(t) ? "sale" : "rent";
    const recs = E.recommend(p, kd, 3, c.a); state.mapKind = kd; state.sel = null;
    bot(recs.length ? `我在「星圖」分頁幫你標出通勤${p.maxCommute}分鐘內、付得起的物件。前三名：${recs.map((r, i) => `<br>${i + 1}. ${r.listing.title.replace("【模擬】", "")}，${kd === "sale" ? wan(r.listing.price) : `${fmt(r.listing.rent)}元`}，到${p.workDistrict}約${r.commute}分鐘`).join("")}` : "通勤範圍內暫時沒有付得起的物件，可以放寬通勤時間或預算再試試。", { mood: recs.length ? "happy" : "brake", chips: nextChips() });
    showDash("map"); return;
  }
  if (/(補助|補貼|社宅|社會住宅|青安|政策|抵稅|扣除額|包租|代管|利息)/.test(t)) {
    const list = P.ranked(p, c); const key = [["社宅|社會住宅", "social"], ["青安", "youth3"], ["抵稅|扣除額|報稅", "rentTax"], ["包租|代管", "lease"], ["租補|租金補貼", "rent300"], ["利息", "buyInterest"]].find(([re]) => new RegExp(re).test(t));
    const pick = key ? list.filter((x) => x.id === key[1]) : list.filter((x) => x.status !== E.NO).slice(0, 4);
    bot(`${key ? "" : "依你的條件，最值得先看的是："}${pick.map((x) => `<div class="pol-mini">${statusTag(x.status)}<b>${x.short}</b>：${x.headline}<div class="muted">${x.summary}</div></div>`).join("")}`, { mood: "happy", chips: nextChips() });
    showDash("policies"); return;
  }
  if (/(多久|幾年|頭期款|存多少|划算)/.test(t)) {
    const pl = c.plan;
    bot(pl.years ? `以安心額度來看，目標房價約${wan(pl.targetPrice)}，頭期款要${wan(pl.need)}。你每月可存${fmt(c.a.monthlySaving)}元，大約<b>${yr(pl.years)}年</b>存到。想快一點，可以試試問我「如果月收入多5千？」` : `你的存款已經夠頭期款了，接下來看的是月付能不能撐住。`, { chips: nextChips() });
    showDash("route"); return;
  }
  if (/(升息|利率|煞車|最多能借|借多少)/.test(t)) {
    bot(`銀行最多可能借你${wan(c.a.bankMaxLoan)}，但我建議${wan(c.a.safeLoan)}就好。差額看起來像機會，其實是升息時的風險：利率加1%，最高額度的月付會吃掉收入的更大比例。在「航線」分頁下面的「減速推進器」看得到比較。`, { mood: "brake", chips: nextChips() });
    showDash("route"); return;
  }
  if (/(事件|抽卡|人生|太空天氣|天氣)/.test(t)) {
    const pool = E.EVENTS.filter((x) => x.key !== state.event), ev = pool[Math.floor(Math.random() * pool.length)];
    state.event = ev.key;
    const [, msg] = E.applyEvent(p, ev.key), good = ev.kind !== "逆風";
    bot(`太空天氣快報：「${ev.name}」！${msg}<br>這是一次太空天氣，在「等級」分頁看它怎麼影響你的安心分數。`, { mood: good ? "happy" : "worried", chips: nextChips() });
    showDash("game"); return;
  }
  if (/(健檢|這間|這個物件)/.test(t) && !/坪|月租|總價/.test(t)) { bot("把物件資訊直接貼給我，例如「板橋區 2房 22坪 屋齡28年 有電梯 月租19500元」，我幫你看價格合不合理、是不是頂加、會不會超過安心線。"); return; }
  if (/(重新|重來|清除)/.test(t)) { reset(); return; }
  if (window.HN_LLM_ENDPOINT) { llm(t); return; }
  bot("這個我還在學。你可以問我：能租多少、怎麼找房、能申請哪些補助、買房要存多久，或用「如果…」試算不同情境。", { chips: nextChips() });
}
function socialInChat(t, p) {
  const all = DATA.socialHousing.map((s) => ({ s, commute: E.ctx.commute(s.district, p.workDistrict) }));
  const t2 = t.replace(/(社宅|社會住宅|公宅|公共住宅)/g, "");
  let d = ALL_D.find((x) => t2.includes(x) || t2.includes(x.replace("區", "")));
  if (d === "桃園區" && !t.includes("桃園區")) d = null; // 只說「桃園」時當成桃園市
  const city = ["臺北市", "台北市", "新北市", "桃園市", "基隆市"].find((c) => t.includes(c) || (t.includes(c.slice(0, 2)) && !(d && d.startsWith(c.slice(0, 2)))));
  let pick, where;
  if (d && !/附近/.test(t)) { pick = all.filter((x) => x.s.district === d); where = d.replace(/^基隆/, "基隆"); }
  else if (city && !/附近/.test(t)) { const c = city.replace("台", "臺"); pick = all.filter((x) => x.s.city === c); where = c; }
  else { pick = all.filter((x) => x.commute !== null && x.commute <= p.maxCommute); where = `通勤${p.maxCommute}分鐘內`; }
  pick.sort((a, b) => (a.commute ?? 999) - (b.commute ?? 999) || SH_ON(b.s) - SH_ON(a.s) || (b.s.units || 0) - (a.s.units || 0));
  const top = pick.slice(0, 5), ec = top[0] ? top[0].s.city : E.ctx.cityOf(p.workDistrict), el = P.socialCheck(p, ec), R = DATA.socialRules[ec];
  state.mapKind = "social"; state.sel = top[0]?.s.id ?? null;
  bot(top.length
    ? `我掃描到${where}的社宅基地有<b>${pick.length}處</b>（營運中${pick.filter((x) => SH_ON(x.s)).length}處），離${p.workDistrict}最近的：${top.map((x, i) => `<br>${i + 1}. ${esc2(x.s.name)}（${x.s.district.replace(/^基隆/, "基隆")}，${x.s.status}${x.s.units ? `，${fmt(x.s.units)}戶` : ""}），約${x.commute}分鐘`).join("")}
      <div class="pol-mini">${statusTag(el.status === E.NO ? E.NO : E.MAYBE)}<b>${ec}社宅資格</b>：${el.status === E.NO ? "目前不符合" : "可以登記抽籤"}<div class="muted">${el.reasons.slice(0, 3).join("；")}。申請看<a href="${R.url}" target="_blank" rel="noopener">${R.where}</a>。</div></div>`
    : `${where}目前沒有收錄到社宅基地。可以放寬通勤時間，或問我「桃園有哪些社宅」。`, { mood: top.length ? "happy" : "worried", chips: nextChips() });
  showDash("map");
}
function checkInChat(t, p, c) {
  const x = E.parseListing(t), L = { kind: x.kind || "rent", district: x.district || p.workDistrict, ping: x.ping || 20, age: x.age ?? 20, rent: x.rent || 0, price: x.price || 0, households: x.households || 20, community_fund: 0, rooftop_addition: x.rooftop_addition, elevator: x.elevator, has_committee: x.has_committee };
  L.city = E.ctx.cityOf(L.district);
  const r = E.checkListing(L, p, c.a);
  state.checkText = t; state.sample = null; state.tool = "check";
  bot(`我看了一下這間：<b>${r.affordable ? "在安心線內" : "超過安心線"}</b>，居住支出約占收入${pct(r.costRatio || 0)}${r.fairness ? `，價格${r.fairness}` : ""}。${r.reasons ? `<ul>${r.reasons.slice(0, 4).map((z) => `<li>${z}</li>`).join("")}</ul>` : ""}${(r.flags || []).map((z) => `<div class="flag-inline">${z}</div>`).join("")}`, { mood: !r.affordable || (r.flags || []).length ? "brake" : "happy", chips: nextChips() });
  showDash("tools");
}
async function llm(t) {
  try {
    const res = await fetch(window.HN_LLM_ENDPOINT, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: t, card: E.explain(E.pathCard(state.profile)) }) });
    const j = await res.json(); bot(esc2(j.reply || "我先不回答這題。"), { chips: nextChips() });
  } catch { bot("連不上說明服務，先用規則回答：你可以問我能租多少、補助或找房。", { chips: nextChips() }); }
  render();
}

// --- 使用者輸入 ---
function handleText(text) {
  if (!text.trim()) return;
  me(text);
  reply(() => {
    if (state.done) return answer(text);
    if (/示範|demo/i.test(text)) return demoPick();
    if (/(如果|假如|要是|假設)/.test(text)) { bot("先讓我把基本資料問完，航線畫好之後就可以問「如果…」了。", { mood: "idle" }); askNext(); return; }
    const bare = state.pending === "age" && text.match(/(\d{2})/);
    let f = bare && !/歲/.test(text) ? { ...parse(text.replace(bare[1], bare[1] + "歲")) } : parse(text);
    // 只回數字或換個說法（年金3萬、150萬）時，依目前這一題來理解
    const need = { income: "income", savings: "savings", debt: "debt", commute: "commute", housing: "housing" }[state.pending];
    if (need && !(need in f) && !(need === "housing" && f.rent) && /\d|[一二兩三四五六七八九十]/.test(text)) {
      const pre = { income: "月收入", savings: "存款", debt: "每月還款", commute: "通勤", housing: "月租" }[state.pending];
      if (pre) f = { ...f, ...parse(pre + text.replace(/年金|退休金|薪水|大概|左右|而已|啦|吧/g, "") + (state.pending === "commute" && !/分/.test(text) ? "分鐘" : "")) };
    }
    const ks = applyFacts(state.profile, f);
    ks.forEach((k) => state.filled.add(k));
    if (ks.length) bot(`好，我記下了：${echo(state.profile, ks)}。`, { mood: "happy" });
    else if (state.pending === "work" && ALL_D.some((d) => text.includes(d.replace("區", "")))) bot(`原型目前先支援${HUBS.join("、")}這幾個就業中心，選最接近的一個就好。`, { mood: "worried" });
    else if (state.pending) bot(`我沒聽懂，可以點下面的選項，或換個說法，例如「${{ age: "28歲", household: "我新婚", income: "月薪5萬", savings: "存了40萬", debt: "沒有貸款", work: "在板橋上班", commute: "通勤40分鐘", housing: "月租1萬5", goal: "想買房" }[state.pending]}」。`, { mood: "worried", chips: state.chips });
    if (ks.length || !state.pending) askNext();
  });
}
function handleChip(c) {
  me(c.label);
  reply(() => {
    if (c.act === "start") { state.linked = false; bot("沒問題，我們一題一題來。你也隨時可以直接打一整句。"); askNext(); }
    else if (c.act === "link") {
      bot(`授權後我會讀取這三項（原型示範，資料是模擬的）：<ul><li>近6個月平均薪轉收入</li><li>存款餘額</li><li>每月貸款金額</li></ul>不會讀取交易明細或其他銀行的帳戶。`, { chips: [chip("同意帶入", "linkOk"), chip("不要，我自己說", "start")] });
    } else if (c.act === "linkOk") {
      Object.assign(state.profile, MOCK_ACCOUNT, { householdIncome: null }); state.linked = true;
      ["income", "savings", "debt"].forEach((k) => state.filled.add(k));
      bot(`帶入完成：近6個月平均薪轉<b>${fmt(MOCK_ACCOUNT.monthlyIncome)}元</b>、存款<b>${wan(MOCK_ACCOUNT.savings)}</b>、${MOCK_ACCOUNT.monthlyDebt ? `每月貸款${fmt(MOCK_ACCOUNT.monthlyDebt)}元` : "沒有貸款"}。省了3題！`, { mood: "happy" });
      askNext();
    } else if (c.act === "demo") demoPick();
    else if (c.act === "persona") {
      const x = PERSONAS.find((z) => z.id === c.extra);
      state.profile = E.defaultProfile(x.p); SLOTS.forEach((k) => state.filled.add(k)); state.persona = x.id;
      bot(`好，用「${x.label}」示範：${x.sub}。`); finishCollect();
    } else if (c.act === "set") {
      const ks = applyFacts(state.profile, c.extra); ks.forEach((k) => state.filled.add(k));
      if (state.done) { answer(""); bot(`已更新：${echo(state.profile, ks)}。`, { chips: nextChips() }); } else askNext();
    } else if (c.act === "skip") { state.filled.add(state.pending); askNext(); }
    else if (c.act === "applyWhatIf" && state.whatIf) {
      const before = snap(state.profile); state.profile = state.whatIf; state.whatIf = null;
      bot(`已經套用，儀表板也更新了。${deltaText(before, snap(state.profile))}`, { mood: "happy", chips: nextChips() });
    } else if (c.act === "ask") answer(c.extra);
  });
}
function demoPick() { bot("選一位示範人物：", { chips: PERSONAS.map((x) => chip(`${x.label}（${x.sub}）`, "persona", x.id)) }); }
const INTRO_CARD = () => `<div class="intro-card"><img src="${anim("happy")}" alt="探索家：屋形駕駛艙、方形輪子的小探勘車" width="200" height="200"><div><div class="intro-kicker">住的事，都交給華南</div><div class="intro-name">探索家</div><div class="intro-tags"><span>雷達天線：讀實價登錄</span><span>警示燈：超過安心線</span><span>減速推進器：不讓你借過頭</span></div></div></div>`;
function reset() {
  Object.assign(state, { profile: E.defaultProfile({ name: "你" }), chat: [], chips: [], filled: new Set(), pending: null, done: false, linked: false, whatIf: null, view: "chat", tab: "route", event: null, choseSafe: false });
  introduce();
}
// 開場：探索家介紹自己的來歷，一句一句出現（原創的太空探險故事）
const INTRO_EG = "你可以一題一題點選，也可以直接打一句話，例如：<br><span class=\"eg\">「28歲，月薪5萬，存了40萬，在中山上班，現在月租1萬6」</span>";
const PLANETS = [["租得穩星", "房租在安心線內"], ["存得下星", "存滿6個月緊急預備金"], ["燃料星", "每月固定存兩成"], ["頭期款星", "頭期款過半"], ["買得起星", "在安心額度內買房"], ["成家星", "安心成家"]];
const planetStrip = (cur = -1) => `<ol class="planets" aria-label="居住星系航線">${PLANETS.map(([n, d], i) => `<li class="${i < cur ? "done" : i === cur ? "here" : ""}"><i class="pl pl${i}" aria-hidden="true"></i><b>${n}</b><span>${d}</span></li>`).join("")}</ol>`;
function introduce() {
  // 一次只浮現一句短話；讀完才出下一句，也可以點「下一句」
  const lines = [
    [`嗨，艦長！我是<b>${bname()}</b>。`, "happy", INTRO_CARD()],
    ["<b>住的事，都交給華南。</b>接下來這趟，是你的人生太空探險。", "happy"],
    ["每個人都在找一顆能安心降落的星球。", "idle"],
    ["但我看過太多迫降：有人住進頂樓加蓋，有人借到滿，一升息就卡在半路。", "worried"],
    ["所以出發前，我先幫你掃描航線。", "idle"],
    ["航線上有六顆星球。存款是燃料，政府補助是補給站，銀行是補給艦。", "happy", planetStrip()],
    ["這趟探險的靈感，來自華南銀行的吉祥物小n。先選一位陪你出航的夥伴吧！", "happy", buddyPicker()],
    [INTRO_EG, "idle"],
  ];
  const chips = [chip("用帳戶資料帶入（模擬）", "link"), chip("一題一題來", "start"), chip("看示範人物", "demo")];
  if (reduceMotion()) { lines.forEach(([h, m, c]) => bot(h, { mood: m, card: c })); state.chips = chips; return; }
  state.introTimer?.forEach(clearTimeout); state.introTimer = [];
  let i = 0;
  const later = (fn, ms) => state.introTimer.push(setTimeout(fn, ms));
  const show = () => {
    const [h, m, c] = lines[i], last = i === lines.length - 1;
    state.typing = false; bot(h, { mood: m, card: c });
    state.chips = last ? chips : [chip("下一句", "introNext"), chip("跳過介紹", "skipIntro")];
    render(); i += 1;
    if (!last) later(next, 1500 + h.replace(/<[^>]+>/g, "").length * 70 + (c ? 1800 : 0));
  };
  const next = () => {
    state.introTimer.forEach(clearTimeout); state.introTimer = [];
    if (i >= lines.length) return;
    state.typing = true; render(); later(show, 650);
  };
  state.introNext = next;
  later(next, 300);
}
function skipIntro() {
  state.introTimer?.forEach(clearTimeout); state.introTimer = [];
  state.chat = []; state.typing = false;
  bot(`嗨，艦長！我是<b>${bname()}</b>，陪你進行人生太空探險。航線上有六顆星球，存款是燃料，政府補助是補給站。`, { mood: "happy", card: INTRO_CARD() + planetStrip() + buddyPicker() });
  bot(INTRO_EG, { chips: [chip("用帳戶資料帶入（模擬）", "link"), chip("一題一題來", "start"), chip("看示範人物", "demo")] });
}

// 儀表板每一頁上方的探索家提示
function guide(tab, p, card, g) {
  const a = card.a, recs = tab === "map" ? E.recommend(p, state.mapKind, 10, a) : [];
  const pol = tab === "policies" ? P.ranked(p, card) : [];
  const over = p.currentRent && p.currentRent > a.affordableRent;
  const L = {
    route: [over ? "worried" : "happy", over ? `偵測到亂流：你的房租比安心上限多${fmt(p.currentRent - a.affordableRent)}元。先在租得穩星站穩，後面的航程會輕鬆很多。` : `${card.verdict}。照這條航線，每月可以加${fmt(a.monthlySaving)}元燃料（存款）。往下看「減速推進器」，我把最多能借和建議借多少放在一起比。`],
    map: state.mapKind === "social" ? ["happy", `我掃描了北北基桃的社宅基地，共${DATA.socialHousing.length}處。房子圖示越大，離${p.workDistrict}越近；點一下看你能不能申請。`] : [recs.length ? "happy" : "brake", recs.length ? `我掃描了通勤${p.maxCommute}分鐘內的登陸點，標出${recs.length}間付得起的。點方塊看推薦理由，或切到「社宅」看社宅基地。` : "這個範圍內沒有付得起的登陸點，我先啟動減速推進器。試試放寬通勤時間、切到「社宅」，或跟我說「如果月收入多5千？」"],
    policies: ["happy", (() => { const v = pol.filter((x) => x.status !== E.NO).reduce((t, x) => t + (x.value || 0), 0); return `沿途有${pol.length}個補給站，你可以停靠的有${pol.filter((x) => x.status !== E.NO).length}個${v ? `，一年約能補給${fmt(v)}元` : ""}。打開每一項看判斷依據。`; })()],
    game: ["idle", `你的安心分數${g.score}分，現在在「${g.title}」。下一站：${g.goal}。`],
    tools: ["idle", state.tool === "check" ? "把租屋網站上的物件文字貼到這裡，或直接貼進對話給我，我幫你看價格、合法性和負擔。" : "整建維護基金是社區的修車基金。屋齡越高越需要，先看看夠不夠。"],
  }[tab];
  return `<div class="guide guide-${L[0]}"><img src="${anim(L[0])}" alt="" width="96" height="96"><div class="guide-bubble"><b>${bname()}</b>${L[1]}</div></div>`;
}
// --- 事件綁定 ---
function selectPin(id) { state.sel = id; renderDash(); }
document.addEventListener("keydown", (e) => {
  const g = e.target.closest && e.target.closest("[data-pin]");
  if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); selectPin(g.dataset.pin); document.querySelector(`[data-pin="${g.dataset.pin}"]`)?.focus(); }
});
$("#composer").addEventListener("submit", (e) => { e.preventDefault(); const v = $("#chatInput").value; $("#chatInput").value = ""; handleText(v); });
document.addEventListener("click", (e) => {
  const g = e.target.closest("[data-pin]");
  if (g) { selectPin(g.dataset.pin); return; }
  const t = e.target.closest("button");
  if (!t) return;
  const ds = t.dataset;
  if (ds.chip != null) { const c = state.chips[+ds.chip]; state.chips = []; if (c.act === "skipIntro") { skipIntro(); render(); return; } if (c.act === "introNext") { state.introNext && state.introNext(); return; } handleChip(c); return; }
  if (ds.view) { state.view = ds.view; render(); window.scrollTo(0, 0); if (ds.view === "dash") { enter($("#dash")); if (state.tab === "map") { fitKey = ""; setTimeout(() => { renderDash(); LM && LM.invalidateSize(); }, 80); } } else enter($("#chat")); return; }
  if (ds.buddy) {
    buddy = ds.buddy; try { localStorage.setItem("hn-buddy", buddy); } catch (e) { /* 略 */ }
    state.chat.forEach((m) => { if (m.card && m.card.includes("buddy-pick")) m.card = m.card.replace(/<div class="buddy-pick"[\s\S]*?<\/div>/, buddyPicker()); });
    state.mood = "happy"; render(); return;
  }
  if (ds.nav) {
    if (ds.nav === "chat") { state.view = "chat"; render(); enter($("#chat")); window.scrollTo(0, 0); return; }
    state.view = "dash"; state.tab = ds.nav; render(); enter(document.querySelector(`.pane[data-pane="${ds.nav}"]`)); window.scrollTo(0, 0);
    if (ds.nav === "map") { fitKey = ""; setTimeout(() => { renderDash(); LM && LM.invalidateSize(); }, 80); }
    return;
  }
  if (ds.settool) state.tool = ds.settool;
  if (ds.setmap) { state.mapKind = ds.setmap; state.sel = null; }
  if (ds.tab) { setTab(ds.tab); if (ds.jump) setTimeout(() => document.getElementById(ds.jump)?.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" }), 450); return; }
  if (t.id === "fab") { state.view = "chat"; render(); enter($("#chat")); return; }
  if (ds.tool) { state.tool = ds.tool; renderDash(); enter($("#tools-body")); return; }
  if (ds.act === "safe") { state.choseSafe = true; bot("你選了建議額度。升息時你還有餘裕，這是很穩的決定。", { mood: "happy", chips: nextChips() }); }
  else if (ds.act === "claim") { state.profile.claimedSubsidy = true; }
  else if (ds.act === "auto") { state.profile.autoSaving = true; }
  else if (ds.act === "draw") { const pool = E.EVENTS.filter((x) => x.key !== state.event); state.event = pool[Math.floor(Math.random() * pool.length)].key; }
  else if (ds.kind) state.kind = ds.kind;
  else if (ds.mapkind) { state.mapKind = ds.mapkind; state.sel = null; }
  else if (ds.sel) state.sel = ds.sel;
  else if (ds.act === "tocheck") {
    const L = DATA.listings.find((x) => x.id === ds.id);
    state.checkText = `${L.district} ${L.room_type} ${L.ping}坪 屋齡${L.age}年 ${+L.elevator ? "有電梯" : "無電梯"} ${+L.rooftop_addition ? "頂樓加蓋 " : ""}共${L.households}戶 ${L.kind === "rent" ? `月租 ${L.rent}元` : `總價 ${L.price / 10000}萬`}`;
    state.sample = null; state.tool = "check"; setTab("tools"); return;
  }
  else if (ds.sample) { state.sample = ds.sample; state.checkText = SAMPLES[ds.sample]; }
  else return;
  const y = window.scrollY; render(); window.scrollTo(0, y);
});
document.addEventListener("change", (e) => {
  const sl = e.target.closest("[data-sll]");
  if (sl) { const k = sl.dataset.sll; state.sll[k] = sl.type === "checkbox" ? sl.checked : Math.max(1, Math.min(500, +sl.value || 1)); const box = sl.closest(".sll"); if (box) { box.outerHTML = sllCard(); } return; }
  const el = e.target;
  if (!el.dataset.r) return;
  const k = el.dataset.r; state.repair[k] = el.type === "checkbox" ? el.checked : el.type === "number" ? +el.value : el.value;
  renderDash();
});
document.addEventListener("input", (e) => {
  if (e.target.id !== "checkText") return;
  state.checkText = e.target.value; state.sample = null;
  clearTimeout(window._t); window._t = setTimeout(() => {
    const pos = e.target.selectionStart; renderDash();
    const ta = $("#checkText"); ta.focus(); ta.setSelectionRange(pos, pos);
  }, 500);
});

reset();
render();

// 手機版：較短的輸入提示；桌機預設展開「關於本作品」
(() => {
  const narrow = window.matchMedia("(max-width:699px)").matches;
  if (narrow) $("#chatInput").placeholder = "說說你的狀況，或直接提問";
  const ab = document.getElementById("aboutBox"); if (ab && !window.matchMedia("(max-width:999px)").matches) ab.open = true;
})();
