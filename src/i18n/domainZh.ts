export interface EventZh {
  title: string;
  shortLabel: string;
  category: string;
  summary: string;
  businessImpact: string;
}

export const EVENTS_ZH: Record<string, EventZh> = {
  hk_2019_unrest: {
    title: '2019 年社會事件及訪港旅遊收縮',
    shortLabel: '2019 社會事件',
    category: '本地衝擊',
    summary: '持續的社會動盪及交通受阻令內地及海外訪港旅客急挫，奢侈品零售、餐飲及商業信心在疫情爆發前已明顯轉弱。',
    businessImpact: '零售額、酒店入住率及食肆收益早於疫情前步入收縮，並形成 2019 年下半年偏低的統計基數。',
  },
  covid_border_closure: {
    title: '新冠疫情及嚴格跨境檢疫封關',
    shortLabel: '疫情封關',
    category: '外部衝擊',
    summary: '歷時近三年的入境檢疫、社交距離堂食限制及口岸關閉令入境旅遊停頓，同時令本地居民留港消費。',
    businessImpact: '旅遊與航空業暴跌逾 95%，而留港本地消費在 2022 年第五波疫情前短暫支撐超市及住宅樓市。',
  },
  fed_hkma_hike_cycle: {
    title: '美國聯儲局／金管局激進加息週期',
    shortLabel: '加息週期',
    category: '貨幣政策',
    summary: '在聯繫匯率制度下，金管局基本利率由 0.50% 上調至 5.75%，帶動 1 個月港元拆息升穿 5%，按揭利率大幅攀升。',
    businessImpact: '初期擴闊銀行淨息差，但顯著壓抑住宅及寫字樓估值、推高負資產按揭宗數，並放緩企業借貸需求。',
  },
  top_talent_pass: {
    title: '「高端人才通行證計劃」（高才通）啟動',
    shortLabel: '高才通啟動',
    category: '人口及人才政策',
    summary: '特區政府推出「高才通」並擴大各項輸入人才渠道，以補充 2020 年後流失的技術及專業勞動人口。',
    businessImpact: '扭轉人口跌勢，推動私人住宅租金升至多年高位，並壯大財富管理及保險業專業團隊。',
  },
  full_border_reopening: {
    title: '香港與內地全面免檢疫通關',
    shortLabel: '全面通關',
    category: '跨境政策',
    summary: '2023 年 2 月 6 日起香港與內地所有海陸空口岸全面免配額、免核酸恢復正常通關。',
    businessImpact: '帶動內地訪港旅客及跨境保險投保迅速反彈，同時釋放大量港人週末北上消費及餐飲外流。',
  },
  property_spicy_removal: {
    title: '2024 財政預算案：樓市全面「撤辣」',
    shortLabel: '樓市撤辣',
    category: '財政及房屋政策',
    summary: '2024–25 年度財政預算案全面撤銷額外印花稅、買家印花稅及新住宅印花稅，金管局亦同步放寬按揭成數及暫停壓力測試。',
    businessImpact: '激活一手住宅交投及內地買家入市，改善市場流動性，同時受高息及新盤庫存制約樓價升幅。',
  },
  ia_rbc_regime: {
    title: '保監局風險為本資本（RBC）制度生效',
    shortLabel: '保險 RBC 制度',
    category: '監管改革',
    summary: '香港保險業風險為本資本制度於 2024 年 7 月 1 日正式實施，與國際償付能力標準接軌。',
    businessImpact: '提升大型泛亞保險公司資本運用效率及透明度，並令保監局季度統計口徑出現重設基準。',
  },
  fed_hkma_cut_cycle: {
    title: '聯儲局／金管局減息週期展開',
    shortLabel: '減息展開',
    category: '貨幣政策',
    summary: '隨美國聯儲局於 2024 年 9 月減息半厘，金管局下調基本利率，香港主要銀行亦提早下調最優惠利率。',
    businessImpact: '減輕供樓負擔及負資產壓力，促使家庭資金由銀行定存輪動至股市及人壽儲蓄保單，提振港股交投。',
  },
  shenzhen_multiple_entry: {
    title: '深圳恢復及擴展「一簽多行」個人遊',
    shortLabel: '深圳一簽多行',
    category: '旅遊及零售政策',
    summary: '2024 年 12 月 1 日起恢復並擴大深圳戶籍居民及居住證持有人赴港「一簽多行」個人遊簽注。',
    businessImpact: '帶動週末及不過夜內地旅客南下消費，部分抵銷香港居民週末北上餐飲及零售消費外流。',
  },
  ai_hardware_boom: {
    title: 'AI 硬件及半導體轉口熱潮',
    shortLabel: 'AI 硬件熱潮',
    category: '貿易及科技週期',
    summary: '全球 AI 算力基建爆發帶動香港半導體、伺服器及數據處理設備（SITC 75+77）轉口佔總商品出口比重突破 50%。',
    businessImpact: '成為香港 2025–2026 年實質 GDP 加速的核心引擎，推升機場空運貨量、IT 業務收益及科技股表現。',
  },
  hkex_ipo_revival: {
    title: '港股新股集資及大型保險 IPO 復甦（含富衛）',
    shortLabel: '港股 IPO 復甦',
    category: '資本市場',
    summary: '內地 A+H 雙重上市、南向港股通資金湧入及富衛集團（1828.HK）等指標 IPO 推動港股交投及市值顯著回升。',
    businessImpact: '直接帶動港交所交易及結算費、投行承銷收入，以及本地金融業財富效應。',
  },
};

