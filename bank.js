// 補給艦：銀行可以怎麼一起改變居住系統
// 參賽團隊對華南銀行的「概念提案」，不是華南銀行現有產品或官方立場；利率減碼等數字為示意。

export const LEVERS = [
  { id: 1, name: "社會責任授信", line: "讓資金流向可負擔住宅" },
  { id: 2, name: "永續績效連結", line: "把人本空間與綠建築寫進利率" },
  { id: 3, name: "信託", line: "解開老屋更新與高齡居住的僵局" },
  { id: 4, name: "公股治理", line: "用揭露和示範案帶動整個系統" },
];

const S = {
  exempt: { title: "中央社：金管會說明不動產放款天條豁免範圍（含社宅、都更放款）", url: "https://cna.com.tw/news/afe/202408160244.aspx" },
  youth: { title: "經濟日報：新青安2025年9月起不計入銀行法第72條之2", url: "https://money.udn.com/money/story/5613/8983513" },
  cbc: { title: "中央銀行理監事會後參考資料（公股銀行72條之2比率）", url: "https://www.cbc.gov.tw/dl-217691-7f2f7d9b3c324016a89bdfe8501b50ae.html" },
  green: { title: "聯合報：綠色投融資規模突破5.3兆元", url: "https://udn.com/news/story/7239/9618621" },
  trust: { title: "經濟日報：華南銀行獲安養照護、都更危老信託創新獎", url: "https://money.udn.com/money/story/5613/9224352" },
  renewal: { title: "工商時報：華南銀行都更、危老放款居公股銀行前段", url: "https://www.ctee.com.tw/news/20220830700939-431201" },
  icma: { title: "ICMA Social Bond Principles（可負擔住宅為合格類別）", url: "https://www.icmagroup.org/sustainable-finance/the-principles-guidelines-and-handbooks/social-bond-principles-sbp/" },
};

export const IDEAS = [
  {
    id: "socialLoan", lever: 1, name: "社宅與合作住宅專案融資", who: "社宅營運機構、住宅合作社、非營利組織",
    what: "針對只租不售的社宅、地上權社宅、合作住宅與共居空間，提供長期、低利的專案授信。",
    bank: "金管會函釋把社宅與都更放款排除在銀行法第72條之2的30%上限之外，這類授信不占用房貸額度；國際社會債券原則也把可負擔住宅列為合格類別，可計入社會面永續授信成績。",
    you: "社宅蓋得越多，抽中的機會越高，租金也更穩。",
    sources: [S.exempt, S.icma],
  },
  {
    id: "landlordKit", lever: 1, name: "公益出租人修繕週轉金＋租金履約保證信託", who: "把空屋交給包租代管的房東、二房東業者",
    what: "房東把房子交給社宅包租代管前，常需要先整修；提供修繕週轉金貸款，並用信託保障每月租金按時入帳。",
    bank: "以租金收入為還款來源、金額小而分散，又能把空屋帶進合法租賃市場。",
    you: "更多房東願意走包租代管，你就更容易租到有合法租約、能申請租金補貼的房子。",
    sources: [],
  },
  {
    id: "sll", lever: 2, name: "人本空間永續績效連結貸款（SLL）", who: "建商、都更實施者、聯貸案",
    what: "審核土建融、聯貸或公辦都更融資時，把綠建築標章、無障礙、退縮人行道與騎樓順平、大眾運輸導向的低車位配比、公共開放空間列為績效指標，達標就減碼。",
    bank: "永續績效連結授信已是國內綠色投融資的主力之一，延伸到不動產開發，可以讓授信條件直接改善街道品質。",
    you: "新社區更好走、更安全，買到的房子也更節能。",
    sources: [S.green],
  },
  {
    id: "greenMortgage", lever: 2, name: "綠色房貸與老屋節能修繕貸款", who: "購屋者、老公寓屋主",
    what: "買綠建築，或幫老公寓做外牆隔熱、增設無障礙電梯的個人戶，享有房貸或修繕貸款減碼。",
    bank: "把資金從追逐新成屋，導向改善既有住宅，同時累積綠色授信。",
    you: "同樣的預算買到更省電的房子，或用低利把老家修到能住一輩子。",
    sources: [S.green],
  },
  {
    id: "trustRenewal", lever: 3, name: "安養信託＋都更一條龍", who: "參與都更的長者住戶與家屬",
    what: "長者最怕重建期間無處可去、資產被侵占。銀行當公正第三方，結合安養信託與都更融資，保障重建期間的租金補貼、醫療支出與分回房屋的產權。",
    bank: "華南銀行在安養照護信託與都更危老信託都已有得獎實績，都更、危老放款也居公股銀行前段，可以把兩種專業接起來。",
    you: "家裡長輩更願意點頭參與都更，老公寓才有機會換成有電梯的安全住宅。",
    sources: [S.trust, S.renewal],
  },
  {
    id: "selfRenewal", lever: 3, name: "自主更新與整建維護融資", who: "社區管委會",
    what: "協助管委會以自主更新或整建維護（外牆拉皮、結構補強、增設電梯）申請貸款，配合公共基金專戶管理。",
    bank: "以社區公共基金與政府補助為還款來源，減少對大型建商合建的依賴。",
    you: "不用等建商，社區就能自己把房子修好。",
    sources: [S.exempt],
  },
  {
    id: "disclosure", lever: 4, name: "居住授信結構揭露", who: "股東、主管機關、公民團體",
    what: "定期揭露不動產授信中，流向首購自住與社宅的比例，以及流向多屋投資與豪宅土建融的比例。",
    bank: "公股銀行配合政策房貸，72條之2比率常高於同業；把自住、社宅授信和投資型授信分開揭露，能說明資金用在哪裡。",
    you: "銀行的房貸資源更優先留給自住的人。",
    sources: [S.cbc, S.youth],
  },
  {
    id: "pilot", lever: 4, name: "產官學示範案", who: "地方政府、規劃學者、非營利組織",
    what: "先在單一基地做出有穩定現金流、符合銀行法規、又兼顧可負擔的財務模型，由公股銀行擔任主辦行試點，跑通後再複製。",
    bank: "銀行最怕當第一個踩雷的案例；示範案把風險和規則先講清楚，降低後續案件的審查成本。",
    you: "成功的模式可以複製到更多城市，讓好房子不再是少數人的機會。",
    sources: [],
  },
];

