export interface IndustryZh {
  name: string;
  shortName: string;
  description: string;
}

export const INDUSTRIES_ZH: Record<string, IndustryZh> = {
  macro: {
    name: '宏觀經濟',
    shortName: '宏觀經濟',
    description: '本地生產總值（GDP）、消費物價通脹、港元拆息（HIBOR）、聯繫匯率、企業營商展望及恒生指數。',
  },
  global: {
    name: '環球經濟影響',
    shortName: '環球影響',
    description: '美股與內地股市、美國國債孳息率、跨境匯率（人民幣／日圓）、國際油價、金價及比特幣對香港經濟的外部影響。',
  },
  finance: {
    name: '銀行及資本市場',
    shortName: '金融',
    description: '認可機構客戶存款與貸款、港元貨幣基礎及總結餘、港股總市值、銀行業業務收益、機構數目、薪酬成本及金融股指數。',
  },
  insurance: {
    name: '保險業',
    shortName: '保險',
    description: '保險業季度業務收益、人壽與一般保險淨保費、持牌個人保險代理人數、保險業佔 GDP 比重、機構數目、薪酬及保險股指數。',
  },
  trade_logistics: {
    name: '貿易及物流',
    shortName: '貿易物流',
    description: '整體商品進出口、香港國際機場空運貨量、港口貨櫃吞吐量、進出口及運輸業務收益、機構數目、薪酬及航運物流股。',
  },
  tech_ai: {
    name: '創科、AI 及數據中心',
    shortName: '創科與AI',
    description: 'AI 硬件及半導體轉口貿易（SITC 75+77）及其佔總出口比重、資訊科技服務業務收益、研發開支、機構數目、薪酬及科技股。',
  },
  property: {
    name: '地產及建造',
    shortName: '地產',
    description: '差估署私人住宅樓價及租金指數、甲級寫字樓及商舖售價指數、實質建造工程總值、地產貸款、機構數目、薪酬及地產股。',
  },
  retail: {
    name: '零售及消費',
    shortName: '零售',
    description: '香港零售業總銷貨價值、珠寶鐘錶奢侈品對比超級市場、港人外遊消費外流、零售機構數目、薪酬及零售股。',
  },
  tourism: {
    name: '旅遊及酒店',
    shortName: '旅遊',
    description: '各口岸訪港旅客入境人次、內地與非內地旅客分佈、酒店入住率、住宿業收益、人均消費、機構數目、薪酬及旅遊航空股。',
  },
  fnb: {
    name: '餐飲業',
    shortName: '餐飲',
    description: '食肆總收益及按類別劃分、週末港人北上對比內地旅客南下淨流量、全港 20 個餐飲細分行業機構數目、薪酬及餐飲股。',
  },
  personal_debt: {
    name: '個人債務',
    shortName: '個人債務',
    description: '國際清算銀行住戶債務佔 GDP 比率及償債比率、負資產住宅按揭宗數、新取用按揭、按揭拖欠率及信用卡撇帳壓力。',
  },
  population_labor: {
    name: '人口及勞工',
    shortName: '人口',
    description: '五歲組別人口金字塔（包括／不包括外傭）、2000–2046 人口預測、外傭人數推算、本地勞動人口佔比、出生死亡婚嫁、失業率及生育率。',
  },
  wages_income: {
    name: '薪酬、工資及住戶收入',
    shortName: '薪酬與收入',
    description: '香港企業人工成本壓力對比僱員實質購買力與住戶消費能力，涵蓋住戶人數、性別、年齡、職位及各大行業（支援外傭篩選）。',
  },
};

export interface SeriesZh {
  title: string;
  subtitle: string;
  primaryLabel?: string;
}