export const FNB_SUBCLASS_ZH: Record<string, string> = {
  '561199': '未分類餐館',
  '561101': '港式茶餐廳',
  '561903': '不設座外賣店及餐飲店',
  '561200': '快餐店',
  '561103': '日式料理餐館',
  '561109': '粵菜館',
  '561901': '其他設有座位的食肆',
  '563200': '咖啡店',
  '563900': '其他飲品供應處（茶飲等）',
  '561110': '京、川、滬菜館',
  '561105': '泰國菜館',
  '563100': '酒吧及酒廊',
  '563300': '涼茶舖',
  '561108': '意大利菜館',
  '561902': '美食廣場檔位',
  '561104': '韓國菜館',
  '561111': '其他中式菜館',
  '561106': '越南菜館',
  '561107': '法國菜館',
  '562000': '到會及其他膳食服務',
};

export const OCCUPATION_ZH: Record<string, string> = {
  Managers: '經理',
  Professionals: '專業人員',
  'Associate professionals': '輔助專業人員',
  'Clerical support workers': '文書支援人員',
  'Services and sales workers': '服務工作及銷售人員',
  'Craft and related trades workers': '工藝及有關人員',
  'Plant and machine operators and assemblers': '機台及機器操作員及裝配員',
  'Elementary occupations': '非技術工人',
};

export const WAGE_INDUSTRY_ZH: Record<string, string> = {
  'Financing & Insurance': '金融及保險業',
  'Education & Public Admin (ex-Gov)': '教育及公共行政（不包括政府）',
  'Electricity, Gas & Waste': '電力、燃氣及廢棄物管理',
  'Information & Communications': '資訊及通訊業',
  'Professional, Scientific & Tech': '專業、科學及技術活動',
  Construction: '建造業',
  'Real Estate Activities': '地產活動',
  'Import & Export Trade': '進出口貿易',
  'Transport, Storage & Courier': '運輸、倉庫及速遞服務',
  'Health & Beauty Services': '醫療保健及美容服務',
  Manufacturing: '製造業',
  'Accommodation (Hotels)': '住宿服務（酒店）',
  Wholesale: '批發業',
  'Travel Agencies & Reservations': '旅行社及預訂服務',
  'Retail Trade': '零售業',
  'Food & Beverage Services': '餐飲服務業',
  // GHS 210-06316 leaf industries
  'Import/Export & Wholesale': '進出口貿易及批發',
  Retail: '零售',
  'Accommodation & Food Services': '住宿及膳食服務',
  'Transport, Storage & Info/Comms': '運輸、倉庫及資訊通訊',
  'Real Estate & Prof. Services': '地產、專業及商用服務',
  'Public Admin, Social & Personal': '公共行政、社會及個人服務',
};

export const WEIGHT_TIERS_ZH = [
  {
    range: '1.4 – 1.5',
    label: '核心支柱指標',
    desc: '該板塊最具代表性、最直接反映產出、需求或信貸壓力的主要指標。',
  },
  {
    range: '1.1 – 1.3',
    label: '主要同步驅動指標',
    desc: '高頻按月或按季的業務收益、貨量或流動性指標。',
  },
  {
    range: '0.9 – 1.0',
    label: '次要／市場定價指標',
    desc: '港股板塊龍頭組合、次要交投量或宏觀基準指數。',
  },
  {
    range: '0.6 – 0.8',
    label: '年度結構背景指標',
    desc: '每年更新一次的結構性數據，給予較低權重以免滯後數據主導最新動能。',
  },
  {
    range: '0.0（中性）',
    label: '純參考資訊（不計分）',
    desc: '數值高低對不同企業利弊不一（如通脹、匯率、商品及各行業人工成本），故不納入評分。',
  },
] as const;

