// 居住安心導航：規則引擎（由Python版移植，邏輯一致）。資格與金額都在這裡算好，介面只負責呈現。
import { DATA } from "./data.js";
import { GEO } from "./geo.js";

export const OK = "符合", MAYBE = "可能符合", NO = "不符合";
const P = DATA.params;

export const ctx = {
  district(d) { return DATA.market.find((r) => r.district === d) || null; },
  cityOf(d) { const r = this.district(d); return r ? r.city : null; },
  commute(home, work) {
    const r = DATA.commute.find((x) => x.home_district === home && x.work_district === work);
    if (r) return r.minutes;
    return estCommute(home, work);
  },
  // 是否為人工示意值（否則為距離粗估）
  commuteEstimated(home, work) { return !DATA.commute.some((x) => x.home_district === home && x.work_district === work); },
  get districts() { return DATA.market.map((r) => r.district); },
  get hubs() { return HUBS; },
};

// 主要工作地點（對話選項用）；任何一區都能當工作地點
const HUBS = ["信義區", "中山區", "中正區", "內湖區", "南港區", "板橋區", "新莊區", "林口區", "桃園區", "中壢區", "仁愛區"];
const _c = {};
// 以行政區中心直線距離粗估通勤分鐘（以原有90筆人工示意值校準）：10公里內每公里2.8分、10至20公里1.8分、20公里以上1.0分（多半搭鐵路），偏遠山區加15分
export function estCommute(home, work) {
  const key = home + ">" + work; if (key in _c) return _c[key];
  const a = GEO.districts.find((d) => d.name === home), b = GEO.districts.find((d) => d.name === work);
  if (!a || !b) return (_c[key] = null);
  if (home === work) return (_c[key] = 15);
  const km = Math.hypot(a.cx - b.cx, a.cy - b.cy) * GEO.kmPerUnit;
  let m = 12 + 2.8 * Math.min(km, 10) + 1.8 * Math.max(0, Math.min(km, 20) - 10) + 1.0 * Math.max(0, km - 20);
  if ((DATA.remoteDistricts || []).includes(home) || (DATA.remoteDistricts || []).includes(work)) m += 15;
  return (_c[key] = Math.round(m / 5) * 5);
}

export function defaultProfile(over = {}) {
  return Object.assign({
    name: "使用者", age: 28, monthlyIncome: 50000, householdIncome: null, householdSize: 1,
    marital: "single", minorChildren: 0, expecting: false, savings: 400000, monthlyDebt: 0,
    livingCost: null, ownsHouse: false, usedYouthLoan: false, workDistrict: "中山區", maxCommute: 40,
    goal: "undecided", currentRent: null, claimedSubsidy: false, autoSaving: false,
  }, over);
}
const hhIncome = (p) => p.householdIncome || p.monthlyIncome;
const marriageOrChild = (p) => p.marital === "newlywed" || p.minorChildren > 0 || p.expecting;
const round = (x, d = 0) => { const f = 10 ** -d; return Math.round(x / f) * f; };

// ---------- 財力試算 ----------
export function monthlyPayment(principal, rate, years) {
  if (principal <= 0) return 0;
  const n = years * 12, r = rate / 12;
  if (r === 0) return principal / n;
  return principal * r * (1 + r) ** n / ((1 + r) ** n - 1);
}
export function principalFor(payment, rate, years) {
  if (payment <= 0) return 0;
  const n = years * 12, r = rate / 12;
  if (r === 0) return payment * n;
  return payment * ((1 + r) ** n - 1) / (r * (1 + r) ** n);
}

