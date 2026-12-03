// 北北基桃61個行政區：行情（實價登錄）、模擬物件、社會住宅清單、行政區界SVG與示意座標
import fs from "fs";
import * as topo from "topojson-client";
const { DATA } = await import("/home/claude/hn-web/data.js?" + Date.now());
const LVR = JSON.parse(fs.readFileSync("/home/claude/lvr/lvr_market.json", "utf8"));

const COUNTY = { A: "臺北市", F: "新北市", H: "桃園市", C: "基隆市" };
const KEELUNG_DUP = new Set(["中正區", "中山區", "信義區"]);
const keyOf = (county, name) => (county === "基隆市" && KEELUNG_DUP.has(name) ? "基隆" + name : name);

const t = JSON.parse(fs.readFileSync("package/towns-10t.json", "utf8"));
const fc = topo.feature(t, t.objects.towns);
const feats = fc.features.filter((f) => COUNTY[f.properties.COUNTYID])
  .map((f) => { const county = COUNTY[f.properties.COUNTYID]; return { name: keyOf(county, f.properties.TOWNNAME), label: f.properties.TOWNNAME, county, geom: f.geometry }; });
console.log("districts", feats.length, Object.entries(feats.reduce((m, f) => ((m[f.county] = (m[f.county] || 0) + 1), m), {})));

// ---------- 行情 ----------
const M2P = 3.305785;
// 買賣：平均單價（元／平方公尺）、筆數；租賃：平均月租、平均登記面積（平方公尺）、筆數
const SALE = {
  南港區: [202293.38, 134], 大同區: [220544.27, 122],
  樹林區: [106536.96, 219], 金山區: [49961.61, 46], 貢寮區: [36524.25, 12], 泰山區: [105876.5, 103], 雙溪區: [31100, 1], 鶯歌區: [83922.48, 120],
  萬里區: [42197.85, 47], 深坑區: [89734.57, 70], 坪林區: [50422, 1], 三芝區: [47178.62, 103], 淡水區: [92332.4, 546], 蘆洲區: [140711.94, 297],
  瑞芳區: [41695.6, 68], 八里區: [80006.47, 59], 五股區: [102304.72, 121], 林口區: [111135.66, 98], 平溪區: [56198, 1], 石門區: [31251.17, 6], 三峽區: [108740.87, 175],
  龜山區: [89765.0, 325], 新屋區: [70542.78, 106], 八德區: [78684.46, 307], 觀音區: [69880.26, 286], 楊梅區: [60126.29, 401], 大園區: [82808.34, 135], 桃園區: [89892.96, 621],
  蘆竹區: [91618.62, 198], 大溪區: [60783.7, 138], 復興區: [26110.33, 3], 龍潭區: [68628.48, 275], 中壢區: [88159.81, 817], 平鎮區: [74353.23, 396],
  安樂區: [57475.59, 305], 基隆中正區: [55948.24, 198], 基隆信義區: [57913.63, 164], 七堵區: [63585.83, 101], 基隆中山區: [52181.07, 75], 暖暖區: [50360.1, 92], 仁愛區: [72444.38, 84],
};
const RENT = {
  五股區: [18006.27, 103.156, 559], 三芝區: [8349.95, 68.31, 224], 淡水區: [15346.2, 84.865, 2837], 烏來區: [7850, 30.52, 2], 蘆洲區: [21697.0, 94.957, 830],
  八里區: [15900.07, 107.657, 275], 瑞芳區: [11103.28, 98.263, 61], 林口區: [22630.76, 106.748, 264], 樹林區: [18359.28, 96.859, 576], 深坑區: [17938.14, 102.867, 44],
  石碇區: [13000, 95.0, 1], 貢寮區: [9000, 120.92, 1], 萬里區: [8141.66, 60.115, 83], 三峽區: [14956.27, 86.957, 697], 泰山區: [18155.43, 91.746, 393],
  雙溪區: [5000, 78.4, 1], 金山區: [10559.26, 89.679, 27], 鶯歌區: [15615.09, 99.116, 336],
  南港區: [24232.13, 71.023, 339], 大同區: [30627.03, 63.936, 496],
  龍潭區: [12271.84, 83.56, 585], 平鎮區: [14465.46, 98.728, 1479], 中壢區: [12712.67, 73.836, 3980], 八德區: [15559.78, 106.947, 1642], 觀音區: [11765.75, 76.587, 268],
  新屋區: [13511.94, 126.211, 36], 龜山區: [15199.99, 85.721, 1223], 大溪區: [11664.94, 87.645, 362], 桃園區: [16688.25, 96.279, 5182], 楊梅區: [12989.67, 98.671, 1156],
  大園區: [15891.66, 89.323, 542], 蘆竹區: [15300.12, 80.71, 1250],
  安樂區: [12122.91, 91.23, 450], 基隆中正區: [11206.18, 81.686, 503], 仁愛區: [11872.06, 75.482, 134], 暖暖區: [11643.74, 94.789, 197], 基隆信義區: [11697.82, 87.495, 235],
  基隆中山區: [10452.2, 78.183, 119], 七堵區: [13627.08, 92.501, 142],
};
const rentPP = (k) => { const [r, a] = RENT[k]; return r / (a / M2P); };
// 沒有成交或租賃紀錄的區，以鄰近區推估並標示
const SALE_EST = { 石碇區: [(SALE.深坑區[0] + SALE.坪林區[0]) / 2, "以深坑、坪林平均推估"], 烏來區: [SALE.坪林區[0] * 1.1, "以坪林等山區行情推估"] };
const RENT_EST = { 坪林區: [rentPP("石碇區"), "以石碇推估"], 平溪區: [(rentPP("瑞芳區") + rentPP("雙溪區")) / 2, "以瑞芳、雙溪平均推估"], 石門區: [rentPP("三芝區"), "以三芝推估"], 復興區: [rentPP("大溪區") * 0.8, "以大溪的8成推估"] };