export const SERIES_ZH: Record<string, SeriesZh> = {
  // Macro
  macro_real_gdp: {
    title: '實質本地生產總值（GDP）',
    subtitle: '以環比物量計算的季度 GDP（十億港元；數值上升代表經濟擴張）',
  },
  macro_cpi_yoy: {
    title: '綜合消費物價指數 vs. 基本通脹率',
    subtitle: '整體通脹率對比剔除政府一次性紓困措施的基本按年通脹率',
    primaryLabel: '綜合消費物價指數（按年）',
  },
  macro_hibor_1m: {
    title: '1 個月及 3 個月港元拆息 vs. 最優惠利率',
    subtitle: '香港主要銀行同業拆息及按揭基準利率（較低代表融資成本較輕）',
    primaryLabel: '1 個月港元拆息（HIBOR）',
  },
  macro_usdhkd: {
    title: '美元兌港元即期匯率（聯繫匯率區間）',
    subtitle: '金管局 7.75（強方）至 7.85（弱方）兌換保證區間內的月底匯率',
  },
  macro_qbts: {
    title: '大型企業營商展望（業務展望按季統計淨差額）',
    subtitle: '預期下季業務較佳減較差的大型企業百分比淨差額（>0 代表樂觀）',
  },
  macro_hsi: {
    title: '恒生指數（^HSI）',
    subtitle: '香港大市基準股指月底收市點數',
  },

  // Global
  global_us_equities: {
    title: '美股基準：標普 500 vs. 納斯達克 100',
    subtitle: '反映環球風險胃納與 AI 科技週期的美股指數（以 2019 年 = 100 重設基準）',
    primaryLabel: '標普 500（2019=100）',
  },
  global_china_equities: {
    title: '內地股市：滬深 300 vs. 上證綜合指數',
    subtitle: '主導港股南向資金流、新股集資氣氛及內地旅客財富效應的 A 股基準',
    primaryLabel: '滬深 300 指數',
  },
  global_us_treasury: {
    title: '美國國債孳息率：10 年期 vs. 2 年期',
    subtitle: '在聯繫匯率制度下直接牽動港元拆息、按揭成本及地產估值（較低利好信貸）',
    primaryLabel: '美國 10 年期國債孳息率（%）',
  },
  global_fx_cny_jpy: {
    title: '跨境匯率：美元兌人民幣及每百日圓兌港元',
    subtitle: '影響港人北上／赴日外遊消費外流及內地旅客在港消費力的關鍵匯價',
    primaryLabel: '美元兌人民幣（USD/CNY）',
  },
  global_wti_oil: {
    title: 'WTI 原油價格（美元／桶）',
    subtitle: '影響香港航空燃油、航運物流成本、電費燃料費及本地通脹的國際能源指標',
    primaryLabel: 'WTI 原油（美元／桶）',
  },
  global_gold_price: {
    title: '現貨黃金價格（美元／盎司）',
    subtitle: '避險資產指標，直接牽動香港珠寶金飾零售額及利潤表現',
    primaryLabel: '現貨黃金（美元／盎司）',
  },
  global_bitcoin: {
    title: '比特幣價格（BTC/USD）',
    subtitle: '環球數碼資產流動性寒暑表，關聯香港持牌虛擬資產平台及現貨 ETF 生態',
    primaryLabel: '比特幣（美元）',
  },

  // Finance
  finance_deposits_loans: {
    title: '銀行客戶總存款 vs. 總貸款（萬億港元）',
    subtitle: '全港認可機構客戶存款總額對比貸款及墊款總額',
    primaryLabel: '客戶總存款（萬億港元）',
  },
  finance_monetary_base: {
    title: '港元貨幣基礎及銀行體系總結餘',
    subtitle: '由外匯基金十足支持的港元貨幣基礎及銀行同業流動性（十億港元）',
    primaryLabel: '貨幣基礎總額（十億港元）',
  },
  finance_hkex_mktcap: {
    title: '港股總市值（主板及 GEM）',
    subtitle: '香港交易所主板與 GEM 季末總市值（萬億港元，2015 年至今）',
  },
  finance_bri_banking: {
    title: '銀行及非銀行金融業務收益指數',
    subtitle: '政府統計處季度銀行業及非銀行融資／財富管理業務收益指數',
    primaryLabel: '銀行業業務收益',
  },
  finance_establishments: {
    title: '金融業機構單位數目（按主要子類別）',
    subtitle: '全港活躍金融企業數目（政府統計處表 215-16010，HSIC 64、661、663）',
    primaryLabel: '金融業機構總數',
  },
  finance_payroll_cost: {
    title: '金融業季度就業人士名義薪金指數',
    subtitle: '銀行／金融中介及輔助金融服務人均名義薪金指數（反映企業人工成本）',
    primaryLabel: '銀行及金融中介',
  },
  finance_employee_wage: {
    title: '金融及保險業僱員每月工資（港元）',
    subtitle: '年度中位數、第 75 及第 25 百分位數每月工資（政府統計處收入及工時調查，不包括外傭）',
    primaryLabel: '每月工資中位數（港元）',
  },
  finance_hkex_basket: {
    title: '香港銀行及金融港股組合 vs. 恒指',
    subtitle: '香港上市銀行及交易所龍頭等權重股價指數（2019=100）',
  },

  // Insurance
  insurance_bri: {
    title: '保險業業務收益指數',
    subtitle: '香港保險公司及經紀季度總收益指數（2020=100）',
  },
  insurance_net_premiums: {
    title: '保險業承保淨保費（人壽 vs. 一般保險）',
    subtitle: '香港獲授權人壽及一般保險公司年度淨保費收入（十億港元）',
    primaryLabel: '總淨保費收入',
  },
  insurance_licensed_agents: {
    title: '持牌個人保險代理人數',
    subtitle: '香港每月活躍持牌個人保險代理人數（千人）',
  },
  insurance_gdp_share: {
    title: '保險業佔名義 GDP 比重',
    subtitle: '保險業對香港名義本地生產總值的年度結構性貢獻（%）',
  },
  insurance_establishments: {
    title: '保險業機構單位數目（按主要子類別）',
    subtitle: '全港活躍保險公司、代理經紀及退休金輔助機構數目（表 215-16010）',
    primaryLabel: '保險業機構總數',
  },
  insurance_payroll_cost: {
    title: '保險業季度就業人士名義薪金指數',
    subtitle: '保險業人均名義薪金指數對比全港各行業平均（反映人工成本壓力）',
    primaryLabel: '保險業薪金指數',
  },
  insurance_employee_wage: {
    title: '保險及金融業僱員每月工資（港元）',
    subtitle: '金融及保險業年度中位數、第 75 及第 25 百分位數每月工資',
    primaryLabel: '每月工資中位數（港元）',
  },
  insurance_hkex_basket: {
    title: '香港保險業港股組合 vs. 恒指',
    subtitle: '香港上市人壽及泛亞保險龍頭等權重股價指數（2019=100；富衛於 2025 年 7 月加入）',
  },

  // Trade & Logistics
  trade_merch_exports: {
    title: '整體商品出口 vs. 進口貨值',
    subtitle: '香港每月整體商品出口與進口貨值（十億港元）',
    primaryLabel: '總出口貨值（十億港元）',
  },
  trade_air_cargo: {
    title: '香港國際機場空運貨量',
    subtitle: '季度空運卸下及裝上貨量——高價值電子產品核心通道（千公噸）',
  },
  trade_container_teu: {
    title: '港口貨櫃吞吐量（TEUs）',
    subtitle: '葵青貨櫃碼頭及內河貨運季度吞吐量（千個標準箱）',
  },
  trade_bri_logistics: {
    title: '進出口貿易及運輸業業務收益指數',
    subtitle: '進出口貿易商及運輸物流營辦商季度業務收益指數（2020=100）',
    primaryLabel: '進出口貿易',
  },
  trade_establishments: {
    title: '貿易及物流業機構單位數目（按主要子類別）',
    subtitle: '全港活躍進出口貿易、批發、貨運代理及運輸物流機構數目（表 215-16010）',
    primaryLabel: '貿易及物流機構總數',
  },
  trade_payroll_cost: {
    title: '貿易及物流業季度名義薪金指數',
    subtitle: '進出口貿易、航空運輸及倉庫支援服務人均名義薪金指數',
    primaryLabel: '進出口貿易',
  },
  trade_employee_wage: {
    title: '貿易及物流業僱員每月工資（港元）',
    subtitle: '進出口貿易中位數、P75／P25 對比運輸及倉庫業中位數每月工資',
    primaryLabel: '進出口貿易中位數（港元）',
  },
  trade_hkex_basket: {
    title: '香港貿易及物流港股組合 vs. 恒指',
    subtitle: '香港上市港口、航運及供應鏈龍頭等權重股價指數（2019=100）',
  },

  // Tech & AI
  tech_ai_hw_exports: {
    title: 'AI 硬件及半導體出口（SITC 75+77）',
    subtitle: '香港每月電動機械／晶片（77）及辦公室／數據處理設備（75）出口貨值（十億港元）',
    primaryLabel: 'AI 硬件總出口（75+77）',
  },
  tech_ai_export_share: {
    title: 'AI 硬件及電子產品佔總出口比重',
    subtitle: 'SITC 75+77 佔香港整體商品出口百分比（反映 AI 硬件轉口熱潮）',
  },
  tech_bri_it: {
    title: '資訊科技及資訊服務業務收益指數',
    subtitle: '香港電腦／資訊科技服務及整體資訊及通訊業季度收益指數（2020=100）',
    primaryLabel: '資訊科技服務',
  },
  tech_rd_expenditure: {
    title: '本地研發總開支（GERD）',
    subtitle: '香港工商機構及高等教育機構年度研發總開支（十億港元）',
    primaryLabel: '本地研發總開支',
  },
  tech_establishments: {
    title: '創科、AI 及電訊業機構數目（按主要子類別）',
    subtitle: '全港活躍軟件開發、IT 顧問、數據託管及電訊機構數目（表 215-16010）',
    primaryLabel: '創科及電訊機構總數',
  },
  tech_payroll_cost: {
    title: '資訊科技及電訊業季度名義薪金指數',
    subtitle: '資訊科技服務及電訊業人均名義薪金指數（反映科技人才成本）',
    primaryLabel: '資訊科技及資訊服務',
  },
  tech_employee_wage: {
    title: '資訊及通訊業僱員每月工資（港元）',
    subtitle: '資訊及通訊業年度中位數、第 75 及第 25 百分位數每月工資',
    primaryLabel: '每月工資中位數（港元）',
  },
  tech_hkex_basket: {
    title: '香港 AI、數據中心及半導體港股組合 vs. 科指',
    subtitle: '香港上市 AI、數據中心及半導體設備龍頭等權重股價指數（2019=100）',
  },

  // Property
  prop_dom_price: {
    title: '私人住宅售價 vs. 租金指數',
    subtitle: '差估署全港各類私人住宅售價及租金指數（1999=100；最新月份為臨時數字）',
    primaryLabel: '私人住宅售價指數',
  },
  prop_comm_price: {
    title: '甲級寫字樓及私人零售業樓宇售價指數',
    subtitle: '差估署每月商業地產資本價格指數（1999=100）',
    primaryLabel: '甲級寫字樓售價指數',
  },
  prop_construction_val: {
    title: '建造工程實質總值',
    subtitle: '主要承建商季度完成建造工程總值（以固定價格計算，十億港元）',
  },
  prop_bank_loans: {
    title: '銀行建造業及物業發展貸款',
    subtitle: '認可機構借予建造及物業發展與投資的未償還貸款總額（十億港元）',
  },
  property_establishments: {
    title: '地產業機構單位數目（按主要子類別）',
    subtitle: '全港活躍物業租賃、地產代理、物業管理及地產發展機構數目（表 215-16010）',
    primaryLabel: '地產業機構總數',
  },
  property_payroll_cost: {
    title: '地產業季度名義薪金指數',
    subtitle: '地產活動人均名義薪金指數對比全港各行業平均',
    primaryLabel: '地產業薪金指數',
  },
  property_employee_wage: {
    title: '地產及建造業僱員每月工資（港元）',
    subtitle: '地產活動中位數、P75／P25 對比建造業中位數每月工資',
    primaryLabel: '地產業中位數（港元）',
  },
  property_hkex_basket: {
    title: '香港地產及房託基金港股組合 vs. 恒指',
    subtitle: '香港上市發展商及領展等房託龍頭等權重股價指數（2019=100）',
  },

  // Retail
  retail_total_sales: {
    title: '每月零售業總銷貨價值',
    subtitle: '全港各類零售商每月總銷貨價值（十億港元）',
  },
  retail_luxury_vs_staples: {
    title: '奢侈品（珠寶鐘錶）vs. 超級市場銷貨額',
    subtitle: '非必需奢侈消費對比日常必需品每月零售額對比（十億港元）',
    primaryLabel: '珠寶首飾及鐘錶',
  },
  retail_outbound_leakage: {
    title: '香港居民出境人次（所有管制站）',
    subtitle: '港人每月出境總人次——衡量跨境消費外流壓力（較低代表外流較少）',
  },
  retail_establishments: {
    title: '零售業機構單位數目（按主要子類別）',
    subtitle: '全港活躍實體及網上零售機構數目（表 215-16010）',
    primaryLabel: '零售業機構總數',
  },
  retail_payroll_cost: {
    title: '零售業季度名義薪金指數',
    subtitle: '零售業人均名義薪金指數對比全港各行業平均（門店人工成本）',
    primaryLabel: '零售業薪金指數',
  },
  retail_employee_wage: {
    title: '零售業僱員每月工資（港元）',
    subtitle: '整體零售業中位數、P75／P25 對比超級市場及便利店中位數每月工資',
    primaryLabel: '零售業中位數（港元）',
  },
  retail_hkex_basket: {
    title: '香港零售及奢侈品港股組合 vs. 恒指',
    subtitle: '香港上市珠寶、美妝及電商零售龍頭等權重股價指數（2019=100）',
  },

  // Tourism
  tourism_visitor_arrivals: {
    title: '每月訪港旅客入境人次（內地 vs. 非內地）',
    subtitle: '按客源地劃分的每月訪港旅客總人次（百萬人）',
    primaryLabel: '總訪港旅客',
  },
  tourism_hotel_occupancy: {
    title: '酒店房間入住率',
    subtitle: '全港酒店每月平均入住率（85% 以上代表定價能力偏強）',
  },
  tourism_bri_accom: {
    title: '住宿服務業業務收益指數',
    subtitle: '香港酒店及住宿業季度收益指數（2020=100）',
  },
  tourism_per_capita_spend: {
    title: '訪港旅客人均消費（過夜 vs. 不過夜）',
    subtitle: '年度過夜及不過夜旅客在港人均消費（港元）',
    primaryLabel: '過夜旅客',
  },
  tourism_establishments: {
    title: '旅遊及酒店業機構單位數目（按主要子類別）',
    subtitle: '全港活躍旅行社、賓館短期住宿及酒店數目（表 215-16010）',
    primaryLabel: '旅遊及酒店機構總數',
  },
  tourism_payroll_cost: {
    title: '酒店及旅行社季度名義薪金指數',
    subtitle: '住宿業及旅行社人均名義薪金指數（反映款待業人工壓力）',
    primaryLabel: '住宿／酒店業',
  },
  tourism_employee_wage: {
    title: '酒店及旅遊業僱員每月工資（港元）',
    subtitle: '住宿（酒店）中位數、P75／P25 對比旅行社中位數每月工資',
    primaryLabel: '酒店業中位數（港元）',
  },
  tourism_hkex_basket: {
    title: '香港旅遊及航空港股組合 vs. 恒指',
    subtitle: '香港上市航空、酒店及網上旅遊平台龍頭等權重股價指數（2019=100）',
  },

  // F&B
  fnb_restaurant_receipts: {
    title: '季度食肆總收益',
    subtitle: '全港各類型餐廳及餐飲業務季度總收益（十億港元）',
  },
  fnb_receipts_by_format: {
    title: '按食肆類別劃分的每月食肆收益',
    subtitle: '中式餐館、非中式餐館、快餐店及酒吧每月收益對比（十億港元）',
    primaryLabel: '中式餐館',
  },
  fnb_weekend_cross_border: {
    title: '週末跨境人流：內地南下 vs. 港人北上',
    subtitle: '逢週六及週日日均淨流量（內地旅客南下減港人北上，千人／日；負數代表週末餐飲消費外流）',
    primaryLabel: '週末淨流量（南下減北上）',
  },
  fnb_bri_food: {
    title: '膳食服務業業務收益指數',
    subtitle: '香港餐飲業季度業務收益指數（2020=100）',
  },
  fnb_payroll_cost: {
    title: '餐飲業季度名義薪金指數',
    subtitle: '香港食肆及酒吧人均名義薪金指數對比全港各行業平均（人工成本壓力）',
    primaryLabel: '餐飲業薪金指數',
  },
  fnb_employee_wage: {
    title: '餐飲業按食肆類型劃分的僱員月薪（港元）',
    subtitle: '整體餐飲業、港式茶餐廳、中式餐館及快餐店年度中位數每月工資',
    primaryLabel: '整體餐飲業中位數（港元）',
  },
  fnb_hkex_basket: {
    title: '香港餐飲業港股組合 vs. 恒指',
    subtitle: '香港上市連鎖餐飲及飲品龍頭等權重股價指數（2019=100）',
  },

  // Personal Debt
  debt_hh_to_gdp: {
    title: '住戶債務佔 GDP 比率',
    subtitle: '香港住戶總信貸佔名義本地生產總值百分比（較低代表槓桿壓力較輕）',
  },
  debt_dsr: {
    title: '私人非金融部門償債比率（DSR）',
    subtitle: '本金及利息還款佔收入百分比（較低代表還款壓力較輕）',
  },
  debt_neg_equity: {
    title: '負資產住宅按揭貸款宗數',
    subtitle: '未償還按揭結餘高於物業現值的季度住宅按揭宗數（較低代表壓力較輕）',
  },
  debt_mortgage_drawn: {
    title: '新取用住宅按揭貸款額',
    subtitle: '每月銀行新取用住宅按揭貸款總額（十億港元）',
  },
  debt_mortgage_delinq: {
    title: '住宅按揭拖欠比率（超過 3 個月）',
    subtitle: '逾期超過 3 個月的住宅按揭佔比（較低代表信貸質素越穩健）',
  },
  debt_cc_stress: {
    title: '信用卡年率化撇帳率及拖欠比率',
    subtitle: '季度年率化信用卡撇帳率對比逾期超過 90 天拖欠比率（較低代表消費信貸健康）',
    primaryLabel: '年率化撇帳率（%）',
  },

  // Population
  pop_unemployment: {
    title: '經季節性調整失業率及就業不足率',
    subtitle: '3 個月移動平均失業率對比就業不足率（較低代表勞工市場越緊張）',
    primaryLabel: '失業率（%）',
  },
  pop_labour_force: {
    title: '總勞動人口',
    subtitle: '香港從事經濟活動總人口（百萬人，3 個月移動平均）',
  },
  pop_lfpr: {
    title: '勞動人口參與率',
    subtitle: '15 歲及以上人口參與勞動市場的百分比（%）',
  },
  pop_tfr: {
    title: '總和生育率（TFR）',
    subtitle: '每名女性平均活產嬰兒數目（不包括外傭；2.10 為長期人口更替水平）',
  },

  // Wages & Income
  wages_payroll_real_vs_nominal: {
    title: '就業人士實質 vs. 名義薪金指數',
    subtitle: '扣除通脹的僱員實質購買力（實質）對比企業薪金開支（名義，1999年第一季=100；不包括外傭）',
    primaryLabel: '實質薪金指數（扣除通脹）',
  },
  wages_median_hh_income: {
    title: '家庭住戶每月入息中位數（不包括 vs. 包括外傭）',
    subtitle: '全港家庭住戶季度每月入息中位數——衡量本地消費及置業承擔力（港元）',
    primaryLabel: '不包括外傭（港元）',
  },
  wages_median_earnings: {
    title: '就業人士每月就業收入中位數（不包括 vs. 包括外傭）',
    subtitle: '全港就業人士 3 個月移動平均每月就業收入中位數（港元）',
    primaryLabel: '不包括外傭（港元）',
  },
};