export function assess(p, loanYears) {
  const years = loanYears || P.default_loan_years;
  const living = p.livingCost ?? Math.round(P.living_cost_monthly_default * (1 + 0.35 * Math.max(0, (p.householdSize || 1) - 1)));
  const income = hhIncome(p);
  const ratio = P.safe_housing_cost_ratio;
  const affordableRent = round(Math.max(0, income * ratio - p.monthlyDebt), -2);
  const saving = income - living - p.monthlyDebt - affordableRent;
  const emergency = living * P.emergency_fund_months;
  const downAvail = Math.max(0, p.savings - emergency);
  const rate = P.market_mortgage_rate, stress = rate + P.stress_rate_add;
  const safePayment = Math.max(0, income * ratio - p.monthlyDebt);
  const safeLoan = principalFor(safePayment, stress, years);
  const bankLoan = principalFor(Math.max(0, income * P.bank_max_payment_ratio - p.monthlyDebt), rate, years);
  const safePrice = safeLoan / P.max_ltv;
  const buyNow = Math.min(safePrice, downAvail / P.down_payment_ratio);
  return {
    income, livingCost: living, affordableRent, monthlySaving: Math.trunc(saving), emergencyFund: emergency,
    downAvail, safePayment, safeLoan: round(safeLoan, -4), safePrice: round(safePrice, -4),
    buyNowPrice: round(buyNow, -4), bankMaxLoan: round(bankLoan, -4), bankMaxPrice: round(bankLoan / P.max_ltv, -4),
    loanYears: years, rate, stress,
  };
}

export function downPaymentPlan(a, targetPrice) {
  const need = targetPrice * P.down_payment_ratio + a.emergencyFund;
  const have = a.downAvail + a.emergencyFund;
  let months = null;
  if (have >= need) months = 0; else if (a.monthlySaving > 0) months = Math.ceil((need - have) / a.monthlySaving);
  return { targetPrice, need, have, months, years: months === null ? null : round(months / 12, 1) };
}

export function youthSchedule(loan, years, youthRate, youthYears) {
  const pay = monthlyPayment(loan, youthRate, years);
  const r = youthRate / 12, k = youthYears * 12;
  const remaining = loan * (1 + r) ** k - pay * (((1 + r) ** k - 1) / r);
  return { during: Math.trunc(pay), after: Math.trunc(monthlyPayment(remaining, P.market_mortgage_rate, years - youthYears)) };
}

// ---------- 政策資格 ----------
export function rentSubsidy(p, city, rent = null, legal = null, district = null) {
  const R = DATA.rent.rules, res = { program: "300億租金補貼", status: OK, reasons: [], missing: [], figures: {}, demo: [] };
  let fail = false;
  if (p.age < R.min_age) { fail = true; res.reasons.push(`未滿${R.min_age}歲`); }
  if (p.ownsHouse) { fail = true; res.reasons.push("家庭成員名下有自有住宅"); } else res.reasons.push("家庭成員無自有住宅");
  const caps = DATA.rent.monthly_income_cap_per_person, cap3 = city ? caps[city] : null;
  if (!cap3) res.missing.push("租屋所在縣市的所得門檻");
  else {
    const mult = marriageOrChild(p) ? R.income_multiple_marriage_child : R.income_multiple_general;
    const cap = cap3 / R.income_multiple_general * mult, per = hhIncome(p) / Math.max(1, p.householdSize);
    res.figures.cap = Math.trunc(cap); res.figures.perPerson = Math.trunc(per);
    if (per > cap) { fail = true; res.reasons.push(`家庭每人每月平均所得${fmt(per)}元，高於門檻${fmt(cap)}元`); }
    else res.reasons.push(`家庭每人每月平均所得${fmt(per)}元，低於門檻${fmt(cap)}元${marriageOrChild(p) ? "（婚育家庭放寬為3.5倍）" : ""}`);
  }
  if (legal === false) { fail = true; res.reasons.push("承租的不是合法住宅（頂樓加蓋、違建不能補貼）"); }
  else if (legal === null) res.missing.push("承租的房子是否為合法住宅（頂樓加蓋不行）");
  const BA = DATA.rent.base_amount_monthly, remote = district && BA.remote?.districts.includes(district);
  const T = remote ? BA.remote.tiers : city ? BA.tiers?.[city] : null, M = DATA.rent.multipliers;
  if (T) {
    // 第三級：單身、未滿40歲、無弱勢身分；第一級需低收／中低收身分（本工具不判斷），其餘第二級
    const single = p.householdSize <= 1 && p.age < 40, tier = single ? 2 : 1, base = T[tier];
    const k = p.minorChildren || 0;
    const mult = Math.max(1, single ? M.single_youth : 1, p.marital === "newlywed" ? M.newlywed : 1,
      k > 0 ? (M.child[Math.min(k, 3) - 1] + Math.max(0, k - 3) * M.child_extra_each) : 1);
    let amt = base * mult; if (rent) amt = Math.min(amt, rent);
    res.figures.amount = Math.trunc(amt); res.figures.base = base; res.figures.mult = mult; res.figures.tier = ["第一級", "第二級", "第三級"][tier];
    res.reasons.push(`${city}${remote ? `（${district}屬非都市地區）` : ""}${res.figures.tier}每月${fmt(base)}元${mult > 1 ? `，加碼${mult}倍` : ""}`);
    if (p.marital === "newlywed") res.demo.push("115年起登記結婚的新婚家庭加碼為1.5倍；新生兒家庭另有加碼100%，以實際租金為上限");
  }
  res.status = fail ? NO : res.missing.length ? MAYBE : OK;
  return res;
}