const market = [];
for (const f of feats) {
  const old = DATA.market.find((m) => m.district === f.name);
  if (old && LVR.districts[f.name]) { market.push({ ...old, label: f.label }); continue; }
  const r = { city: f.county, district: f.name, label: f.label, source: "實價登錄" }, notes = [];
  if (SALE[f.name]) { r.price_per_ping_wan = +(SALE[f.name][0] * M2P / 10000).toFixed(1); r.sale_n = SALE[f.name][1]; }
  else { r.price_per_ping_wan = +(SALE_EST[f.name][0] * M2P / 10000).toFixed(1); r.sale_n = 0; notes.push("房價" + SALE_EST[f.name][1]); }
  if (RENT[f.name]) { r.rent_per_ping = Math.round(rentPP(f.name) / 10) * 10; r.avg_rent = Math.round(RENT[f.name][0] / 100) * 100; r.rent_n = RENT[f.name][2]; }
  else { r.rent_per_ping = Math.round(RENT_EST[f.name][0] / 10) * 10; r.avg_rent = Math.round(r.rent_per_ping * 25 / 100) * 100; r.rent_n = 0; notes.push("租金" + RENT_EST[f.name][1]); }
  if (notes.length) { r.estimated = true; r.note = notes.join("；"); }
  if ((r.sale_n && r.sale_n <= 6) || (r.rent_n && r.rent_n <= 6)) { r.lowN = true; r.note = [r.note, "成交或租賃筆數少於7筆，僅供參考"].filter(Boolean).join("；"); }
  market.push(r);
}
const missing = feats.filter((f) => !market.find((m) => m.district === f.name));
if (missing.length) throw new Error("missing " + missing.map((m) => m.name));
console.log("market", market.length, "estimated", market.filter((m) => m.estimated).map((m) => m.district), "lowN", market.filter((m) => m.lowN).map((m) => m.district));

