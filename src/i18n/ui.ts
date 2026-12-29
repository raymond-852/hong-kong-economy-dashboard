export type Lang = 'en' | 'zh-HK';

export const UI_STRINGS: Record<string, { en: string; zh: string }> = {
  // Brand & Header
  brandTitle: { en: 'Hong Kong Economy Pulse', zh: '香港經濟脈搏' },
  brandSubtitle: {
    en: 'Corporate Business Prospects across {count} Major Sectors',
    zh: '追蹤香港 {count} 大經濟板塊企業營商前景',
  },
  overallLabel: { en: 'Overall', zh: '整體前景' },
  dataPipeline: { en: 'Data Pipeline', zh: '數據管線' },
  loadingText: { en: 'Loading Hong Kong Economy Pulse…', zh: '正在載入香港經濟脈搏…' },
  loadErrorTitle: { en: 'Unable to load dashboard data', zh: '無法載入儀表板數據' },

  // Navigation Core
  navOverview: { en: 'Overview', zh: '總覽' },
  navUpdateLog: { en: 'Update Log', zh: '更新日誌' },

  // Status
  statusExpanding: { en: 'Expanding', zh: '擴張' },
  statusStable: { en: 'Stable', zh: '平穩' },
  statusContracting: { en: 'Contracting', zh: '收縮' },

  // Overview Hero
  heroOutlookPrefix: { en: 'Hong Kong Corporate Outlook', zh: '香港企業營商展望' },
  heroTitle: {
    en: 'Hong Kong Economy & Industry Prospects',
    zh: '香港宏觀經濟與各行業營商前景',
  },
  heroDesc: {
    en: 'Tracking {count} official & market indicators across Macro, Global Economy Impact, Banking & Markets, Insurance, Trade & Logistics, IT/AI Hardware, Property, Retail, Tourism, Food & Beverage, Personal Debt, Population, and Wages & Income — powered directly by C&SD, HKMA, RVD, ImmD, BIS, US Treasury, IMF, and HKEX feeds.',
    zh: '實時追蹤 {count} 項官方及市場指標，涵蓋宏觀經濟、環球經濟影響、銀行及資本市場、保險、貿易及物流、創科與 AI、地產及建造、零售、旅遊及酒店、餐飲、個人債務、人口及薪酬與收入——數據直接來自政府統計處、金管局、差估署、入境處、國際清算銀行、美國財政部、國際貨幣基金組織及港交所。',
  },
  chartsTracked: { en: '{count} charts tracked', zh: '追蹤 {count} 項指標' },
  scoreLabel: { en: 'Score', zh: '評分' },
  exploreSector: { en: 'Explore {name}', zh: '探索{name}' },

  // Sector Controls
  prospectTakeaway: { en: 'Prospect Takeaway', zh: '前景摘要' },
  rangeLabel: { en: 'Range', zh: '時段' },
  rangeAll: { en: 'All', zh: '全部' },
  viewLabel: { en: 'View', zh: '顯示' },
  viewLevelFull: { en: 'Actual Level', zh: '實際數值' },
  viewLevelShort: { en: 'Level', zh: '數值' },
  viewYoyFull: { en: 'YoY % Change', zh: '按年變動 %' },
  viewYoyShort: { en: 'YoY %', zh: '按年' },
  viewPopFull: { en: 'MoM / QoQ %', zh: '按月／按季' },
  viewPopShort: { en: 'MoM/QoQ', zh: '按期' },
  fdhFilterLabel: { en: 'FDH Filter', zh: '外傭篩選' },
  exclFdh: { en: 'Excl. FDH', zh: '不包括外傭' },
  inclFdh: { en: 'Incl. FDH', zh: '包括外傭' },
  eventsOn: { en: 'Events: ON', zh: '政策事件：開' },
  eventsOff: { en: 'Events: OFF', zh: '政策事件：關' },
  eventsStripHeader: {
    en: 'Highlighted Policies & Events (Tap for Business Impact)',
    zh: '重點政策及重大事件（點擊查看營商影響）',
  },

  // Deltas & Periods
  yoy: { en: 'YoY', zh: '按年' },
  qoq: { en: 'QoQ', zh: '按季' },
  mom: { en: 'MoM', zh: '按月' },
  yoyChange: { en: 'YoY Change', zh: '按年變動' },
  qoqChange: { en: 'QoQ Change', zh: '按季變動' },
  momChange: { en: 'MoM Change', zh: '按月變動' },
  yoyChangePp: { en: 'YoY Change (pp)', zh: '按年變動（百分點）' },
  yoyPctChange: { en: 'YoY % Change', zh: '按年變動（%）' },
  qoqChangePp: { en: 'QoQ Change (pp)', zh: '按季變動（百分點）' },
  qoqPctChange: { en: 'QoQ % Change', zh: '按季變動（%）' },
  momChangePp: { en: 'MoM Change (pp)', zh: '按月變動（百分點）' },
  momPctChange: { en: 'MoM % Change', zh: '按月變動（%）' },
  latestLabel: { en: 'Latest', zh: '最新' },
  noData: { en: 'No data available', zh: '暫無數據' },
  trackedLeaders: { en: 'Tracked HKEX Leaders', zh: '追蹤港股龍頭成份股' },

  // Freshness
  freshFresh: { en: 'Fresh', zh: '最新' },
  freshAging: { en: 'Aging', zh: '稍舊' },
  freshStale: { en: 'Stale', zh: '滯後' },
  freshStructural: { en: 'Annual Structural', zh: '年度結構數據' },
  freshMissing: { en: 'Missing', zh: '缺漏' },

  // Cross-Sector Comparison Chart
  comparisonTitle: {
    en: 'Cross-Sector Business Prospect Momentum',
    zh: '各行業營商前景動能比較',
  },
  comparisonSubtitle: {
    en: 'Weighted directional YoY composite score clamped to [-25, +25] per indicator · Click any bar to explore sector',
    zh: '按各指標方向性按年變動加權計算（單項上限 ±25）· 點擊任何條柱進入該板塊',
  },
  momentumScoreAxis: { en: 'Momentum Score', zh: '動能評分' },
  expandingLegend: { en: 'Expanding (≥+2.0)', zh: '擴張（≥ +2.0）' },
  stableLegend: { en: 'Stable', zh: '平穩' },
  contractingLegend: { en: 'Contracting (≤-2.0)', zh: '收縮（≤ −2.0）' },

  // Common Buttons & Actions
  enlargeChart: { en: 'Enlarge chart', zh: '放大圖表' },
  clickToEnlarge: { en: 'Click to enlarge chart', zh: '點擊放大圖表' },
  close: { en: 'Close', zh: '關閉' },
  view: { en: 'View', zh: '查看' },
  inspect: { en: 'Inspect →', zh: '詳情 →' },
  downloadPng: { en: 'PNG', zh: 'PNG 圖片' },
  downloadCsv: { en: 'CSV', zh: 'CSV 數據' },
  resetTop6: { en: 'Reset to Top 6', zh: '重設為前 6 項' },

  // Score Breakdown Modal
  scoreBreakdownSuffix: { en: 'Score & Weight Breakdown', zh: '評分公式與權重明細' },
  overallBreakdownTitle: {
    en: 'Hong Kong Overall Outlook — Score & Weight Methodology',
    zh: '香港整體營商展望 — 評分方法與權重說明',
  },
  sectorBreakdownDesc: {
    en: 'Live weighted YoY momentum formula computed directly from non-neutral indicators in this sector.',
    zh: '直接根據本板塊所有非中性指標的最新按年變動與權重實時計算。',
  },
  overallBreakdownDesc: {
    en: 'Unweighted average of all {count} sector prospect scores. Click any sector below to inspect its exact formula.',
    zh: '全部 {count} 個板塊評分的等權重平均值。點擊下方任何板塊查看其詳細計算公式。',
  },
  exactLiveFormula: { en: 'Exact Live Formula', zh: '實時計算公式' },
  overallFormulaHeading: {
    en: 'Overall Outlook Formula (Equal Average Across {count} Sectors)',
    zh: '整體展望公式（全部 {count} 個板塊平均分）',
  },
  scoredIndicatorsHeading: {
    en: 'Scored Indicators ({count}) — Tap Any Row to View Chart',
    zh: '計分指標（{count} 項）— 點擊任何一列跳轉至該圖表',
  },
  allSectorsHeading: {
    en: 'All {count} Sector Scores — Click Any Row to Inspect Its Formula & Weights',
    zh: '全部 {count} 個板塊評分 — 點擊查看詳細公式及權重',
  },
  colIndicator: { en: 'Indicator Component', zh: '指標項目' },
  colPeriod: { en: 'Period', zh: '期別' },
  colRawYoy: { en: 'Raw YoY', zh: '按年變動' },
  colPolarity: { en: 'Polarity', zh: '方向' },
  colClamped: { en: 'Clamped', zh: '上限處理' },
  colWeight: { en: 'Weight', zh: '權重' },
  colContrib: { en: 'Contrib.', zh: '加權貢獻' },
  colSector: { en: 'Sector', zh: '板塊' },
  colStatus: { en: 'Status', zh: '狀態' },
  colScore: { en: 'Score', zh: '評分' },
  colBreakdown: { en: 'Breakdown', zh: '明細' },
  capBadge: { en: 'cap', zh: '封頂' },
  totalsLabel: {
    en: 'Totals (Weighted Sum ÷ Total Weight = {score})',
    zh: '合計（加權總和 ÷ 總權重 = {score}）',
  },
  excludedNeutralHeading: {
    en: 'Excluded Neutral / Informational Indicators (Weight = 0.0)',
    zh: '不計分之中性／參考指標（權重 = 0.0）',
  },
  howWeightsWork: { en: 'How Weights & Status Thresholds Work', zh: '權重分級標準與狀態門檻說明' },
  statusThresholdsLabel: { en: 'Status Thresholds:', zh: '狀態門檻：' },
  exploreTabBtn: { en: 'Explore {name} Tab', zh: '前往「{name}」分頁' },

  // Methodology & Event Modals
  methodologyBadge: { en: 'Indicator Methodology & Source', zh: '指標方法學與官方來源' },
  whatItMeasures: { en: 'What It Measures', zh: '指標涵義' },
  howCalculated: { en: 'How It Is Calculated', zh: '計算方法' },
  businessImplication: { en: 'Business & Economic Implication', zh: '營商與經濟啟示' },
  keyThreshold: { en: 'Key Threshold / Benchmark', zh: '關鍵門檻／參考基準' },
  officialSourceRef: { en: 'Official Source & Reference', zh: '官方數據來源及參考' },
  directOfficialLinks: {
    en: 'Direct Official Data & Landing Pages',
    zh: '官方原始數據（Excel / CSV）及統計網頁',
  },
  sourceLabel: { en: 'Source', zh: '來源機構' },
  seriesCodeLabel: { en: 'Series / Table Code', zh: '統計表編號／代碼' },
  frequencyLabel: { en: 'Frequency', zh: '發布頻率' },
  dataOriginLabel: { en: 'Data Origin', zh: '數據管道' },
  scoringRoleLabel: { en: 'Scoring Role', zh: '評分角色' },
  eventSummary: { en: 'Event Summary', zh: '事件摘要' },
  eventBusinessImpact: { en: 'Business & Corporate Impact', zh: '對企業及行業影響' },
  affectedSectors: { en: 'Affected Sectors', zh: '受影響板塊' },
  allSectorsTag: { en: 'All Sectors', zh: '全部板塊' },

  // Data Pipeline Modal
  pipelineBadge: { en: 'Hybrid Cloud + Local ETL', zh: '雲端＋本地混合數據管線' },
  pipelineSub: { en: 'Hong Kong Open Data Feeds', zh: '香港官方開放數據源' },
  pipelineTitle: { en: 'Data Pipeline & Feed Freshness', zh: '數據管線與更新狀態' },
  lastRefreshed: { en: 'Last Refreshed', zh: '最後更新時間' },
  etlMode: { en: 'ETL Mode', zh: '執行模式' },
  totalSeries: { en: 'Total Series', zh: '追蹤指標總數' },
  indicatorsCount: { en: '{count} indicators', zh: '{count} 項指標' },
  localDropsActive: { en: 'Local Drops Active', zh: '已啟用本地 CSV' },
  latestNewUpdates: { en: 'Latest New Data Updates ({count})', zh: '最新數據更新（{count} 項）' },
  automationHeading: {
    en: 'Automated GitHub Actions & Local Refresh Guidance',
    zh: 'GitHub Actions 自動更新及本地刷新指引',
  },
  automationDesc: {
    en: 'GitHub Actions automatically runs etl/run_etl.py --mode cloud weekly and on monthly Hong Kong statistical release windows (C&SD, HKMA, RVD, ImmD, Tourism Commission, BIS, HKEX — zero API keys required). If a portal blocks cloud runners or you drop a manual CSV into data/local_drop/, run:',
    zh: 'GitHub Actions 每逢星期一及每月 1 日、15 日自動執行雲端 ETL，直接從政府統計處、金管局、差估署、入境處、旅發局、國際清算銀行、美國財政部及港交所同步最新官方數據（無須任何 API 密鑰）。如需於本地手動刷新或載入 data/local_drop/ CSV 檔案，請執行：',
  },
  optionalConnectorsHeading: {
    en: 'Optional Local ETL CSV Drop Connectors',
    zh: '可選本地 CSV 數據補充接口',
  },
  allTrackedSeries: { en: 'All Tracked Series ({count})', zh: '全部追蹤指標清單（{count} 項）' },
  portalBtn: { en: 'Portal', zh: '官方網頁' },
  templateReady: { en: 'Template Ready', zh: '範本就緒' },

  // Update Log Tab
  updateLogTitle: { en: 'Data Update Log', zh: '數據更新日誌' },
  refreshesLogged: { en: '{count} Refreshes Logged', zh: '已記錄 {count} 次更新' },
  updateLogDesc: {
    en: 'Chronological feed of newly published official Hong Kong & global indicators (rolling history of up to 50 data refreshes). Click any row to jump directly to its chart.',
    zh: '按時間順序列出最新發布的香港官方及環球市場指標（保留最近 50 次更新記錄）。點擊任何一列即可直接跳轉至對應圖表。',
  },
  githubUpdateLogBtn: { en: 'GitHub Email Update Log', zh: 'GitHub 電郵更新通知記錄' },
  latestDataRefresh: { en: 'Latest Data Refresh', zh: '最近更新時間' },
  latestNewReleases: { en: 'Latest New Releases', zh: '最近新增發布' },
  totalLoggedUpdates: { en: 'Total Logged Updates', zh: '累計更新條目' },
  printsCount: { en: '{count} prints', zh: '{count} 項新數據' },
  autoCheckSchedule: { en: 'Auto-Check Schedule', zh: '自動檢查排程' },
  scheduleText: { en: 'Mon + 1st & 15th (UTC)', zh: '逢週一及每月 1、15 日' },
  searchPlaceholder: {
    en: 'Search indicator, sector, or period…',
    zh: '搜尋指標名稱、板塊或期別…',
  },
  allSectorsFilter: { en: 'All Sectors ({count})', zh: '全部板塊（{count}）' },
  latestBadge: { en: 'Latest', zh: '最新' },
  colPeriodUpdate: { en: 'Period Update', zh: '期別更新' },
  colLatestValue: { en: 'Latest Value', zh: '最新數值' },
  colChart: { en: 'Chart', zh: '圖表' },
  updatesBadge: { en: '{count} updates', zh: '{count} 項更新' },
  noUpdatesYet: { en: 'No data updates logged yet', zh: '暫無數據更新記錄' },
  noMatchingUpdates: {
    en: 'No matching updates for the current filter',
    zh: '未找到符合篩選條件的更新項目',
  },

  // Contact & Feedback Modal + Footer
  feedbackBtn: { en: 'Feedback', zh: '意見反饋' },
  feedbackTitle: { en: 'Contact & Feedback', zh: '聯絡及意見反饋' },
  feedbackSubtitle: {
    en: 'Leave a private message, comment, or data question for the dashboard author.',
    zh: '向儀表板作者發送私人留言、建議或數據查詢。',
  },
  feedbackPrivacyBanner: {
    en: 'Private submission via Google Forms — responses are visible only to the dashboard owner.',
    zh: '透過 Google 表單私密提交 — 回覆僅供儀表板管理員查閱。',
  },
  feedbackOpenExternal: { en: 'Open in Google Forms', zh: '於 Google 表單開啟' },
  feedbackLoading: { en: 'Loading feedback form…', zh: '正在載入意見反饋表單…' },
  feedbackReadyTitle: { en: 'Google Form Ready to Connect', zh: 'Google 表單已準備連接' },
  footerAttribution: {
    en: 'Official Hong Kong & Global Economic Data · Automated Refresh',
    zh: '香港官方及環球經濟數據 · 自動定期更新',
  },
};