export function youthLoan(p, loanYears, price = null, city = null) {
  const R = DATA.youth.rules, res = { program: "青安3.0", status: OK, reasons: [], missing: [], figures: {}, demo: [] };
  let fail = false;
  if (p.age >= R.max_age_exclusive) { fail = true; res.reasons.push(`申貸人須未滿${R.max_age_exclusive}歲`); }
  else res.reasons.push(`年齡${p.age}歲，未滿${R.max_age_exclusive}歲`);
  if (p.age + loanYears > R.age_plus_loan_years_max) {
    res.figures.maxYears = R.age_plus_loan_years_max - p.age;
    res.reasons.push(`年齡加貸款年限不得超過80，貸款年限最多${res.figures.maxYears}年`);
  }
  const annual = p.monthlyIncome * 12;
  if (annual > R.max_annual_income_individual) { fail = true; res.reasons.push(`個人年所得${fmt(annual)}元，超過200萬元`); }
  else res.reasons.push(`個人年所得${fmt(annual)}元，未超過200萬元`);
  if (p.ownsHouse) { fail = true; res.reasons.push("名下已有自有住宅"); }
  if (p.usedYouthLoan) { fail = true; res.reasons.push("已核貸過青安，限貸一生一次"); }
  const c = R.loan_caps;
  res.figures.loanCap = p.minorChildren > 0 ? c.with_minor_child : p.marital === "newlywed" ? c.newlywed_within_2y : c.base;
  if (city) {
    const cap = R.price_caps[city] ?? R.price_caps._default; res.figures.priceCap = cap;
    if (price !== null) {
      if (price > cap) { fail = true; res.reasons.push(`總價${wan(price)}，超過${city}上限${wan(cap)}`); }
      else res.reasons.push(`總價${wan(price)}，未超過${city}上限${wan(cap)}`);
    }
  } else res.missing.push("購屋縣市");
  res.figures.rate = R.subsidized_rate; res.figures.years = R.subsidy_years;
  res.status = fail ? NO : res.missing.length ? MAYBE : OK;
  return res;
}

// ---------- 社區修繕 ----------
export function repair(age, households, fund, committee, elevator, city, horizon = 10) {
  const E = DATA.repair.estimates, V = DATA.repair.verified_rules; households = Math.max(1, households);
  const o = { level: "低", items: [], total: 0, subsidy: 0, self: 0, fund, gap: 0, monthly: 0, subsidies: [], notes: [] };
  for (const it of E.items) {
    if (it.only_if_no_elevator && elevator) continue;
    if (age + horizon >= it.from_age) {
      const cost = it.per_household * households;
      o.items.push({ name: it.name, cost, due: age >= it.from_age ? "已到期" : `約${it.from_age - age}年後` }); o.total += cost;
    }
  }
  let eligible = false;
  if (age >= V.old_house_extension_min_age) { o.subsidies.push("老宅延壽計畫（屋齡30年以上，先到先審）"); eligible = true; }
  if (city === "臺北市" && age >= 20) { o.subsidies.push("臺北市整建維護／外牆安全整新（策略地區最高補助90%）"); eligible = true; }
  if (city === "新北市" && age >= 15) { o.subsidies.push("新北市整建維護（立面、耐震每案最高1,500萬，電梯最高340萬）"); eligible = true; }
  o.subsidy = eligible ? Math.trunc(o.total * E.subsidy_ratio_assumption) : 0;
  o.self = o.total - o.subsidy; o.gap = Math.max(0, o.self - fund);
  o.monthly = round(o.gap / households / (horizon * 12), -1);
  if (!committee) o.notes.push("沒有管委會：申請補助要先成立管委會或推派管理負責人。");
  if (o.items.length && !E.verified) o.notes.push("修繕費為粗估、補助以五成估算，實際依估價與審查為準。");
  const per = o.gap / households;
  if (per >= 100000 || (!committee && age >= 30)) o.level = "高"; else if (per >= 30000) o.level = "中";
  return o;
}

