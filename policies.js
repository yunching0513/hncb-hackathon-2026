// 政府住房政策規則庫（2026-12-02查證）。
// 規則引擎只做確定性判斷；金額與門檻都附來源，未查證的值標 verified:false。
import * as E from "./engine.js";

const { fmt, wan, OK, MAYBE, NO } = E;

// 115年度住宅補貼與社宅所得、財產標準（家庭年所得、每人每月所得）
const STD = {
  "臺北市": { famYear: 1780000, perMonth: 72604, minLiving: 20744 },
  "新北市": { famYear: 1450000, perMonth: 62125, minLiving: 17750 },
  "桃園市": { famYear: 1350000, perMonth: 56270, minLiving: 17186 },
  // 基隆市：住宅補貼年所得門檻未查到，社宅每人每月以臺灣省最低生活費15,515元的3.5倍粗估
  "基隆市": { famYear: null, perMonth: 54303, minLiving: 15515, unverified: true },
};

export const POLICIES = [
  {
    id: "rent300", name: "300億元中央擴大租金補貼", short: "租金補貼", agency: "內政部國土管理署", level: "中央", stage: "租屋",
    period: "115年1月1日至12月31日，隨到隨辦（75萬戶額滿提早截止）",
    summary: "無自有住宅、所得在門檻內的租屋家庭，每月補貼2,000至8,000元，婚育家庭加碼。115年起只補貼合法住宅，頂樓加蓋、違建不受理新申請。",
    how: "線上申請為主，也可郵寄或臨櫃；需租約、存摺封面。",
    sources: [
      { title: "新北市城鄉局：115年度租金補貼申請書（金額表）", url: "https://www.planning.ntpc.gov.tw/userfiles/1090400/files/115%E5%B9%B4%E5%BA%A6%E7%A7%9F%E9%87%91%E8%A3%9C%E8%B2%BC%E7%94%B3%E8%AB%8B%E6%9B%B8.pdf" },
      { title: "TVBS：2026租屋補助懶人包（合法住宅新制）", url: "https://news.tvbs.com.tw/life/3063226" },
    ],
  },
  {
    id: "social", name: "社會住宅（北北基桃）", short: "社會住宅", agency: "臺北市都發局、新北市城鄉局、桃園市住宅發展處、國家住都中心", level: "地方", stage: "租屋",
    period: "各案分別公告招租，抽籤決定序位；公辦社宅租期3年，合計最長6年（弱勢可延至12年）",
    summary: "只租不售、租金低於市價。須在該市設籍、就學或就業，家庭成員在北北基桃都沒有房子，並符合所得與財產標準。",
    how: "臺北市看安心樂租網，新北市與中央社宅（含基隆光明安居）看「安居好室」，桃園市看市府住宅發展處公告。找房地圖上的社宅圖層列出各市的社宅位置。",
    sources: [
      { title: "遠見：115年度各縣市社會住宅申請資格", url: "https://www.gvm.com.tw/article/132246" },
      { title: "內政部：中央社宅2026年第3季招租（申請條件表）", url: "https://www.moi.gov.tw/News_Content.aspx?n=2&s=340279" },
    ],
  },
  {
    id: "lease", name: "社會住宅包租代管（第5期）", short: "包租代管", agency: "內政部國土管理署、國家住都中心", level: "中央", stage: "租屋",
    period: "114年10月1日起第5期，隨到隨辦",
    summary: "由租賃住宅服務業者媒合、簽約並管理，房客可同時申請租金補貼；押金不得超過2個月租金。第5期納入青年婚育租屋協助專案。",
    how: "向參與計畫的租屋服務業者或縣市受理窗口申請。",
    sources: [
      { title: "臺北市：包租代管民眾承租住宅申請書（115年版）", url: "https://leasing-and-management.udd.gov.taipei/attachments/A05-社會住宅包租代管計畫民眾承租住宅申請書(修1150101).pdf" },
      { title: "旺得富：包租代管第5期與青年婚育租屋協助專案", url: "https://wantrich.chinatimes.com/news/20250923900581-420501" },
    ],
  },
  {
    id: "rentTax", name: "房屋租金支出特別扣除額", short: "房租抵稅", agency: "財政部", level: "中央", stage: "租屋",
    period: "每年5月綜合所得稅申報",
    summary: "租屋自住且申報戶在國內無自有房屋，租金扣掉政府租屋補助後，每戶每年最高扣除18萬元；不必和標準扣除額二選一。適用稅率20%以上者不適用。",
    how: "報稅時附租賃契約與付款證明，不需要房東同意。",
    sources: [
      { title: "今周刊：2026租金支出特別扣除額18萬", url: "https://www.businesstoday.com.tw/article/category/183022/post/202604280018/" },
      { title: "旺得富：國稅局提醒排富規定", url: "https://wantrich.chinatimes.com/news/20260423900668-420501" },
    ],
  },
  {
    id: "youth3", name: "青年安心成家購屋優惠貸款3.0", short: "青安3.0", agency: "財政部、內政部住宅基金、8家公股銀行", level: "中央", stage: "買房",
    period: "2026年8月1日至2029年7月31日",
    summary: "未滿50歲、個人年所得200萬元以下、本人配偶及未成年子女無自有住宅。最高貸8成，額度1,000萬元（新婚1,200萬、育兒1,500萬），前3年優惠利率約1.775%，之後每年退場半碼。一生限貸一次。",
    how: "向8家公股銀行申辦。",
    sources: [
      { title: "商業周刊：青安3.0完整規定表", url: "https://www.businessweekly.com.tw/business/blog/3022044" },
      { title: "天下：青安3.0總整理", url: "https://www.cw.com.tw/article/5142027" },
    ],
  },
  {
    id: "buyInterest", name: "自購住宅貸款利息補貼（整合住宅補貼資源實施方案）", short: "購屋利息補貼", agency: "內政部國土管理署", level: "中央", stage: "買房",
    period: "每年約8至9月受理（115年度已截止，116年度請留意公告）",
    summary: "無自有住宅或2年內購屋並已貸款的家庭，所得、財產低於標準者，可申請優惠利率的利息補貼。原則上不得同時接受其他政府住宅補貼。",
    how: "內政部住宅補貼線上申請網，或向縣市政府臨櫃、郵寄。",
    sources: [
      { title: "今周刊：115年度自購住宅貸款利息補貼標準表", url: "https://www.businesstoday.com.tw/article/category/183030/post/202609150009/" },
      { title: "全國法規資料庫：自建自購住宅貸款利息及租金補貼辦法", url: "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=D0070205" },
    ],
  },
  {
    id: "repairInterest", name: "修繕住宅貸款利息補貼", short: "修繕利息補貼", agency: "內政部國土管理署", level: "中央", stage: "有房",
    period: "每年約8至9月受理",
    summary: "家庭成員只有一戶、屋齡10年以上的住宅，可申請修繕貸款利息補貼（貸款最高80萬元、最長15年）。與自購利息補貼只能擇一。",
    how: "內政部住宅補貼線上申請網。",
    sources: [
      { title: "全國法規資料庫：修繕住宅貸款利息及簡易修繕住宅費用補貼辦法", url: "https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=D0070206" },
      { title: "自由時報：115年度自購、修繕利息補貼受理", url: "https://news.ltn.com.tw/news/life/breakingnews/5567896" },
    ],
  },
  {
    id: "elevator", name: "老舊公寓增設電梯與整建維護補助（雙北）", short: "整維／電梯補助", agency: "臺北市都市更新處、新北市都市更新處", level: "地方", stage: "有房",
    period: "隨時可向市府申請",
    summary: "臺北市整建維護套餐B（增設電梯）補助工程費50%、上限300萬元，策略地區最高8成、480萬元；新北市免100%同意（50%或區權會決議即可），每案最高補助340萬元，採先出後補。",
    how: "由管委會或住戶選定代表人向市府都更處申請。",
    sources: [
      { title: "鏡週刊：老公寓加裝電梯補助與門檻", url: "https://www.mirrormedia.mg/story/20260402money009" },
      { title: "經濟日報：新北公寓增設電梯快速補助", url: "https://money.udn.com/money/amp/story/5621/9317917" },
    ],
  },
  {
    id: "credit", name: "央行不動產選擇性信用管制", short: "房貸成數管制", agency: "中央銀行", level: "中央", stage: "買房",
    period: "2026年9月18日起",
    summary: "名下無房的第1戶不受成數管制；名下已有房再買第2戶最高7成、無寬限期；第3戶以上、高價住宅最高3成。",
    how: "由承貸銀行依規定核貸。",
    sources: [
      { title: "工商時報：央行信用管制2026/9/18起對照表", url: "https://www.ctee.com.tw/news/20260923701047-430601" },
    ],
  },
];