export const EXTRA_SERIES_ZH: Record<string, string> = {
  'Underlying CPI YoY': '基本通脹率（按年）',
  '3M HIBOR': '3 個月港元拆息',
  'Best Lending Rate': '最優惠利率（P）',
  'Nasdaq 100 (2019=100)': '納斯達克 100（2019=100）',
  'Shanghai Composite': '上證綜合指數',
  'US 2-Year Yield (%)': '美國 2 年期國債孳息率（%）',
  'HKD per 100 JPY': '每百日圓兌港元',
  'Total Bank Loans (HK$T)': '銀行貸款總額（萬億港元）',
  'Aggregate Balance (HK$B)': '銀行體系總結餘（十億港元）',
  'Financing (ex-Banking)': '非銀行金融業',
  'Investment & Holding Cos': '投資及控股公司',
  'Banking & Credit Granting': '銀行及信貸機構',
  'Fund Mgmt, Advisory & Brokerage': '基金管理、顧問及證券經紀',
  'Life Insurance': '人壽保險',
  'Non-Life Insurance': '一般保險',
  'Insurance Agents & Brokers': '保險代理及經紀',
  'Auxiliary Insurance & Pension': '保險輔助及退休金服務',
  'Life & Non-Life Underwriters': '人壽及一般保險承保人',
  'Total Imports (HK$B)': '總進口貨值（十億港元）',
  'Transportation': '運輸業',
  'Import/Export Trading': '進出口貿易',
  'Wholesale': '批發業',
  'Cargo Forwarding & Warehousing': '貨運代理及倉庫業',
  'Shipping, Air, Land & Courier': '海陸空運輸及速遞',
  'Semis & Electrical (SITC 77)': '半導體及電動機械（SITC 77）',
  'AI / Data Processing (SITC 75)': 'AI 及數據處理設備（SITC 75）',
  'Info & Comms (Total ICT)': '資訊及通訊業整體',
  'Business Sector R&D': '工商機構研發開支',
  'Higher Education R&D': '高等教育機構研發開支',
  'Software & Game Dev': '軟件及遊戲開發',
  'IT Consultancy & Services': '資訊科技顧問及服務',
  'Data Processing, Hosting & Portals': '數據處理、託管及網站',
  'Telecommunications & ISPs': '電訊及互聯網供應商',
  'Domestic Rental Index': '私人住宅租金指數',
  'Private Retail Price Index': '私人零售業樓宇售價指數',
  'Real Estate Leasing & Holding': '物業租賃及持有',
  'Real Estate Brokerage & Agency': '地產代理及經紀',
  'Property Management & Other': '物業管理及其他地產服務',
  'Real Estate Development': '地產發展商',
  'Supermarkets (HK$B)': '超級市場（十億港元）',
  'Jewellery, Electronics, Home & Other': '珠寶、電器、家居及其他零售',
  'Apparel, Health & Cosmetics': '服裝、健康及化妝品',
  'Food, Supermarkets & Convenience': '食品、超市及便利店',
  'Online / Mail-Order Retail': '網上／郵購零售',
  'Mainland China': '內地旅客',
  'Non-Mainland': '非內地旅客',
  'Same-Day Visitors (HK$)': '不過夜旅客（港元）',
  'Travel Agencies & Tour Services': '旅行社及旅遊服務',
  'Guesthouses & Short-Term Stay': '賓館及短期住宿',
  'Hotels': '酒店',
  'Non-Chinese Restaurants': '非中式餐館',
  'Fast Food Shops': '快餐店',
  'Bars': '酒吧',
  'Northbound HK Residents (Sat-Sun Avg)': '港人北上人次（週末日均）',
  'Southbound Mainland Visitors (Sat-Sun Avg)': '內地旅客南下人次（週末日均）',
  'Delinquency Ratio (>90D %)': '拖欠比率（>90 日 %）',
  'Underemployment Rate (%)': '就業不足率（%）',
  'Nominal Payroll Cost Index': '名義薪金成本指數',
  'Incl. FDH (HK$)': '包括外傭（港元）',
  'Auxiliary Finance & Brokerage': '金融輔助及證券服務',
  'HK All-Industry Avg': '全港各行業平均',
  '75th Percentile (Senior/Upper)': '第 75 百分位數（高薪／資深）',
  '25th Percentile (Entry/Lower)': '第 25 百分位數（入門／基層）',
  '75th Percentile (Upper)': '第 75 百分位數（高薪層）',
  '25th Percentile (Lower)': '第 25 百分位數（入門層）',
  '75th Percentile (Senior)': '第 75 百分位數（資深）',
  '25th Percentile (Entry)': '第 25 百分位數（入門）',
  'Air Transport': '航空運輸',
  'Warehousing & Support': '倉庫及運輸支援',
  'Import/Export P75': '進出口第 75 百分位',
  'Transport & Storage Median': '運輸及倉庫業中位數',
  'Import/Export P25': '進出口第 25 百分位',
  'Telecommunications': '電訊業',
  'Real Estate P75': '地產業第 75 百分位',
  'Construction Median': '建造業中位數',
  'Real Estate P25': '地產業第 25 百分位',
  'Retail P75': '零售業第 75 百分位',
  'Supermarkets Median': '超級市場中位數',
  'Retail P25': '零售業第 25 百分位',
  'Travel Agencies & Reservations': '旅行社及預訂服務',
  'Hotels P75': '酒店業第 75 百分位',
  'Travel Agencies Median': '旅行社中位數',
  'Hotels P25': '酒店業第 25 百分位',
  'HK-Style Tea Cafés (Cha Chaan Teng)': '港式茶餐廳',
  'Chinese Restaurants': '中式餐館',
  'Fast Food Cafés': '快餐店',
  'Hang Seng Index (2019=100)': '恒生指數（2019=100）',
  'Hang Seng TECH (2019=100)': '恒生科技指數（2019=100）',
};