// ---------- 物件 ----------
function fairness(L) {
  const row = ctx.district(L.district), ping = +L.ping || 0;
  if (!row || ping <= 0) return ["無法比較", null];
  const band = P.fair_price_band;
  const ratio = L.kind === "rent" ? L.rent / (row.rent_per_ping * ping) : L.price / (row.price_per_ping_wan * 10000 * ping);
  return [ratio > 1 + band ? "偏高" : ratio < 1 - band ? "偏低" : "合理", round(ratio, 2)];
}

export function checkListing(L, p, a = assess(p)) {
  const c = { listing: L, flags: [], reasons: [], score: 0 };
  const city = L.city || ctx.cityOf(L.district);
  [c.fairness, c.ratio] = fairness(L);
  c.commute = L.district ? ctx.commute(L.district, p.workDistrict) : null;
  const rooftop = !!+L.rooftop_addition;
  if (L.kind === "rent") {
    c.cost = +L.rent;
    c.subsidy = rentSubsidy(p, city, c.cost, !rooftop, L.district);
    const amt = c.subsidy.status !== NO ? c.subsidy.figures.amount : null;
    c.afterSubsidy = amt ? c.cost - amt : c.cost;
    if (rooftop) c.flags.push("頂樓加蓋：不能申請租補，也要留意安全與漏水");
  } else {
    const price = +L.price, loan = Math.max(0, Math.min(price * P.max_ltv, price - a.downAvail));
    c.cost = Math.trunc(monthlyPayment(loan, a.stress, a.loanYears)) + p.monthlyDebt;
    c.youth = youthLoan(p, a.loanYears, price, city);
    const need = price * P.down_payment_ratio;
    if (a.downAvail < need) c.flags.push(`頭期款還差${wan(need - a.downAvail)}（已保留${wan(a.emergencyFund)}緊急預備金）`);
    c.repair = repair(+L.age || 0, +L.households || 1, +L.community_fund || 0, !!+L.has_committee, !!+L.elevator, city);
    if (c.repair.level !== "低") c.flags.push(`社區修繕風險${c.repair.level}：10年內每戶可能多分攤約${(c.repair.gap / Math.max(1, +L.households || 1) / 1e4).toFixed(1)}萬`);
  }
  c.costRatio = a.income ? c.cost / a.income : 1;
  c.affordable = c.costRatio <= P.safe_housing_cost_ratio + 1e-9;
  if (!c.affordable) c.flags.push(`居住支出占收入${pct(c.costRatio)}，超過安心線${pct(P.safe_housing_cost_ratio)}`);
  if (c.fairness === "偏高") c.flags.push(`開價比${L.district}行情高約${pct(c.ratio - 1)}`);
  return c;
}

function scoreListing(c, p) {
  const eff = c.afterSubsidy ?? c.cost;
  let s = 40 * Math.max(0, 1 - eff / Math.max(1, P.safe_housing_cost_ratio * hhIncome(p)));
  if (c.ratio) s += 25 * Math.max(0, Math.min(1, 1.3 - c.ratio) / 0.5);
  if (c.commute !== null) s += 20 * Math.max(0, 1 - c.commute / Math.max(1, p.maxCommute));
  if (c.subsidy && c.subsidy.status !== NO) s += 15;
  if (c.repair && c.repair.level === "高") s -= 15;
  if (+c.listing.rooftop_addition) s -= 30;
  c.score = round(s, 1);
  if (c.afterSubsidy !== undefined && c.afterSubsidy < c.cost) c.reasons.push(`申請租補後每月實付約${fmt(c.afterSubsidy)}元`);
  c.reasons.push(`居住支出占收入${pct(c.costRatio)}`);
  if (c.fairness !== "無法比較") c.reasons.push(`價格${c.fairness}（行情的${pct(c.ratio)}）`);
  if (c.commute !== null) c.reasons.push(`到${p.workDistrict}約${c.commute}分鐘`);
}