const cityOf = (p) => E.ctx.cityOf(p.workDistrict) || "臺北市";
const hh = (p) => p.householdIncome || p.monthlyIncome;
const perMonth = (p) => hh(p) / Math.max(1, p.householdSize);
const famYear = (p) => hh(p) * 12;

// 綜所稅邊際稅率（114年度級距，粗估：單身扣除額合計約47萬）
function marginalRate(p) {
  const exempt = 101000 * p.householdSize + (p.householdSize > 1 ? 262000 : 131000) + 218000 * Math.min(2, p.householdSize);
  const net = Math.max(0, famYear(p) - exempt);
  return net <= 610000 ? 0.05 : net <= 1380000 ? 0.12 : net <= 2770000 ? 0.2 : 0.3;
}

// 依個人條件評估每一項政策
export const SOCIAL_STD = STD;

// 社宅資格（以社宅所在縣市的標準判斷；需在該市設籍或就學就業，財產另審）
export function socialCheck(p, city) {
  const S = STD[city], rs = []; let st = MAYBE;
  if (!S) return { status: MAYBE, reasons: ["此縣市標準未收錄，請看招租公告"] };
  if (p.ownsHouse) { st = NO; rs.push("家庭成員有自有住宅"); }
  if (S.famYear) {
    if (famYear(p) >= S.famYear) { st = NO; rs.push(`家庭年所得約${wan(famYear(p))}，超過${wan(S.famYear)}`); }
    else rs.push(`家庭年所得約${wan(famYear(p))}，低於${wan(S.famYear)}`);
  }
  if (perMonth(p) > S.perMonth) { st = NO; rs.push(`每人每月所得${fmt(perMonth(p))}元，超過${fmt(S.perMonth)}元${S.unverified ? "（粗估門檻）" : ""}`); }
  else rs.push(`每人每月所得${fmt(perMonth(p))}元，在${fmt(S.perMonth)}元以內${S.unverified ? "（粗估門檻）" : ""}`);
  const wc = cityOf(p);
  rs.push(p.retired ? (wc === city ? `你住在${p.workDistrict}，設籍${city}即符合` : `你住在${wc}，需設籍${city}`) : wc === city ? `你在${p.workDistrict}工作，符合在${city}就業` : `你在${wc}工作，需在${city}設籍或就學、就業`);
  if (p.age >= 65) rs.push("65歲以上屬住宅法的優先照顧對象，社宅有保留戶");
  if (wc !== city && st !== NO) st = MAYBE;
  if (st !== NO) rs.push("財產（不動產、動產）也要在標準內，符合後抽籤");
  return { status: st, reasons: rs };
}