export const UNITS_ZH: Record<string, string> = {
  '%': '%',
  'HK$B': '十億港元',
  'HK$T': '萬億港元',
  'HK$': '港元',
  'Millions': '百萬人',
  'Thousands': '千人',
  'Establishments': '機構數目',
  'Cases': '宗',
  'Points': '點',
  'FX Rate': '匯率',
  'USD': '美元',
  'USD/bbl': '美元／桶',
  'USD/oz': '美元／盎司',
  "'000 TEUs": '千標準箱',
  "'000 Tonnes": '千公噸',
  "'000 / Day (0=Balanced)": '千人／日（0=平衡）',
  'Births/Woman (2.1=Replacement)': '活產／女性（2.1=更替水平）',
  'HKD/USD (7.80=Mid)': '港元／美元（7.80=中位）',
  'Net Balance (0=Neutral)': '淨差額（0=中性）',
  'Index (1999-Q1=100)': '指數（1999Q1=100）',
  'Index (1999=100)': '指數（1999=100）',
  'Index (2019=100)': '指數（2019=100）',
  'Index (2020=100)': '指數（2020=100）',
};

export const ORIGINS_ZH: Record<string, string> = {
  'C&SD API': '政府統計處 API',
  'HKMA API': '金管局 API',
  'C&SD & HKMA API': '政府統計處及金管局 API',
  'RVD Open Data': '差估署開放數據',
  'ImmD Open CSV': '入境處開放數據',
  'DATA.GOV.HK CSV': '資料一線通 CSV',
  'BIS SDMX API': '國際清算銀行 API',
  'US Treasury CSV': '美國財政部 CSV',
  'Global Market Feed': '環球市場數據',
  'Cloud API': '港股市場數據',
  'Local ETL': '本地數據補充',
  'Hybrid ETL': '混合數據管線',
};