export function recommend(p, kind = "rent", top = 5, a = assess(p)) {
  const out = [];
  for (const L of DATA.listings.filter((x) => x.kind === kind)) {
    const c = checkListing(L, p, a);
    if (!c.affordable || (c.commute !== null && c.commute > p.maxCommute)) continue;
    scoreListing(c, p); out.push(c);
  }
  return out.sort((x, y) => y.score - x.score).slice(0, top);
}

const NUM = "([\\d,]+(?:\\.\\d+)?)";
const num = (s) => parseFloat(s.replace(/,/g, ""));
export function parseListing(text) {
  const t = text.replace(/　/g, " "), out = { source: "使用者貼上" };
  for (const d of ctx.districts) if (t.includes(d)) { out.district = d; break; }
  let m;
  if ((m = t.match(new RegExp("(總價|售價|開價)[^\\d]{0,6}" + NUM + "\\s*萬")))) { out.kind = "sale"; out.price = Math.trunc(num(m[2]) * 10000); }
  else if ((m = t.match(new RegExp("(月租|租金|租)[^\\d]{0,6}" + NUM + "\\s*(萬)?")))) { out.kind = "rent"; out.rent = Math.trunc(num(m[2]) * (m[3] ? 10000 : 1)); }
  if ((m = t.match(new RegExp(NUM + "\\s*坪")))) out.ping = num(m[1]);
  if ((m = t.match(new RegExp("屋齡[^\\d]{0,4}" + NUM)))) out.age = Math.trunc(num(m[1]));
  if ((m = t.match(/(\d+)\s*戶/))) out.households = +m[1];
  out.rooftop_addition = /頂加|頂樓加蓋|加蓋/.test(t) ? 1 : 0;
  out.elevator = /電梯|大樓|華廈/.test(t) && !/無電梯|沒有電梯/.test(t) ? 1 : 0;
  out.has_committee = /管委會|管理委員會|管理費/.test(t) ? 1 : 0;
  return out;
}

// ---------- 路徑卡 ----------
export function districtsInRange(p, a) {
  return DATA.market.map((r) => ({ ...r, commute: ctx.commute(r.district, p.workDistrict) }))
    .filter((r) => r.commute !== null && r.commute <= p.maxCommute)
    .map((r) => ({ district: r.district, city: r.city, commute: r.commute, rentSuite: r.rent_per_ping * 10,
      rent2: r.rent_per_ping * 25, price2: r.price_per_ping_wan * 10000 * 25, rentOk: r.rent_per_ping * 10 <= a.affordableRent }))
    .sort((x, y) => x.commute - y.commute);
}

export function pathCard(p) {
  let a = assess(p);
  const city = ctx.cityOf(p.workDistrict), area = districtsInRange(p, a);
  const rent = rentSubsidy(p, city, null, null, p.workDistrict);
  let years = a.loanYears;
  const youth = youthLoan(p, years, null, city);
  if (youth.figures.maxYears) { years = youth.figures.maxYears; a = assess(p, years); }
  const cheapest = area.length ? area.reduce((m, x) => (x.price2 < m.price2 ? x : m)) : null;
  const plan = downPaymentPlan(a, cheapest ? cheapest.price2 : a.safePrice);
  const verdict = p.ownsHouse ? "修好自己的家，或當善良房東" : p.age >= 65 ? "安心租屋、在地安老" : p.goal === "rent" ? "穩定租屋" : a.safePrice >= plan.targetPrice && plan.months === 0 ? "可評估購屋" : "先租屋、存頭期款";
  let ys = null;
  if (youth.status !== NO && a.safeLoan > 0) ys = youthSchedule(Math.min(a.safeLoan, youth.figures.loanCap), years, youth.figures.rate, youth.figures.years);
  return { a, city, area, cheapest, rent, youth, ys, plan, verdict, gap: a.safeLoan ? a.bankMaxLoan / a.safeLoan - 1 : 0,
    rentRecs: recommend(p, "rent", 3, a) };
}