export const WEIGHT_TIER_SHORT_ZH: Record<string, string> = {
  'Primary Pillar': '核心支柱',
  'Core Driver': '主要驅動',
  'Secondary / Market': '市場／次要',
  'Annual Structural': '年度結構',
  Neutral: '中性',
};

export interface DetailZh {
  title: string;
  subtitle?: string;
  whatItMeasures: string;
  calculationMethod: string;
  formula?: string;
  businessImplication: string;
  keyThreshold?: string;
  specialNote?: string;
  frequency?: string;
  scoringRole?: string;
}

export const STATIC_DETAILS_ZH: Record<string, DetailZh> = {
  population_pyramid: {
    title: '香港人口金字塔（5 歲年齡組別及性別結構）',
    subtitle: '年中官方人口估計按 5 歲年齡組別及性別劃分（可切換包括／不包括外傭）',
    whatItMeasures: '展示香港 18 個 5 歲年齡組別（0–4 歲至 85 歲及以上）的男女人口分佈，支援即時切換包括或不包括外籍家庭傭工，並與歷史年份虛線基準對比。',
    calculationMethod: '採用政府統計處年中人口估計：表 110-01001（包括外傭總人口）及表 110-01001A（不包括外傭本地常住人口），以百萬人或佔比顯示。',
    businessImplication: '剔除外傭後可準確反映 25–54 歲本地男女比例及本地消費基礎，同時突顯 65 歲以上長者佔比逾 24% 的超老齡化趨勢，直接影響醫療、保險、勞動力及人才政策。',
    keyThreshold: '65 歲以上長者佔比 > 20% = 「超老齡化社會」',
    specialNote: '年度年中結構統計。香港逾 35 萬名外傭絕大多數為 25–54 歲女性，切換至「不包括外傭」可觀察真實本地居民性別結構。',
    frequency: '每年（年中）',
    scoringRole: '人口結構背景指標（不納入評分）',
  },
  population_projection: {
    title: '香港人口歷史趨勢及官方預測（按性別，2000–2046）',
    subtitle: '年中實際男女及總人口銜接政府統計處 2046 年官方人口推算',
    whatItMeasures: '追蹤 2000 年至今香港總人口、男性及女性實際人數（實線），並無縫銜接政府統計處官方 20 年人口推算至 2046 年（虛線）。',
    calculationMethod: '結合表 110-01001 實際年中人口估計及表 150-11001 香港人口推算（由千人換算為百萬人）。',
    businessImplication: '即使自然增長呈負數，政府統計處預計在淨遷移及輸入人才帶動下，2046 年總人口將升至 819 萬，且女性人口增幅顯著高於男性，為長遠房屋、醫療及零售規劃提供依據。',
    keyThreshold: '2046 年推算總人口：819 萬（女性 465 萬 vs. 男性 354 萬）',
    specialNote: '最新實際年份之後（2027–2046 年紫色虛線區間）為政府統計處基準人口推算（包括外傭）。',
    frequency: '每年（實際＋官方推算）',
    scoringRole: '中長期人口結構展望（不納入評分）',
  },
  population_fdh: {
    title: '香港人口按性別分佈及推算外籍家庭傭工人數（2000–最新）',
    subtitle: '將本地男女居民與推算外籍家庭傭工按性別清晰分離',
    whatItMeasures: '透過官方「包括外傭」與「不包括外傭」兩套人口表相減，分離出香港約 35.5 萬名外傭（約 98.5% 為女性）與本地男女常住人口的長期走勢。',
    calculationMethod: '直接以政府統計處表 110-01001 減去表 110-01001A 計算男性、女性及總推算外傭人數。',
    formula: '推算外傭人數 = 包括外傭人口（110-01001） − 不包括外傭人口（110-01001A）',
    businessImplication: '解釋香港整體人口「女多男少」的結構主因，並反映疫後外傭供應復常對雙職家庭育兒、護老及女性勞動參與率的支撐。',
    frequency: '每年（年中）',
    scoringRole: '人口與外傭結構拆解（不納入評分）',
  },
  workforce_excl_fdh: {
    title: '本地勞動人口 vs. 總人口（不包括外傭）',
    subtitle: '比較本地經濟活動勞動人口與 15–64 歲適齡人口及本地總人口',
    whatItMeasures: '量度剔除外傭後，香港本地居民當中實際投入勞動市場的人口規模、佔總人口百分比及 15 歲以上勞動參與率。',
    calculationMethod: '結合政府統計處表 210-06201A（不包括外傭勞動人口及參與率）及表 110-01001A（不包括外傭總人口及 15–64 歲人口）。',
    formula: '本地勞動人口佔比（%）=（不包括外傭勞動人口 ÷ 不包括外傭總人口）× 100',
    businessImplication: '揭示剔除外傭後香港真實本地勞動力收縮與撫養負擔上升的趨勢，是推動薪酬通脹、輸入人才及企業數碼自動化的核心結構因素。',
    frequency: '每年',
    scoringRole: '本地勞工供應結構指標（不納入評分）',
  },
  vital_births_deaths: {
    title: '登記活產嬰兒、死亡人數及自然增長',
    subtitle: '按性別劃分的年度登記出生與死亡人數',
    whatItMeasures: '量度香港每年登記活產嬰兒數目、死亡人數及人口自然變動（出生減死亡）。',
    calculationMethod: '由政府統計處根據入境事務處出生及死亡登記紀錄彙編（表 115-01011）。',
    formula: '自然增長 = 活產嬰兒總數 − 死亡總數',
    businessImplication: '2020 年起持續出現自然負增長，突顯香港需依賴跨境人才流入維持家庭形成、住屋需求及本地內需。',
    keyThreshold: '自然增長 < 0 = 人口自然收縮',
    frequency: '每年',
    scoringRole: '生命統計結構背景',
  },
  vital_marriages_divorces: {
    title: '登記結婚 vs. 離婚宗數',
    subtitle: '年度登記結婚數目、獲批離婚判令及離婚對結婚比率',
    whatItMeasures: '追蹤香港每年的家庭成立（結婚）與家庭解體（離婚）趨勢。',
    calculationMethod: '結合政府統計處結婚登記（表 115-01011）及司法機構／統計處離婚判令統計（表 115-92001）。',
    formula: '離婚比率（%）=（離婚宗數 ÷ 結婚宗數）× 100',
    businessImplication: '影響上車盤置業需求、婚宴酒席餐飲收益及耐用品消費的領先結構指標。',
    frequency: '每年',
    scoringRole: '家庭形成結構指標',
  },
  tourism_ports: {
    title: '各出入境口岸訪港旅客人次',
    subtitle: '每月經機場、羅湖、落馬洲支線、高鐵西九龍、深圳灣／港珠澳大橋及客運碼頭入境的旅客',
    whatItMeasures: '追蹤每月訪港旅客（內地及非內地旅客合計）經各主要管制站及海陸空交通方式入境的結構分佈。',
    calculationMethod: '由入境事務處每日管制站旅客流量開放 CSV 按月彙總（方向 = 入境，合計內地旅客及其他旅客）。',
    businessImplication: '高消費過夜海外旅客主要經機場及郵輪碼頭抵港，而高頻即日及週末大灣區旅客則集中於羅湖、落馬洲支線、高鐵及港珠澳大橋，有助酒店、零售及交通企業精準部署客源。',
    frequency: '每月（由每日數據彙總）',
    scoringRole: '旅遊口岸客流結構指標',
  },
  fnb_establishments_all: {
    title: '全港餐飲業 20 個細分行業機構數目（HSIC 56）',
    subtitle: '涵蓋各類中菜、西餐、日韓泰越菜、茶餐廳、外賣店、咖啡店及酒吧的完整官方統計',
    whatItMeasures: '統計香港標準行業分類（HSIC）第 56 類全部 20 個六位數餐飲細分行業的活躍機構單位數目，並對比 2019 年疫情前基數。',
    calculationMethod: '直接取自政府統計處表 215-16010（2015–2025 年各細分行業機構數目，sv = EST）。',
    businessImplication: '精準識別香港餐飲市場的結業與擴張板塊——清晰反映外賣店、咖啡茶飲及輕食如何對比傳統大型堂食餐館在租金、人工及北上消費壓力下的演變。',
    specialNote: '政府統計處表 215-16010 年度結構統計。',
    frequency: '每年',
    scoringRole: '餐飲細分行業結構分布',
  },
  wage_household_income: {
    title: '住戶財富與消費承擔力：按住戶人數劃分的家庭入息中位數',
    subtitle: '季度家庭住戶每月入息中位數（港元，可切換不包括／包括外傭）',
    whatItMeasures: '追蹤全港 1 人、2 人、3 人、4 人及 5 人以上家庭住戶的每月入息中位數，支援切換剔除或包括外傭。',
    calculationMethod: '取自政府統計處綜合住戶統計調查（表 130-06606A 不包括外傭；表 130-06606 包括外傭）。',
    businessImplication: '直接量度香港本地家庭對零售消費、外出餐飲、租金／按揭供款及保險理財儲蓄的實際購買力。',
    frequency: '每季',
    scoringRole: '住戶財富與消費承擔力核心指標',
  },
  wage_gender_age: {
    title: '按性別及年齡組別劃分的每月就業收入中位數',
    subtitle: '3 個月移動平均男女月薪中位數、性別薪酬差距及 6 個年齡組別收入階梯（港元）',
    whatItMeasures: '比較香港男性與女性每月就業收入中位數、性別薪酬差距百分比，以及 15–24 歲至 60 歲以上各年齡層收入水平，支援實時切換外傭篩選。',
    calculationMethod: '取自政府統計處表 210-06314A（不包括外傭）及表 210-06314（包括外傭）。性別薪酬差距 =（男性中位數 − 女性中位數）÷ 男性中位數 × 100%。',
    formula: '性別薪酬差距（%）=（男性 − 女性）÷ 男性 × 100%',
    businessImplication: '由於逾 35 萬名外傭多為領取法定最低工資的女性，切換至「不包括外傭」可準確揭示本地男女真實薪酬差距及 35–54 歲黃金消費群的收入實力。',
    frequency: '每月（3 個月移動平均）',
    scoringRole: '人口收入分佈與外傭調整視角',
  },
  wage_occupation: {
    title: '按職位／職業組別劃分的每月就業收入中位數',
    subtitle: '全港 8 大官方職業組別的男女及整體月薪中位數（港元）',
    whatItMeasures: '涵蓋經理、專業人員、輔助專業人員、文書支援、服務及銷售、工藝人員、機器操作員至非技術工人的每月就業收入中位數及年度趨勢。',
    calculationMethod: '取自政府統計處表 210-06317A（不包括外傭）及表 210-06317（包括外傭）。',
    businessImplication: '量化香港企業白領管理層與前線基層崗位的薪酬成本落差，並清晰呈現外傭對「非技術工人」中位數的顯著拉低效應。',
    frequency: '每月（3 個月移動平均）及每年',
    scoringRole: '職位薪酬結構與招聘成本基準',
  },
  wage_industry_compare: {
    title: '香港各大行業僱員月薪跨行比較',
    subtitle: '16 大行業第 25／中位數／第 75 百分位工資分佈（AEHS）及按行業與性別劃分月薪',
    whatItMeasures: '提供兩種互補視角：（1）收入及工時按年調查（AEHS，表 220-23015）涵蓋 16 個主要行業的入門（P25）、中位數及高薪（P75）月薪範圍（調查口徑本身不包括外傭及公務員）；（2）綜合住戶統計調查（表 210-06316A／210-06316）按行業及性別劃分的月薪中位數，支援外傭篩選。',
    calculationMethod: '結合政府統計處表 220-23015（整體僱員月薪百分位數）及表 210-06316A／210-06316。',
    businessImplication: '對比高增值行業（金融、資訊科技、專業服務）與勞動密集消費行業（零售、餐飲、酒店）之間的薪酬競爭力及人工成本差距。',
    frequency: '每年（AEHS）及每月（綜合住戶調查）',
    scoringRole: '跨行業薪酬分散度及人工成本基準',
  },
  unemployment_age_sex: {
    title: '按年齡組別及性別劃分失業數據',
    subtitle: '3 個月移動平均失業率（%）及失業人數（千人）——涵蓋 11 個五歲年齡組、男女性別及 6 大職涯年齡層',
    whatItMeasures: '按性別（男 vs 女）及全部 11 個官方五歲年齡組別（15–19 歲至 65 歲及以上）剖析香港就業市場鬆緊度，清楚呈現青年入職（15–24 歲）、黃金壯年（30–49 歲）及年長勞工的失業結構差異。',
    calculationMethod: '直接取自政府統計處綜合住戶統計調查表 210-06401（五歲年齡 × 性別失業率及失業人數）及表 210-06103（30–39、40–49、50–59 歲官方十年組別失業率），100% 採用官方實數，絕無合成平均。',
    formula: '失業率（%）=（組別失業人數 ÷ 該組別勞動人口）× 100%',
    businessImplication: '有助區分青年畢業生入職磨擦（15–24 歲）與壯年核心人手緊缺（30–49 歲），並監察建造、貿易及物流等行業對男性失業率的週期性影響。',
    specialNote: '按年齡及性別劃分的失業率屬官方 3 個月移動平均數（未經季節性調整），因此整體數字與表 210-06101 經季節性調整失業率（SAUR）可能略有微差。',
    frequency: '每月（3 個月移動平均）',
    scoringRole: '人口就業結構參考分析（不改動總覽評分）',
  },
};