export const SOURCE_NAMES_ZH: Record<string, string> = {
  'C&SD National Accounts': '政府統計處國民收入統計',
  'C&SD Consumer Price Index': '政府統計處消費物價指數',
  'HKMA Monthly Statistical Bulletin': '香港金融管理局金融數據月報',
  'C&SD Quarterly Business Tendency Survey': '政府統計處業務展望按季統計調查',
  'HKEX / Yahoo Finance': '香港交易所／市場行情',
  'S&P Dow Jones / Nasdaq Market Data': '標普道瓊斯／納斯達克市場數據',
  'CSI / Shanghai Stock Exchange': '中證指數／上海證券交易所',
  'U.S. Department of the Treasury': '美國財政部',
  'HKMA Exchange Rate Statistics': '香港金融管理局匯率統計',
  'IMF PCPS / NYMEX WTI Futures': 'IMF 商品價格／NYMEX 原油期貨',
  'IMF PCPS / Physical Gold Spot (PAXG)': 'IMF 商品價格／實物黃金現貨',
  'Binance / Kraken Spot Market': 'Binance／Kraken 現貨市場',
  'HKMA Banking Statistics': '香港金融管理局銀行業統計',
  'HKMA Daily & Monthly Monetary Statistics': '香港金融管理局每日及每月貨幣統計',
  'HKEX / C&SD & HKMA Capital Market Statistics': '港交所／政府統計處及金管局資本市場統計',
  'C&SD Business Receipts Indices': '政府統計處業務收益指數',
  'C&SD Employment & Vacancies Survey': '政府統計處就業及空缺統計',
  'C&SD Annual Survey of Financing & Insurance': '政府統計處金融及保險業年度統計',
  'Insurance Authority / C&SD': '保險業監管局／政府統計處',
  'C&SD GDP by Economic Activity': '政府統計處按經濟活動劃分 GDP',
  'C&SD External Merchandise Trade': '政府統計處對外商品貿易統計',
  'C&SD / CAD Air Transport Statistics': '政府統計處／民航處空運統計',
  'C&SD / Transport & Logistics Bureau': '政府統計處／運輸及物流局',
  'C&SD Merchandise Trade by Principal Commodity': '政府統計處按主要貨品劃分貿易統計',
  'C&SD Derived (Tables 410-50032 / 410-50001)': '政府統計處衍生指標（表 410-50032 / 410-50001）',
  'C&SD Innovation & Technology Statistics': '政府統計處創新科技統計',
  'Rating and Valuation Department (RVD)': '差餉物業估價署',
  'C&SD Quarterly Survey of Construction Output': '政府統計處建造工程完成量按季調查',
  'HKMA Banking Loans by Sector': '香港金融管理局按行業劃分貸款統計',
  'C&SD Monthly Survey of Retail Sales': '政府統計處零售業銷貨額按月統計',
  'C&SD Retail Sales by Outlet Type': '政府統計處按零售商類別劃分銷貨額',
  'C&SD / Immigration Department': '政府統計處／入境事務處',
  'HKTB / C&SD Visitor Statistics': '香港旅遊發展局／政府統計處',
  'Tourism Commission / HKTB': '旅遊事務署／香港旅遊發展局',
  'HKTB / C&SD Tourism Expenditure': '香港旅遊發展局／政府統計處旅遊消費統計',
  'C&SD Quarterly Restaurant Receipts Survey': '政府統計處食肆收益按季統計',
  'C&SD Restaurant Receipts by Type': '政府統計處按類別劃分食肆收益',
  'Immigration Department Daily Passenger Traffic': '入境事務處每日出入境旅客流量統計',
  'Bank for International Settlements (BIS)': '國際清算銀行（BIS）',
  'HKMA Negative Equity Survey': '香港金融管理局負資產住宅按揭調查',
  'HKMA Residential Mortgage Survey': '香港金融管理局住宅按揭統計調查',
  'HKMA Credit Card Lending Survey': '香港金融管理局信用卡貸款調查',
  'C&SD General Household Survey': '政府統計處綜合住戶統計調查',
  'C&SD Vital Statistics': '政府統計處生命統計',
  'C&SD Labour Earnings Survey': '政府統計處勞工收入統計調查',
  'C&SD Annual Earnings & Hours Survey': '政府統計處收入及工時按年統計調查',
  'HKEX Market Data': '香港交易所市場數據',
  'Census and Statistics Department (C&SD)': '香港政府統計處',
  'Immigration Department (ImmD)': '香港入境事務處',
  'C&SD Employment & Vacancies Survey — F&B Sub-Classes (Table 215-16010)':
    '政府統計處就業及空缺統計 — 餐飲細類（表 215-16010）',
  'C&SD Population Estimates (Table 110-01001 minus Table 110-01001A, Mid-Year)':
    '政府統計處人口估計（表 110-01001 減表 110-01001A，年中）',
  'C&SD Population Estimates & Projections (Tables 110-01001 & 150-11001, Mid-Year)':
    '政府統計處人口估計及推算（表 110-01001 及 150-11001，年中）',
  'C&SD Population Estimates (Table 110-01001A, Mid-Year, Excl. FDH)':
    '政府統計處人口估計（表 110-01001A，年中，不包括外傭）',
  'C&SD Population Estimates (Table 110-01001, Mid-Year, Incl. FDH)':
    '政府統計處人口估計（表 110-01001，年中，包括外傭）',
  'Immigration Department Daily Passenger Traffic by Control Point':
    '入境事務處按管制站劃分每日出入境旅客流量',
  'C&SD Vital Events & Divorce Statistics (Tables 115-01011, 115-92001)':
    '政府統計處生命事件及離婚統計（表 115-01011、115-92001）',
  'C&SD General Household Survey & Population Estimates Excl. FDH (Tables 210-06201A & 110-01001A)':
    '政府統計處綜合住戶統計調查及人口估計（不含外傭，表 210-06201A 及 110-01001A）',
  'C&SD General Household Survey (Tables 210-06401 & 210-06103)':
    '政府統計處綜合住戶統計調查（表 210-06401 及 210-06103）',
};