export function explain(card) {
  const { a, rent, plan, verdict } = card;
  const L = [`結論：建議「${verdict}」。`,
    `你的居住支出安心上限是每月${fmt(a.affordableRent)}元（收入的${pct(P.safe_housing_cost_ratio)}），照這樣租屋每月約可存${fmt(a.monthlySaving)}元。`];
  if (rent.status !== NO) L.push(`租金補貼${rent.status}${rent.figures.amount ? `，示意金額每月約${fmt(rent.figures.amount)}元` : ""}；記得選合法住宅，頂樓加蓋不能申請。`);
  L.push(`以利率多1個百分點的壓力情境計算，你的安心房貸約${wan(a.safeLoan)}，一般試算的最高可借約${wan(a.bankMaxLoan)}，我們建議以前者為準。`);
  if (plan.years) L.push(`通勤範圍內最便宜的2房行情約${wan(plan.targetPrice)}，依目前存款速度約需${plan.years}年存到頭期款。`);
  return L;
}

// ---------- 安心養成 ----------
export const LEVELS = [[0, 1, "租得穩星・見習隊員", "先把每月居住支出控制在安心線內"], [40, 2, "存得下星・領航員", "存滿6個月生活費的緊急預備金"],
  [60, 3, "燃料星・儲能官", "每月固定存下收入的兩成"], [75, 4, "頭期款星・探勘隊長", "頭期款進度過半，開始用物件健檢看房"],
  [90, 5, "買得起星・登陸候選人", "在安心額度內評估購屋或長期租屋，下一站成家星"]];
const clip = (x) => Math.max(0, Math.min(1, x));

export function game(p) {
  const a = assess(p), income = Math.max(1, a.income), safe = P.safe_housing_cost_ratio;
  const rent = p.currentRent ?? a.affordableRent, rr = (rent + p.monthlyDebt) / income;
  const saving = income - a.livingCost - p.monthlyDebt - rent, sr = saving / income, cover = p.savings / Math.max(1, a.emergencyFund);
  const sub = rentSubsidy(p, ctx.cityOf(p.workDistrict), rent, true, p.workDistrict), subAmt = sub.status !== NO ? sub.figures.amount || 0 : 0;
  const area = districtsInRange(p, a), target = area.length ? Math.min(...area.map((x) => x.price2)) : a.safePrice;
  const need = target * P.down_payment_ratio + a.emergencyFund, dp = p.savings / Math.max(1, need);
  const parts = [
    { name: "居住支出在安心線內", pts: 30 * clip((0.5 - rr) / (0.5 - safe)), full: 30, note: `居住支出加既有貸款占收入${pct(rr)}（安心線${pct(safe)}）` },
    { name: "緊急預備金", pts: 20 * clip(cover), full: 20, note: `存款可支應${(p.savings / Math.max(1, a.livingCost)).toFixed(1)}個月生活費（目標6個月）` },
    { name: "每月儲蓄", pts: 20 * clip(sr / 0.2), full: 20, note: `每月可存${fmt(saving)}元，儲蓄率${pct(sr)}（目標20%）` },
    { name: "頭期款進度", pts: 15 * clip(dp), full: 15, note: `已存${wan(p.savings)}，目標${wan(need)}（${pct(clip(dp))}）` },
    { name: "用好政策資源", pts: sub.status === NO || p.claimedSubsidy ? 15 : 0, full: 15,
      note: p.claimedSubsidy ? "已申請租金補貼" : sub.status === NO ? "目前不符合租補資格，這項給滿分" : `可能符合租補，示意每月${fmt(subAmt)}元還沒申請` },
  ];
  const score = Math.round(parts.reduce((s, x) => s + x.pts, 0));
  let lv = LEVELS[0], next = null;
  LEVELS.forEach((row, i) => { if (score >= row[0]) { lv = row; next = LEVELS[i + 1] ? LEVELS[i + 1][0] : null; } });
  const quests = [];
  if (p.currentRent !== null && rr > safe) quests.push({ id: "rent", name: `找月租${fmt(income * safe - p.monthlyDebt)}元以內的房子`, gain: Math.round(30 - parts[0].pts), how: "看「物件推薦」裡符合安心線的物件" });
  if (sub.status !== NO && !p.claimedSubsidy) quests.push({ id: "claim", name: "申請300億租金補貼", gain: 15, how: `線上申請，示意每月可省${fmt(subAmt)}元` });
  if (!p.autoSaving && saving > 0) quests.push({ id: "auto", name: "設定發薪日自動轉存", gain: 0, how: `每月自動存${fmt(saving * 0.8)}元，先存再花` });
  if (cover < 1) quests.push({ id: "ef", name: "存滿緊急預備金", gain: Math.round(20 - parts[1].pts), how: `還差${fmt(a.emergencyFund - p.savings)}元` });
  if (sr < 0.2 && saving > 0) quests.push({ id: "sr", name: "儲蓄率拉到20%", gain: Math.round(20 - parts[2].pts), how: `每月再多存${fmt(income * 0.2 - saving)}元` });
  const badges = [
    { name: "安心線守門員", got: rr <= safe, desc: "居住支出在收入30%以內", icon: "◆" },
    { name: "防震存款", got: cover >= 1, desc: "存滿6個月生活費", icon: "▲" },
    { name: "先存再花", got: p.autoSaving, desc: "設定發薪日自動轉存", icon: "●" },
    { name: "政策達人", got: p.claimedSubsidy, desc: "申請租金補貼", icon: "✦" },
    { name: "頭期款半程", got: dp >= 0.5, desc: "頭期款進度過半", icon: "◐" },
    { name: "不被最高額度誘惑", got: false, desc: "在安心煞車選擇建議額度", icon: "☀" },
  ];
  return { score, level: lv[1], title: lv[2], goal: lv[3], next, parts, quests, badges, dp: clip(dp), cover: clip(cover), rr };
}

