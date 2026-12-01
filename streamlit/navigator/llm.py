"""LLM層：只負責「白話說明」與「物件文字解析」，資格與金額一律由規則引擎算好再交給它。

設定環境變數即可改用Amazon Bedrock（Converse API）：
  BEDROCK_MODEL_ID=<黑客松環境中已啟用的模型ID>
  AWS_REGION=us-east-1
沒有設定或呼叫失敗時，自動退回範本文字，Demo不會中斷。
"""
from __future__ import annotations

import json
import os
import re

SYSTEM_PROMPT = """你是銀行的「居住安心導航」助理，用繁體中文與台灣用語回答。
規則：
1. 只能使用使用者訊息裡提供的數字與結論，不可以自己新增、估算或修改任何數字。
2. 不承諾核貸、不推銷產品；資格以主管機關公告與銀行審核為準。
3. 如果資料標示為「示意值」或「模擬」，要提醒使用者。
4. 語氣像可靠的朋友：先講結論，再講原因，最後給一到三個下一步。全文不超過200字。
5. 不使用破折號，改用冒號。"""

PARSE_PROMPT = """從下面的物件文字抓出欄位，只輸出JSON，不要其他文字。
欄位：kind（rent或sale）、district（行政區，例如「板橋區」）、rent（月租元，整數）、price（總價元，整數）、
ping（坪數）、age（屋齡）、households（戶數）、room_type、rooftop_addition（頂樓加蓋1或0）、elevator（1或0）、
has_committee（有管委會1或0）。抓不到的欄位不要輸出。"""


class Assistant:
    def __init__(self) -> None:
        self.model_id = os.getenv("BEDROCK_MODEL_ID", "").strip()
        self.region = os.getenv("AWS_REGION", "us-east-1")
        self._client = None
        self.last_error: str | None = None

    @property
    def online(self) -> bool:
        return bool(self.model_id)

    def _call(self, system: str, user: str, max_tokens: int = 600) -> str | None:
        if not self.online:
            return None
        try:
            if self._client is None:
                import boto3
                self._client = boto3.client("bedrock-runtime", region_name=self.region)
            resp = self._client.converse(
                modelId=self.model_id,
                system=[{"text": system}],
                messages=[{"role": "user", "content": [{"text": user}]}],
                inferenceConfig={"maxTokens": max_tokens, "temperature": 0.2},
            )
            return resp["output"]["message"]["content"][0]["text"].strip()
        except Exception as e:  # 網路、權限、模型未啟用都退回範本
            self.last_error = f"{type(e).__name__}: {e}"
            return None

    # ---------- 路徑卡白話說明 ----------
    def explain(self, facts: dict) -> tuple[str, str]:
        """回傳（說明文字, 來源：bedrock或範本）。"""
        text = self._call(SYSTEM_PROMPT, "請根據以下試算結果，寫給使用者的白話說明：\n" +
                          json.dumps(facts, ensure_ascii=False, indent=1))
        if text:
            return text, "bedrock"
        return template_explain(facts), "範本"

    def answer(self, question: str, facts: dict) -> tuple[str, str]:
        text = self._call(SYSTEM_PROMPT, f"試算結果：\n{json.dumps(facts, ensure_ascii=False)}\n\n使用者問：{question}")
        if text:
            return text, "bedrock"
        return ("目前是離線模式，沒有接上語言模型。想試「明年結婚」「換工作地點」這類情境，"
                "請直接在左側調整條件，路徑卡會即時重算。"), "範本"

    # ---------- 物件文字解析 ----------
    def parse_listing(self, text: str, districts: list[str], fallback) -> tuple[dict, str]:
        raw = self._call(PARSE_PROMPT, text, max_tokens=300)
        if raw:
            m = re.search(r"\{.*\}", raw, re.S)
            if m:
                try:
                    data = json.loads(m.group(0))
                    if data.get("district") not in districts:
                        data.pop("district", None)
                    base = fallback(text, districts)
                    base.update({k: v for k, v in data.items() if v not in (None, "")})
                    return base, "bedrock"
                except json.JSONDecodeError:
                    pass
        return fallback(text, districts), "規則解析"


def template_explain(f: dict) -> str:
    """沒有LLM時的說明範本，只重組已算好的數字。"""
    lines = [f"結論：建議「{f['verdict']}」。"]
    lines.append(f"你的居住支出安心上限是每月{f['affordable_rent']:,}元（收入的{f['safe_ratio']:.0%}），"
                 f"照這樣租屋，每月約可存{f['monthly_saving']:,}元。")
    if f.get("rent_subsidy_status") != "不符合":
        amt = f.get("rent_subsidy_amount")
        lines.append(f"租金補貼{f['rent_subsidy_status']}" + (f"，示意金額每月約{amt:,}元" if amt else "") +
                     "；記得選合法住宅，頂樓加蓋不能申請。")
    lines.append(f"買房方面，以利率多1個百分點的壓力情境計算，你的安心房貸約{f['safe_loan']/1e4:,.0f}萬元，"
                 f"一般試算的最高可借約{f['bank_max_loan']/1e4:,.0f}萬元，我們建議以前者為準。")
    if f.get("plan_years") is not None and f["plan_years"] > 0:
        lines.append(f"通勤範圍內最便宜的2房行情約{f['target_price']/1e4:,.0f}萬元，依目前存款速度約需{f['plan_years']}年存到頭期款。")
    lines.append("下一步：申請租補、登記社宅、開立頭期款目標帳戶。")
    if f.get("demo_values"):
        lines.append("（部分金額為示意值，正式使用前會依主管機關公告更新。）")
    return "\n".join(lines)


def facts_from_card(card: dict, params: dict) -> dict:
    """路徑卡裡交給LLM的事實，刻意只挑已算好的欄位。"""
    a = card["assessment"]
    rs = card["rent_subsidy"]
    return {
        "verdict": card["verdict"],
        "safe_ratio": params["safe_housing_cost_ratio"],
        "affordable_rent": a["affordable_rent"],
        "monthly_saving": a["monthly_saving_if_renting"],
        "safe_loan": a["safe_loan"],
        "safe_price": a["safe_price"],
        "buy_now_price": a["buy_now_price"],
        "bank_max_loan": a["bank_max_loan"],
        "rent_subsidy_status": rs["status"],
        "rent_subsidy_amount": rs["figures"].get("amount_monthly"),
        "rent_subsidy_reasons": rs["reasons"],
        "youth_status": card["youth"]["status"],
        "youth_reasons": card["youth"]["reasons"],
        "target_price": card["plan"]["target_price"],
        "plan_years": card["plan"]["years"],
        "demo_values": rs["demo_values"] + ["行政區行情為示意值"],
    }