// ---------- 模擬物件（新增的區每區一筆租屋，成交量足的區加一筆買賣）----------
let seed = 20261203; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const listings = DATA.listings.filter((l) => !l.id.startsWith("N"));
const covered = new Set(listings.map((l) => l.district));
let n = 1;
const TAGS = ["近公車站", "採光好", "有陽台", "安靜巷弄", "近市場", "近學校", "邊間", "可開伙"];
for (const m of market) {
  if (covered.has(m.district)) continue;
  const room = pick(["套房", "套房", "2房", "2房", "3房"]), ping = room === "套房" ? 9 + Math.floor(rnd() * 6) : room === "2房" ? 18 + Math.floor(rnd() * 8) : 26 + Math.floor(rnd() * 10);
  const age = 3 + Math.floor(rnd() * 42), elevator = age < 25 || rnd() > 0.5 ? 1 : 0, hh = elevator ? 40 + Math.floor(rnd() * 160) : 8 + Math.floor(rnd() * 16);
  const base = { city: m.city, district: m.district, room_type: room, ping, age, rooftop_addition: 0, elevator, households: hh, has_committee: elevator ? 1 : 0, community_fund: elevator ? Math.round(hh * (2000 + rnd() * 9000) / 10000) * 10000 : 0, source: "模擬" };
  const lab = m.label || m.district;
  listings.push({ id: "N" + String(n++).padStart(3, "0"), kind: "rent", title: `【模擬】${m.city.slice(0, 2)}${lab}${room}・${pick(TAGS)}`, ...base, rent: Math.max(4000, Math.round(m.rent_per_ping * ping * (0.88 + rnd() * 0.24) / 500) * 500), price: 0 });
  if (m.sale_n >= 30) {
    const p2 = 20 + Math.floor(rnd() * 14);
    listings.push({ id: "N" + String(n++).padStart(3, "0"), kind: "sale", title: `【模擬】${m.city.slice(0, 2)}${lab}2房・${pick(TAGS)}`, ...base, room_type: p2 > 28 ? "3房" : "2房", ping: p2, age: 2 + Math.floor(rnd() * 35), rent: 0, price: Math.round(m.price_per_ping_wan * 10000 * p2 * (0.9 + rnd() * 0.2) / 100000) * 100000 });
  }
}
console.log("listings", listings.length);

// ---------- 社會住宅 ----------
const SH = [];
const add = (city, district, name, units, status, operator, extra = {}) => SH.push({ id: "S" + String(SH.length + 1).padStart(3, "0"), city, district, name, units, status, operator, ...extra });
// 臺北市：都發局「臺北市社會住宅戶數概況」（113年底公告出租戶數），另加114年青銀換居公告的華榮、經貿
const TP = [["大龍峒", "大同區", 110], ["行天宮站", "中山區", 30], ["敦煌", "中山區", 3, { approx: true }], ["萬隆站", "文山區", 41], ["景文", "文山區", 42], ["永平", "文山區", 51],
  ["興隆D1區", "文山區", 272, { address: "文山區木柵路二段2巷" }], ["健康", "松山區", 507, { address: "松山區健康路285、323號" }], ["興隆D2區", "文山區", 510, { address: "文山區木柵路二段138巷33號" }],
  ["洲美", "北投區", 144], ["新興", "中山區", 37, { address: "中山區林森北路（舊新興市場樓上）" }], ["青年1區", "萬華區", 273, { address: "萬華區青年路186、188號" }],
  ["東明", "南港區", 700, { address: "南港區南港路二段60巷16號" }], ["木柵", "文山區", 119], ["大橋頭", "大同區", 47], ["金龍", "內湖區", 8], ["明倫", "大同區", 380], ["瑞光", "內湖區", 389],
  ["中南", "南港區", 119, { address: "南港區舊莊街一段3巷3弄" }], ["新奇岩", "北投區", 288, { address: "北投區磺港路269、271號" }], ["小彎", "南港區", 341, { address: "南港區向陽路248、250號" }],
  ["斯文", "大同區", 138], ["行善", "內湖區", 526, { address: "內湖區行善路266號" }], ["廣慈1區", "信義區", 522], ["廣慈2區", "信義區", 522], ["福星", "萬華區", 255], ["莒光", "萬華區", 201],
  ["舊宗", "內湖區", 97, { address: "內湖區舊宗路一段185號" }], ["和興水岸", "文山區", 174], ["華榮", "士林區", 118, { address: "士林區華聲街17號" }], ["經貿", "南港區", 118]];