export function evaluate(p, card) {
  const city = cityOf(p), S = STD[city], out = [];
  const add = (id, status, headline, reasons = [], value = 0) => out.push({ ...POLICIES.find((x) => x.id === id), status, headline, reasons, value });

  // 租金補貼：直接用引擎結果
  const r = card.rent;
  add("rent300", p.ownsHouse ? NO : r.status, r.figures.amount ? `每月約${fmt(r.figures.amount)}元，一年約${fmt(r.figures.amount * 12)}元` : "依條件判斷", r.reasons, (r.figures.amount || 0) * 12);

  // 社會住宅
  {
    const rs = []; let st = OK;
    if (p.ownsHouse) { st = NO; rs.push("家庭成員有自有住宅"); }
    if (!S.famYear) rs.push(`${city}家庭年所得門檻以招租公告為準`);
    else if (famYear(p) >= S.famYear) { st = NO; rs.push(`家庭年所得約${wan(famYear(p))}，超過${city}門檻${wan(S.famYear)}`); }
    else rs.push(`家庭年所得約${wan(famYear(p))}，低於${city}門檻${wan(S.famYear)}`);
    if (perMonth(p) > S.perMonth) { st = NO; rs.push(`每人每月所得${fmt(perMonth(p))}元，超過${fmt(S.perMonth)}元${S.unverified ? "（粗估門檻）" : ""}`); }
    rs.push(`在${p.workDistrict}工作，符合在${city}就業的條件`);
    if (st === OK) st = MAYBE, rs.push("還要看財產（不動產、動產）是否在標準內，且需抽籤");
    add("social", st, st === NO ? "目前不符合" : "可以登記抽籤，租金通常低於市價", rs);
  }

  // 包租代管：所得門檻同租金補貼
  add("lease", p.ownsHouse ? NO : r.status === NO ? NO : MAYBE, r.status === NO ? "所得門檻同租金補貼，目前不符合" : "可請業者媒合，並一起申請租金補貼",
    ["所得與無自有住宅條件同300億租金補貼", "押金不得超過2個月租金"]);

  // 房租抵稅
  {
    const rent = p.currentRent || card.a.affordableRent, sub = (r.figures.amount || 0) * 12;
    const ded = Math.max(0, Math.min(180000, rent * 12 - sub)), rate = marginalRate(p);
    const st = p.ownsHouse || !rent ? NO : rate >= 0.2 ? NO : OK;
    add("rentTax", st, st === NO ? (rate >= 0.2 ? "適用稅率20%以上，不適用" : "沒有租屋或有自有房屋") : `可扣除約${fmt(ded)}元，粗估少繳${fmt(ded * rate)}元稅`,
      [`年租金約${fmt(rent * 12)}元，扣掉租金補貼${fmt(sub)}元`, `粗估適用稅率${rate * 100}%`], st === OK ? ded * rate : 0);
  }

  // 青安3.0
  {
    const y = card.youth, buy = p.goal !== "rent";
    add("youth3", y.status, y.status === NO ? "目前不符合" : `可貸上限${wan(y.figures.loanCap)}，前3年利率約1.775%`, y.reasons.slice(0, 3));
    if (!buy) out.at(-1).status = out.at(-1).status === NO ? NO : MAYBE;
  }

  // 自購住宅貸款利息補貼
  {
    const st = p.ownsHouse ? NO : S.famYear && famYear(p) >= S.famYear ? NO : MAYBE;
    add("buyInterest", st, st === NO ? "所得或住宅條件不符" : "買房後可申請，每年約8至9月受理",
      [S.famYear ? `${city}家庭年所得門檻${wan(S.famYear)}，你約${wan(famYear(p))}` : `${city}門檻以當年度公告為準，你家庭年所得約${wan(famYear(p))}`, "與青安等其他政府住宅補貼原則上不得同時享有，需擇一比較"]);
  }

  // 修繕利息補貼、電梯補助：有房才適用
  add("repairInterest", p.ownsHouse ? MAYBE : NO, p.ownsHouse ? "屋齡10年以上可申請" : "需要有自己的房子", [p.ownsHouse ? "家庭成員只有一戶住宅、屋齡10年以上" : "你目前沒有自有住宅"]);
  add("elevator", p.ownsHouse ? MAYBE : NO, p.ownsHouse ? "社區可一起申請，最高補助約300至340萬元" : "需要是公寓的區分所有權人", ["由管委會或住戶代表申請"]);
  add("credit", p.ownsHouse ? MAYBE : OK, p.ownsHouse ? "再買一戶最高7成、無寬限期" : "第1戶不受成數管制", ["2026年9月18日起規定"]);
  return out;
}

// 依人生階段排序，符合的排前面
export function ranked(p, card) {
  const order = { [OK]: 0, [MAYBE]: 1, [NO]: 2 };
  return evaluate(p, card).sort((a, b) => order[a.status] - order[b.status] || b.value - a.value);
}
