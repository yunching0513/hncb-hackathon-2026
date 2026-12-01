"""使用者自填資料。MVP只用自填與模擬資料，不處理真實個資。"""
from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class Profile:
    name: str = "使用者"
    age: int = 28
    monthly_income: int = 50000            # 本人月收入（稅前）
    household_monthly_income: int | None = None  # 家庭月收入；未填時等於本人
    household_size: int = 1
    marital: str = "single"                 # single / newlywed（結婚2年內）/ married
    minor_children: int = 0
    expecting_child: bool = False
    savings: int = 400000
    monthly_debt: int = 0                   # 每月既有貸款或分期
    living_cost: int | None = None          # 每月房租以外的生活費；未填用預設值
    owns_house: bool = False                # 本人、配偶及未成年子女是否有自有住宅
    used_youth_loan_before: bool = False
    work_district: str = "中山區"
    max_commute: int = 40                   # 可接受單程通勤分鐘
    goal: str = "undecided"                 # rent / buy / undecided
    preferred_room: list[str] = field(default_factory=list)
    current_rent: int | None = None          # 目前月租；未填時以安心上限估算
    claimed_rent_subsidy: bool = False       # 是否已申請租金補貼
    auto_saving: bool = False                # 是否已設定發薪日自動轉存

    @property
    def household_income(self) -> int:
        return self.household_monthly_income or self.monthly_income

    @property
    def annual_income(self) -> int:
        return self.monthly_income * 12

    @property
    def marriage_or_child(self) -> bool:
        return self.marital == "newlywed" or self.minor_children > 0 or self.expecting_child