for (const [nm, d, u, ex = {}] of TP) add("臺北市", d, nm + "社會住宅", u, "營運中", "臺北市政府", ex);
add("臺北市", "萬華區", "萬華安居", null, "營運中", "國家住都中心");
// 新北市：城鄉局「青年社會住宅歷年累積興建完工戶數統計分析（113年度）」＋中央社宅
const NT = [["三峽北大", "三峽區", 28, "營運中"], ["三峽國光一期", "三峽區", 241, "營運中"], ["三峽國光二期", "三峽區", 921, "興建中"], ["土城員和", "土城區", 534, "營運中"],
  ["土城大安", "土城區", 88, "營運中"], ["土城永和", "土城區", 66, "營運中"], ["板橋府中", "板橋區", 72, "營運中"], ["板橋江翠", "板橋區", 130, "即將完工"], ["新店央北", "新店區", 1022, "營運中"],
  ["新店民安", "新店區", 194, "營運中"], ["永和秀朗", "永和區", 36, "營運中"], ["永和中正橋", "永和區", 70, "營運中"], ["中和安邦", "中和區", 632, "興建中"], ["泰山中山", "泰山區", 210, "興建中"],
  ["蘆洲光華", "蘆洲區", 460, "規劃中"], ["三重三重段", "三重區", 440, "規劃中"], ["淡水海天", "淡水區", 88, "規劃中"], ["土城員和2號", "土城區", 135, "預計115年招租"]];