export const CONSTITUENTS_ZH: Record<string, string> = {
  HSBC: '滙豐控股',
  HKEX: '香港交易所',
  BOCHK: '中銀香港',
  StanChart: '渣打集團',
  BEA: '東亞銀行',
  AIA: '友邦保險',
  'Ping An': '中國平安',
  'China Life': '中國人壽',
  Prudential: '保誠',
  FWD: '富衛集團',
  'CK Hutchison': '長和',
  OOIL: '東方海外國際',
  'COSCO Ports': '中遠海運港口',
  'Pacific Basin': '太平洋航運',
  'KLN Logistics': '嘉里物流',
  Tencent: '騰訊控股',
  ASMPT: 'ASMPT',
  SUNeVision: '新意網',
  SenseTime: '商湯',
  GDS: '萬國數據',
  SHKP: '新鴻基地產',
  'CK Asset': '長實集團',
  Henderson: '恒基地產',
  'Link REIT': '領展房產基金',
  'Swire Prop': '太古地產',
  'Chow Tai Fook': '周大福',
  'Luk Fook': '六福集團',
  'Wharf REIC': '九龍倉置業',
  'Sa Sa': '莎莎國際',
  HKTV: '香港科技探索',
  'Cathay Pacific': '國泰航空',
  'Shangri-La': '香格里拉',
  'HSH Peninsula': '大酒店（半島）',
  'Trip.com': '攜程集團',
  'MTR Corp': '港鐵公司',
  'Cafe de Coral': '大家樂',
  Fairwood: '大快活',
  'Tai Hing': '太興集團',
  Vitasoy: '維他奶國際',
};
