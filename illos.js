// 原創扁平插圖與圖示（Ulm配色：深藍 #24323f、天藍 #5fb4e5、綠 #4cb648、橘 #f39200、黃 #ffdd00）
const D = "#24323f", S = "#5fb4e5", G = "#4cb648", O = "#f39200", Y = "#ffdd00", W = "#fff", L = "#e8f4fc";
const svg = (vb, body, cls = "illo") => `<svg class="${cls}" viewBox="${vb}" aria-hidden="true" fill="none" stroke="${D}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

// ---------- 區塊插圖（160x120） ----------
export const SPOT = {
  // 人生航線：從小屋出發，沿虛線飛向星球
  route: svg("0 0 160 120", `
    <circle cx="128" cy="34" r="20" fill="${Y}"/><path d="M104 40c10-6 38-14 48-10" stroke-width="3"/>
    <circle cx="40" cy="22" r="3" fill="${D}" stroke="none"/><circle cx="82" cy="14" r="2.5" fill="${D}" stroke="none"/><circle cx="150" cy="80" r="2.5" fill="${D}" stroke="none"/>
    <path d="M30 96 C50 60 80 70 104 48" stroke-dasharray="6 7"/>
    <path d="M14 104h36v-18l-18-14-18 14z" fill="${S}"/><rect x="27" y="92" width="10" height="12" fill="${W}"/>
    <g transform="translate(92 50) rotate(-35)"><path d="M0 0c6-14 18-14 24 0v18H0z" fill="${W}"/><circle cx="12" cy="7" r="3.5" fill="${S}"/><path d="M0 18l-6 8h12zM24 18l6 8H18z" fill="${O}"/></g>`),
  // 減速推進器：儀表指針停在安心區
  brake: svg("0 0 160 120", `
    <path d="M24 92a56 56 0 0 1 112 0" stroke-width="16" stroke="${G}"/>
    <path d="M106 44a56 56 0 0 1 30 48" stroke-width="16" stroke="${O}"/>
    <path d="M24 92a56 56 0 0 1 112 0" stroke-width="3"/>
    <path d="M80 92L52 58" stroke-width="6"/><circle cx="80" cy="92" r="9" fill="${D}"/>
    <rect x="58" y="100" width="44" height="14" rx="7" fill="${Y}"/><path d="M68 107h24"/>`),
  // 星圖：摺頁地圖、定位針與小房子
  map: svg("0 0 160 120", `
    <path d="M16 30l40-12 48 12 40-12v74l-40 12-48-12-40 12z" fill="${L}"/><path d="M56 18v74M104 30v74"/>
    <path d="M28 76c14-10 30 6 48-6s30 4 54-10" stroke="${G}" stroke-width="5"/>
    <path d="M80 70c-12-14-18-22-18-32a18 18 0 0 1 36 0c0 10-6 18-18 32z" fill="${O}"/><circle cx="80" cy="38" r="6" fill="${W}"/>
    <path d="M118 62h18v-10l-9-8-9 8z" fill="${S}"/>`),
  // 補給站：太空站平台與補給箱
  doc: svg("0 0 160 120", `
    <circle cx="32" cy="24" r="3" fill="${D}" stroke="none"/><circle cx="140" cy="18" r="2.5" fill="${D}" stroke="none"/>
    <path d="M20 96h120" stroke-width="5"/><path d="M40 96V70h80v26" fill="${L}"/><path d="M80 70V38"/><circle cx="80" cy="32" r="7" fill="${Y}"/>
    <rect x="50" y="76" width="24" height="20" fill="${O}"/><path d="M50 84h24M62 76v20"/>
    <rect x="86" y="80" width="22" height="16" fill="${G}"/><path d="M97 80v16"/>
    <path d="M14 64h20M126 64h20" stroke="${S}" stroke-width="8"/>`),
  // 艦長等級：獎章
  score: svg("0 0 160 120", `
    <path d="M62 14l-10 34M98 14l10 34" stroke="${S}" stroke-width="10"/>
    <circle cx="80" cy="74" r="32" fill="${Y}"/><circle cx="80" cy="74" r="22" fill="${W}"/>
    <path d="M80 60l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z" fill="${O}"/>`),
  // 物件健檢：放大鏡檢查房子
  check: svg("0 0 160 120", `
    <path d="M30 100h56V62L58 40 30 62z" fill="${L}"/><rect x="50" y="78" width="16" height="22" fill="${W}"/>
    <circle cx="104" cy="54" r="26" fill="${W}" stroke-width="6"/><path d="M123 73l20 20" stroke-width="10"/>
    <path d="M92 54l8 8 16-16" stroke="${G}" stroke-width="6"/>`),
  // 社區修繕：鷹架與扳手
  repair: svg("0 0 160 120", `
    <path d="M38 104h64V56L70 32 38 56z" fill="${L}"/><rect x="52" y="64" width="12" height="12" fill="${S}"/><rect x="76" y="64" width="12" height="12" fill="${S}"/>
    <path d="M108 104V40M132 104V40M108 58h24M108 82h24M108 58l24 24" stroke="${O}"/>
    <path d="M18 40l14 14m-4-20a10 10 0 1 0 8 14l14 14" stroke-width="5"/>`),
  // 社宅：公寓大樓
  social: svg("0 0 160 120", `
    <rect x="42" y="24" width="56" height="80" fill="${S}"/><rect x="98" y="50" width="34" height="54" fill="${L}"/>
    ${[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => `<rect x="${50 + c * 16}" y="${32 + r * 16}" width="9" height="9" fill="${W}" stroke-width="2"/>`).join("")).join("")}
    <rect x="62" y="90" width="14" height="14" fill="${W}"/><path d="M20 104h124"/>
    <path d="M118 42c-6-6-14-2-12 6 1 5 12 12 12 12s11-7 12-12c2-8-6-12-12-6z" fill="${O}"/>`),
  // 補給艦：太空船與房子
  bank: svg("0 0 160 120", `
    <circle cx="20" cy="20" r="2.5" fill="${D}" stroke="none"/><circle cx="148" cy="30" r="3" fill="${D}" stroke="none"/>
    <path d="M28 54c20-22 76-22 104 0-28 22-84 22-104 0z" fill="${W}"/><circle cx="104" cy="54" r="9" fill="${S}"/>
    <path d="M28 54l-14-10v20z" fill="${O}"/><path d="M60 54h22"/>
    <path d="M80 70v14" stroke-dasharray="4 5"/><path d="M62 112h36V96L80 84 62 96z" fill="${G}"/>`),
};

// ---------- 小圖示（48x48） ----------
const ico = (body) => svg("0 0 48 48", body, "ico");
export const ICON = {
  key: ico(`<circle cx="16" cy="24" r="9" fill="${Y}"/><path d="M25 24h18M37 24v7M43 24v5"/>`),
  apartment: ico(`<rect x="10" y="8" width="20" height="34" fill="${S}"/><rect x="30" y="20" width="10" height="22" fill="#e8f4fc"/><path d="M15 15h3M22 15h3M15 23h3M22 23h3M15 31h3M22 31h3"/>`),
  handshake: ico(`<path d="M6 22l10-8 8 6 8-6 10 8-12 12-6-5-6 5z" fill="${G}"/>`),
  receipt: ico(`<path d="M12 6h24v36l-4-3-4 3-4-3-4 3-4-3-4 3z" fill="#fff"/><path d="M18 16h12M18 23h12M18 30h7"/>`),
  youth: ico(`<circle cx="18" cy="14" r="6" fill="${Y}"/><path d="M8 40c0-8 4-14 10-14s10 6 10 14"/><path d="M28 40V30l8-6 8 6v10z" fill="${S}"/>`),
  percent: ico(`<circle cx="24" cy="24" r="18" fill="${Y}"/><path d="M16 32l16-16"/><circle cx="17" cy="17" r="3"/><circle cx="31" cy="31" r="3"/>`),
  wrench: ico(`<path d="M14 34l12-12m-2-10a8 8 0 1 0 8 12l10 10-4 4-10-10" fill="${O}"/>`),
  elevator: ico(`<rect x="12" y="6" width="24" height="36" fill="#e8f4fc"/><path d="M24 6v36"/><path d="M17 18l3-4 3 4M25 30l3 4 3-4"/>`),
  shield: ico(`<path d="M24 6l14 6v10c0 10-6 17-14 20-8-3-14-10-14-20V12z" fill="${G}"/><path d="M18 24l5 5 8-9" stroke="#fff"/>`),
  coins: ico(`<ellipse cx="22" cy="32" rx="12" ry="5" fill="${Y}"/><ellipse cx="22" cy="26" rx="12" ry="5" fill="${Y}"/><ellipse cx="26" cy="18" rx="12" ry="5" fill="${Y}"/>`),
  leaf: ico(`<path d="M10 38C10 18 22 8 40 8c0 18-10 30-30 30z" fill="${G}"/><path d="M10 38l18-18"/>`),
  lock: ico(`<rect x="10" y="20" width="28" height="22" rx="4" fill="${S}"/><path d="M16 20v-6a8 8 0 0 1 16 0v6"/><circle cx="24" cy="31" r="3" fill="#fff"/>`),
  chart: ico(`<path d="M8 40h32"/><rect x="12" y="24" width="6" height="16" fill="${S}"/><rect x="22" y="16" width="6" height="24" fill="${G}"/><rect x="32" y="10" width="6" height="30" fill="${O}"/>`),
  flag: ico(`<path d="M12 42V6"/><path d="M12 8h24l-6 8 6 8H12z" fill="${O}"/>`),
  heart: ico(`<path d="M24 40S8 30 8 18a8 8 0 0 1 16-2 8 8 0 0 1 16 2c0 12-16 22-16 22z" fill="${O}"/>`),
  wallet: ico(`<rect x="6" y="14" width="36" height="24" rx="4" fill="${S}"/><path d="M30 26h12v6H30z" fill="#fff"/><path d="M10 14l20-8 4 8"/>`),
  piggy: ico(`<ellipse cx="24" cy="26" rx="16" ry="12" fill="${Y}"/><path d="M18 14l4 4M34 30v8M16 34v4"/><circle cx="32" cy="22" r="1.5" fill="${D}"/><path d="M40 24h4"/>`),
  house: ico(`<path d="M8 42h32V22L24 8 8 22z" fill="${S}"/><rect x="19" y="28" width="10" height="14" fill="#fff"/>`),
};

// 政策與提案對應的圖示
export const POLICY_ICON = { rent300: "key", social: "apartment", lease: "handshake", rentTax: "receipt", youth3: "youth", buyInterest: "percent", repairInterest: "wrench", elevator: "elevator", credit: "shield" };
export const IDEA_ICON = { socialLoan: "apartment", landlordKit: "key", sll: "leaf", greenMortgage: "house", trustRenewal: "lock", selfRenewal: "wrench", disclosure: "chart", pilot: "flag" };