// 人本SLL試算（示意）：每達成一項指標減碼0.05個百分點，最多0.25個百分點
export const SLL_KPI = [
  ["green", "綠建築標章"], ["access", "無障礙與通用設計"], ["walk", "退縮人行道、騎樓順平"],
  ["tod", "大眾運輸導向（低車位配比）"], ["open", "留設公共開放空間"],
];
export function sllCalc(amountYi, kpis) {
  const n = SLL_KPI.filter(([k]) => kpis[k]).length, bp = Math.min(25, n * 5);
  return { n, bp, yearly: Math.round(amountYi * 1e8 * bp / 10000) };
}

// 和這位使用者有關的提案（附一句個人化說明）
export function forUser(p, a) {
  if (p.ownsHouse) return [
    ["selfRenewal", "你有自己的房子：外牆、結構、電梯可以走整建維護融資，不用等建商。"],
    ["landlordKit", "空房交給包租代管當公益出租人，修繕週轉金和租金信託讓出租更安心。"],
    ["trustRenewal", "擔心都更期間的住處和產權，可以用安養信託加都更一條龍。"],
  ];
  const out = [];
  const renting = p.goal !== "buy" || p.currentRent;
  if (renting) out.push(["landlordKit", "你在租屋：房東若願意交給包租代管，你更容易拿到合法租約與租金補貼。"]);
  out.push(["socialLoan", `社宅供給越多，你在${p.workDistrict}附近抽中社宅的機會越高。`]);
  if (a && a.safeLoan > 0) {
    const save = Math.round(a.safeLoan * 0.001 / 100) * 100;
    out.push(["greenMortgage", `以你的安心貸款額度約${Math.round(a.safeLoan / 10000)}萬元計，若買綠建築享減碼0.1個百分點（示意），第一年約少付${save.toLocaleString("zh-TW")}元利息。`]);
  }
  if (p.goal === "buy") out.sort((x, y) => (y[0] === "greenMortgage") - (x[0] === "greenMortgage"));
  return out;
}

// 本案的ESG與社會共融價值（對照App裡已有的功能）
export const ESG = [
  { k: "E", name: "環境", what: "綠色房貸、老屋節能修繕、人本空間SLL（綠建築、低車位）", value: "資金導向既有住宅改善與低碳街區" },
  { k: "S", name: "社會共融", what: "北北基桃61區、115處社宅資格、9項政策比對、白話對話、物件健檢", value: "把青年、租屋族、婚育家庭與偏遠地區居民接回來" },
  { k: "G", name: "治理", what: "減速推進器、規則引擎加可解釋AI、資料附來源、不上傳個資", value: "負責任授信、降低違約風險、資訊透明" },
];