export const EVENTS = [
  { key: "rent_up", name: "房東漲租10%", kind: "逆風" }, { key: "raise", name: "加薪5%", kind: "順風" },
  { key: "emergency", name: "機車壞了、看牙醫：意外支出5萬", kind: "逆風" }, { key: "jobless", name: "換工作空窗3個月", kind: "逆風" },
  { key: "married", name: "結婚了！家庭收入變兩份", kind: "人生大事" }, { key: "baby", name: "迎接新生兒", kind: "人生大事" },
  { key: "rate_up", name: "央行升息，房貸利率+1個百分點", kind: "逆風" },
];

export function applyEvent(p, key) {
  const a = assess(p), rent = p.currentRent ?? a.affordableRent, q = { ...p };
  switch (key) {
    case "rent_up": q.currentRent = Math.trunc(rent * 1.1); return [q, `月租從${fmt(rent)}元變成${fmt(q.currentRent)}元。`];
    case "raise": q.monthlyIncome = Math.trunc(p.monthlyIncome * 1.05); q.householdIncome = Math.trunc(hhIncome(p) * 1.05); return [q, "收入增加5%，記得把多的部分先存起來。"];
    case "emergency": q.savings = Math.max(0, p.savings - 50000); return [q, "存款少了5萬。有緊急預備金的人，這張卡只是小擦傷。"];
    case "jobless": { const cost = 3 * (a.livingCost + rent + p.monthlyDebt); q.savings = Math.max(0, p.savings - cost); return [q, `3個月沒有收入，動用存款${fmt(cost)}元。`]; }
    case "married": q.marital = "newlywed"; q.householdSize = p.householdSize + 1; q.householdIncome = hhIncome(p) + p.monthlyIncome; q.livingCost = Math.trunc(a.livingCost * 1.6);
      return [q, "家庭收入變兩份、生活費也增加；租補有新婚加碼，青安額度上限提高到1,200萬。"];
    case "baby": q.minorChildren = p.minorChildren + 1; q.householdSize = p.householdSize + 1; q.livingCost = Math.trunc(a.livingCost * 1.3);
      return [q, "生活費增加；租補每多一胎加碼五成，青安額度上限提高到1,500萬。"];
    default: return [q, "照最高可借買房的人月付會明顯增加；照安心額度的人，本來就算進這個情境。"];
  }
}

// ---------- 格式 ----------
export const fmt = (x) => Math.round(x).toLocaleString("zh-TW");
export const wan = (x) => `${Math.round(x / 1e4).toLocaleString("zh-TW")}萬`;
export const pct = (x) => `${Math.round(x * 100)}%`;