for (const [nm, d, u, st] of NT) add("新北市", d, nm + "社會住宅", u, st, "新北市政府");
add("新北市", "林口區", "林口世大運社宅", 3408, "營運中", "國家住都中心");
add("新北市", "三重區", "五谷好室A", null, "營運中", "國家住都中心");
// 桃園市：桃園市政府開放資料「社會住宅一覽」（資料集149652）
const tyRows = fs.readFileSync("./scripts/taoyuan_social_housing.csv", "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
for (const [no, nm, u, d, , op] of tyRows) add("桃園市", d, nm, u ? +u : null, +no <= 11 ? "營運中" : nm.includes("龍岡好室") ? "營運中" : "推動中", op.trim());
// 基隆市：中央社宅
add("基隆市", "七堵區", "光明安居", 449, "興建中（預計2027年8月完工）", "國家住都中心", { address: "七堵區明德一路與光明路口" });

// 各縣市社宅申請資格（115年度）
const socialRules = {
  "臺北市": { famYear: 1780000, perMonth: 72604, verified: true, residency: "設籍臺北市，或在臺北市就學、就業", note: "臺北市自辦社宅保留部分戶數給在地行政區設籍或就學就業者", where: "臺北市安心樂租網", url: "https://www.rent.gov.taipei" },
  "新北市": { famYear: 1450000, perMonth: 62125, verified: true, residency: "設籍新北市，或在新北市就學、就業", note: "保留至少4成給弱勢、2成給婚育家庭（依各案公告）", where: "安居好室入口網", url: "https://www.hurc.org.tw" },
  "桃園市": { famYear: 1350000, perMonth: 56270, verified: true, residency: "設籍桃園市，或在桃園市就學、就業", note: "依各案招租公告", where: "桃園市住宅發展處", url: "https://www.tycg.gov.tw" },
  "基隆市": { famYear: null, perMonth: 54303, verified: false, residency: "設籍基隆市，或在基隆市就學、就業", note: "基隆市尚無營運中的社宅，光明安居由國家住都中心招租，正式門檻以屆時公告為準；此處每人每月所得以臺灣省最低生活費3.5倍粗估", where: "國家住都中心安居好室", url: "https://www.hurc.org.tw" },
  common: { noHouse: "本人、配偶與戶籍內直系親屬在北北基桃都沒有自有住宅", age: "年滿18歲", tenure: "一般戶租期合計最長6年，弱勢戶最長12年", lottery: "符合資格後抽籤決定序位", weak: "依住宅法，社宅至少提供4成給經濟或社會弱勢" },
};
const socialMeta = {
  sources: [
    { title: "臺北市都發局：臺北市社會住宅戶數概況（113年底）", url: "https://udd.gov.taipei/assets/7Z27p5PPMaJ9Bwh1XTALnx/attachs/10890-90-03(年報)臺北市社會住宅戶數概況.pdf" },
    { title: "臺北市都發局：114年度青銀換居計畫基地介紹（華榮、新奇岩、興隆D2）", url: "https://udd.gov.taipei/assets/2eH2CDWD8tN9GwbLg8kYho/attachs/附件1_114年度青銀換居計畫基地介紹.pdf" },
    { title: "新北市城鄉局：青年社會住宅歷年累積興建完工戶數統計分析（113年度）", url: "https://www.planning.ntpc.gov.tw/userfiles/1090400/files/(11307)%E6%9C%AC%E5%B8%82%E9%9D%92%E5%B9%B4%E7%A4%BE%E6%9C%83%E4%BD%8F%E5%AE%85%E6%AD%B7%E5%B9%B4%E7%B4%AF%E7%A9%8D%E8%88%88%E5%BB%BA%E5%AE%8C%E5%B7%A5%E6%88%B6%E6%95%B8%E7%B5%B1%E8%A8%88%E5%88%86%E6%9E%90(113%E5%B9%B4%E5%BA%A6).pdf" },
    { title: "桃園市政府開放資料：桃園市社會住宅一覽（政府資料開放平臺149652）", url: "https://data.gov.tw/dataset/149652" },
    { title: "工商時報：基隆光明安居449戶，預計2027年8月完工", url: "https://www.ctee.com.tw/news/20250618701261-431401" },
  ],
  note: "位置以所在行政區示意，不是實際地址；招租時間與戶數以各市政府、國家住都中心公告為準。桃園市開放資料未區分完工與興建，前11案標為營運中，其餘標為推動中。",
};

// ---------- 補貼標準 ----------
const rent = DATA.rent;
rent.monthly_income_cap_per_person = { verified: true, basis: "115年度三百億元中央擴大租金補貼：家庭成員每人每月平均所得門檻（一般家庭為最低生活費3倍）。婚育家庭放寬為3.5倍。", "臺北市": 61137, "新北市": 50700, "桃園市": 50304, "基隆市": 46545 };
rent.base_amount_monthly.tiers = { "臺北市": [8000, 5000, 3000], "新北市": [5000, 4000, 2400], "桃園市": [5000, 4000, 2400], "基隆市": [3600, 3200, 2000] };
rent.base_amount_monthly.remote = { tiers: [3600, 3200, 2000], districts: ["三芝區", "平溪區", "石門區", "石碇區", "坪林區", "金山區", "烏來區", "貢寮區", "瑞芳區", "萬里區", "雙溪區"], note: "新北市非都市地區11區適用較低級距" };
rent.base_amount_monthly.basis = "115年度三百億元中央擴大租金補貼每月補貼金額表：臺北市、新北市都市地區、桃園市、基隆市與新北市非都市地區分級。";

// ---------- 輸出 data.js ----------
DATA.market = market; DATA.listings = listings; DATA.socialHousing = SH; DATA.socialRules = socialRules; DATA.socialMeta = socialMeta;
DATA.marketMeta = { ...LVR.meta, coverage: "臺北市12區、新北市29區、桃園市13區、基隆市7區，共61區", method: LVR.meta.method + "原18區之外的43區，買賣含透天厝；沒有紀錄的區以鄰近區推估並標示「推估」，筆數少於7筆的區標示「樣本少」。", hubsNote: "通勤時間：原有18區到5個工作地點為人工示意值，其餘以行政區中心直線距離粗估（以示意值校準：10公里內每公里2.8分鐘、10至20公里1.8分鐘、20公里以上1.0分鐘，偏遠山區另加15分鐘）" };
DATA.remoteDistricts = [...rent.base_amount_monthly.remote.districts, "復興區"];
fs.writeFileSync("/home/claude/hn-web/data.js", "// 行情：內政部實價登錄（見 DATA.marketMeta）；物件為模擬資料；社宅清單見 DATA.socialMeta\nexport const DATA = " + JSON.stringify(DATA) + ";\n");
console.log("social housing", SH.length, "units", SH.reduce((s, x) => s + (x.units || 0), 0));

// ---------- 行政區界與示意座標 ----------
const polys = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);
let [x0, y0, x1, y1] = [999, 999, -999, -999];
for (const f of feats) for (const p of polys(f.geom)) for (const [x, y] of p[0]) { if (x < 121.0 || x > 122.1 || y < 24.4 || y > 25.4) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
const padX = (x1 - x0) * 0.02, padY = (y1 - y0) * 0.02; x0 -= padX; x1 += padX; y0 -= padY; y1 += padY;
const k = Math.cos(24.9 * Math.PI / 180), W = 1000, H = Math.round(W * (y1 - y0) / ((x1 - x0) * k));
const P = ([x, y]) => [((x - x0) * k) / ((x1 - x0) * k) * W, (y1 - y) / (y1 - y0) * H];
function dp(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts.at(-1)]; let idx = 0, md = 0;
  for (let i = 1; i < pts.length - 1; i++) { const [x, y] = pts[i], dx = b[0] - a[0], dy = b[1] - a[1]; const d = Math.abs(dy * x - dx * y + b[0] * a[1] - b[1] * a[0]) / (Math.hypot(dx, dy) || 1); if (d > md) { md = d; idx = i; } }
  if (md <= eps) return [a, b];
  return dp(pts.slice(0, idx + 1), eps).slice(0, -1).concat(dp(pts.slice(idx), eps));
}
const dpRing = (r, eps) => { const m = Math.floor(r.length / 2); return dp(r.slice(0, m + 1), eps).slice(0, -1).concat(dp(r.slice(m), eps)); };
const inBox = (rings) => rings.some((r) => r.some(([x, y]) => x > x0 && x < x1 && y > y0 && y < y1));
function inside([px, py], ring) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c; } return c; }
const area = (r) => Math.abs(r.reduce((s, [x, y], i) => { const [x2, y2] = r[(i + 1) % r.length]; return s + x * y2 - x2 * y; }, 0) / 2);
const out = [];
for (const f of feats) {
  const ps = polys(f.geom).filter((p) => inBox(p)); if (!ps.length) continue;
  const rings = ps.map((p) => dpRing(p[0].map(P), 0.6)).filter((r) => r.length > 3 && area(r) > 0.5);
  if (!rings.length) continue;
  const d = rings.map((r) => "M" + r.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L") + "Z").join("");
  const main = rings.reduce((m, r) => (area(r) > area(m) ? r : m));
  let cx = main.reduce((s, p) => s + p[0], 0) / main.length, cy = main.reduce((s, p) => s + p[1], 0) / main.length;
  if (!inside([cx, cy], main)) { let best = null; for (let gx = 0; gx < W; gx += 2) for (let gy = 0; gy < H; gy += 2) if (inside([gx, gy], main)) { const dd = (gx - cx) ** 2 + (gy - cy) ** 2; if (!best || dd < best[2]) best = [gx, gy, dd]; } if (best) [cx, cy] = best; }
  out.push({ name: f.name, label: f.label, county: f.county, d, cx: +cx.toFixed(1), cy: +cy.toFixed(1), used: true, a: Math.round(area(main)), ring: main });
}
const pos = {};
function place(id, district, sd, rad) {
  const D = out.find((o) => o.name === district); if (!D) throw new Error("no district " + district + " for " + id);
  seed = (Math.imul(sd, 2654435761) >>> 0) % 2147483646 + 1; rnd(); rnd(); rnd(); const R = Math.min(rad, Math.sqrt(D.a) * 0.45);
  for (let tries = 0; tries < 600; tries++) {
    const x = D.cx + (rnd() - 0.5) * 2 * R, y = D.cy + (rnd() - 0.5) * 2 * R;
    if (inside([x, y], D.ring) && Math.hypot(x - D.cx, y - D.cy) > Math.min(6, R * 0.3)) { pos[id] = [+x.toFixed(1), +y.toFixed(1)]; return; }
  }
  pos[id] = [D.cx + 2, D.cy + 2];
}
for (const L of listings) place(L.id, L.district, 1000 + parseInt(L.id.slice(1)) * 97 + (L.id[0] === "N" ? 5000 : 0), 22);
for (const S of SH) place(S.id, S.district, 9000 + parseInt(S.id.slice(1)) * 131, 18);
const kmPerUnit = ((x1 - x0) * k * 111.32) / W;
const geo = { W, H, bbox: [x0, y0, x1, y1].map((v) => +v.toFixed(6)), kmPerUnit: +kmPerUnit.toFixed(5), districts: out.map(({ ring, a, ...o }) => o), pos, source: "內政部行政區界（taiwan-atlas，MIT授權）" };
fs.writeFileSync("/home/claude/hn-web/geo.js", "// 北北基桃61區行政區界SVG路徑（內政部1:1萬行政區界經taiwan-atlas轉換、簡化）、模擬物件與社宅的示意座標\nexport const GEO = " + JSON.stringify(geo) + ";\n");
console.log("W,H", W, H, "geo districts", out.length, "bytes", fs.statSync("/home/claude/hn-web/geo.js").size, "placed", Object.keys(pos).length, "km/unit", kmPerUnit.toFixed(4));
