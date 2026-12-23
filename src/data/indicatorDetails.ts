import type { IndicatorDetail, SeriesItem } from '../types';
import { csdTableLinks, getSourceLinksForSeries } from './sourceLinks';

export const COMPOSITE_SCORE_DETAIL: IndicatorDetail = {
  id: 'composite_score',
  title: 'Composite Sector Business Prospect Score',
  subtitle: 'Directional weighted momentum across Hong Kong official & market indicators',
  whatItMeasures:
    'Summarizes near-term business prospect momentum for each Hong Kong economic pillar by blending official C&SD, HKMA, RVD, ImmD, BIS, and HKEX sector bellwether signals into a single comparable score.',
  calculationMethod:
    'Each non-neutral indicator takes its latest actual YoY % change (or YoY percentage-point change for rate series), applies its economic polarity (+1 for higher_better, -1 for lower_better), clamps extreme prints to [-25, +25] so one volatile base effect cannot distort the sector, and computes the weighted average.',
  formula: 'Score = Σ (clamp(polarity × YoY_i, -25, +25) × weight_i) / Σ weight_i',
  businessImplication:
    'Scores ≥ +2.0 indicate broad corporate expansion; scores between -2.0 and +2.0 indicate stabilization/mixed conditions; scores ≤ -2.0 flag contraction or margin stress.',
  keyThreshold: '≥ +2.0 Expanding · -2.0 to +2.0 Stable · ≤ -2.0 Contracting',
  sourceName: 'Hong Kong Economy Pulse ETL Engine',
  seriesCode: 'COMPOSITE_MOMENTUM_V1',
  frequency: 'Computed on every Cloud / Local ETL run',
  origin: 'Hybrid ETL',
  scoringRole: 'Executive Overview ranking & sector status classification',
};

export const POPULATION_PYRAMID_DETAIL: IndicatorDetail = {
  id: 'population_pyramid',
  title: 'Hong Kong Population Pyramid (5-Year Age & Sex Structure)',
  subtitle: 'Mid-year official population estimates by 5-year age cohort and sex (Incl. or Excl. FDH)',
  whatItMeasures:
    'Maps Hong Kong’s age and sex distribution across 18 five-year brackets (0–4 through 85+) with an interactive toggle to include or exclude Foreign Domestic Helpers (FDHs), contrasted against historical milestone baselines (2000 onward).',
  calculationMethod:
    'Compiled from C&SD Mid-Year Population Estimates: Table 110-01001 (total resident population including FDHs) and Table 110-01001A (excluding FDHs), expressed in Millions or % Share of total population.',
  businessImplication:
    'Excluding FDHs reveals the true local sex balance and domestic consumer base across ages 25–54, while tracking the rapid expansion of the 65+ senior demographic (>24% share), shaping labour supply, healthcare/insurance demand, and talent admission needs.',
  keyThreshold: 'Seniors (65+) > 20% = "Super-Aged Society"',
  specialNote:
    'Structural annual mid-year series. Foreign Domestic Helpers (~350k+, predominantly female ages 25–54) significantly lower the headline male-to-female ratio when included; switch to "Excl. FDH" for local resident demographics.',
  sourceName: 'Census and Statistics Department (C&SD)',
  seriesCode: 'Tables 110-01001 & 110-01001A',
  frequency: 'Annual (Mid-Year)',
  origin: 'C&SD API',
  scoringRole: 'Structural demographic context (non-scored hero)',
  sourceLinks: [
    ...csdTableLinks('110-01001', 'Incl. FDH'),
    ...csdTableLinks('110-01001A', 'Excl. FDH'),
  ],
};

export const POPULATION_PROJECTION_DETAIL: IndicatorDetail = {
  id: 'population_projection',
  title: 'Hong Kong Population Trend & Official Projection by Sex (2000–2046)',
  subtitle: 'Historical mid-year Male, Female & Total population bridged to official C&SD projections',
  whatItMeasures:
    'Tracks Hong Kong’s mid-year Total, Male, and Female resident population from 2000 to the latest actual year (solid lines), bridged seamlessly to C&SD’s official 20-year population projections through 2046 (dashed lines).',
  calculationMethod:
    'Combines actual Mid-Year Population Estimates (C&SD Table 110-01001) through the latest historical year with C&SD’s Hong Kong Population Projections (Table 150-11001) for all subsequent years through 2046 (scaled from thousands to Millions).',
  businessImplication:
    'Despite negative natural balance, C&SD projects Hong Kong’s resident population to expand toward 8.19M by 2046 on sustained net migration and talent inflows, with Female population growing substantially faster than Male population—informing long-horizon housing, healthcare, insurance, and retail planning.',
  keyThreshold: 'Projected 2046 Total: 8.19M (Female 4.65M vs. Male 3.54M)',
  specialNote:
    'Years after the latest actual mid-year estimate (2027–2046, shaded indigo/dashed) are official C&SD projections (including Foreign Domestic Helpers) based on baseline fertility, mortality, and net-migration assumptions.',
  sourceName: 'Census and Statistics Department (C&SD)',
  seriesCode: 'Tables 110-01001 & 150-11001',
  frequency: 'Annual (Mid-Year Actual + Projected)',
  origin: 'C&SD API',
  scoringRole: 'Long-term structural demographic outlook (non-scored)',
  sourceLinks: [
    ...csdTableLinks('110-01001', 'Actual Population'),
    ...csdTableLinks('150-11001', '2027–2046 Projection'),
  ],
};

export const VITAL_BIRTHS_DETAIL: IndicatorDetail = {
  id: 'vital_births_deaths',
  title: 'Registered Births, Deaths & Natural Balance',
  subtitle: 'Annual civil registration of live births and deaths by sex',
  whatItMeasures:
    'Measures annual live births, deaths, and natural population change (Births − Deaths) in Hong Kong.',
  calculationMethod:
    'Direct annual vital statistics compiled by C&SD from Immigration Department birth and death registrations.',
  formula: 'Natural Balance = Total Live Births − Total Deaths',
  businessImplication:
    'Sustained negative natural balance (deaths exceeding births since 2020) underscores Hong Kong’s reliance on cross-border talent inflows to sustain household formation, housing demand, and domestic consumption.',
  keyThreshold: 'Natural Balance < 0 = Natural population contraction',
  specialNote:
    'Annual structural release. 2022 deaths spiked due to the Omicron fifth wave before normalizing.',
  sourceName: 'Census and Statistics Department (C&SD)',
  seriesCode: 'Table 115-01011',
  frequency: 'Annual',
  origin: 'C&SD API',
  scoringRole: 'Structural demographic context',
  sourceLinks: csdTableLinks('115-01011', 'Vital Events'),
};

export const VITAL_MARRIAGES_DETAIL: IndicatorDetail = {
  id: 'vital_marriages_divorces',
  title: 'Registered Marriages vs. Divorces',
  subtitle: 'Annual registered marriages, divorce decrees absolute, and divorce-to-marriage ratio',
  whatItMeasures:
    'Tracks annual household formation (marriages) alongside household dissolution (divorce decrees granted) in Hong Kong.',
  calculationMethod:
    'Combines C&SD registered marriages (Table 115-01011) with Judiciary/C&SD divorce decrees absolute (Table 115-92001).',
  formula: 'Divorce Ratio (%) = (Divorces / Marriages) × 100',
  businessImplication:
    'Leading structural indicator for residential starter-home demand, wedding/banquet F&B receipts, and household durable goods consumption.',
  keyThreshold: 'Post-2023 rebound reflects pent-up post-COVID wedding demand',
  sourceName: 'Census and Statistics Department (C&SD)',
  seriesCode: 'Tables 115-01011 & 115-92001',
  frequency: 'Annual',
  origin: 'C&SD API',
  scoringRole: 'Structural household formation indicator',
  sourceLinks: [
    ...csdTableLinks('115-01011', 'Marriages'),
    ...csdTableLinks('115-92001', 'Divorces'),
  ],
};

const CUSTOM_DETAILS: Record<string, Partial<IndicatorDetail>> = {
  macro_real_gdp: {
    whatItMeasures: 'Quarterly real economic output of Hong Kong in chained volume measures, stripping out price inflation.',
    calculationMethod: 'Chained volume GDP at market prices compiled by C&SD National Accounts (scaled from HK$M to HK$B).',
    businessImplication: 'Headline yardstick for broad corporate revenue expansion. Hong Kong’s 2025–2026 acceleration has been propelled by AI hardware/electronics re-export margins, financial services inflows, and resilient domestic services.',
    keyThreshold: 'YoY > +3.0% = Above-trend expansion for mature Hong Kong',
  },
  macro_hibor_1m: {
    whatItMeasures: '1-Month and 3-Month Hong Kong Interbank Offered Rates (HIBOR) compared with major banks’ Best Lending Rate (Prime).',
    calculationMethod: 'Month-end HKMA fixing benchmarks; 1M HIBOR directly prices most Hong Kong H-plan residential mortgages and corporate revolving credit.',
    businessImplication: 'Lower HIBOR immediately lowers mortgage servicing costs (subject to Prime cap), boosts developer refinancing headroom, and encourages households to rotate out of time deposits into equities and insurance.',
    keyThreshold: '1M HIBOR < 3.5% eases mortgage cap pressure',
  },
  macro_usdhkd: {
    whatItMeasures: 'Month-end USD/HKD spot exchange rate under Hong Kong’s Linked Exchange Rate System (LERS).',
    calculationMethod: 'HKMA end-of-period spot rate anchored within the 7.75 (Strong-Side) to 7.85 (Weak-Side) Convertibility Undertaking band.',
    businessImplication: 'Moves toward 7.75 signal strong capital/equity inflows into HKD assets; moves toward 7.85 indicate carry-trade outflows and potential HKMA liquidity drainage.',
    keyThreshold: '7.75 Strong-Side CU · 7.80 Midpoint · 7.85 Weak-Side CU',
  },
  macro_qbts: {
    whatItMeasures: 'Net balance of large Hong Kong enterprises expecting a better vs. worse business situation in the upcoming quarter.',
    calculationMethod: 'Net Balance = (% expecting "Better") − (% expecting "Worse") across all surveyed industries in C&SD’s Quarterly Business Tendency Survey.',
    formula: 'Net Balance = % Better − % Worse',
    businessImplication: 'Leading forward-looking corporate sentiment gauge; positive readings signal management confidence in hiring, capex, and order books.',
    keyThreshold: '0 = Neutral (> 0 Optimistic, < 0 Pessimistic)',
  },
  tech_ai_hw_exports: {
    whatItMeasures: 'Combined monthly Hong Kong merchandise exports of Electrical Machinery/Semiconductors (SITC 77) and Office & Automatic Data Processing Machines (SITC 75).',
    calculationMethod: 'Sum of monthly C&SD Table 410-50032 export values for SITC Divisions 75 and 77 (scaled to HK$B).',
    formula: 'AI Hardware Exports = SITC 75 (ADP/Servers) + SITC 77 (Semis/Electrical)',
    businessImplication: 'Direct official proxy for Hong Kong’s AI hardware & semiconductor transhipment boom—the #1 external trade engine behind Hong Kong’s 2025–2026 GDP growth.',
    keyThreshold: '> 50% of total HK merchandise exports signals AI supply-chain dominance',
  },
  tech_ai_export_share: {
    whatItMeasures: 'Percentage share of Hong Kong’s total merchandise exports accounted for by AI hardware, computers, and semiconductors (SITC 75 + 77).',
    calculationMethod: 'Derived monthly ratio of SITC (75 + 77) exports divided by total merchandise exports (Table 410-50001).',
    formula: 'AI Hardware Share (%) = ((SITC 75 + SITC 77) / Total Exports) × 100',
    businessImplication: 'Quantifies Hong Kong’s structural concentration in the regional AI infrastructure supply chain—tracking both upside boom sensitivity and exposure to US/China semiconductor export-control cycles.',
    keyThreshold: 'Surged from ~44% (2024) to >50%–57% (2025–2026)',
  },
  insurance_net_premiums: {
    whatItMeasures: 'Annual net premiums earned by authorized life and non-life insurance underwriters operating in Hong Kong.',
    calculationMethod: 'Compiled from C&SD’s Annual Survey of Economic Activities — Financing and Insurance (Table 645-75023).',
    businessImplication: 'Captures Hong Kong’s expansion as Asia’s premier offshore wealth-management and protection hub, boosted by Mainland Chinese Visitor (MCV) savings policies and post-rate-cut deposit rotation.',
    specialNote: 'Annual structural release. Note also that the Insurance Authority transitioned to the Risk-Based Capital (RBC) framework in July 2024, altering quarterly regulatory return formats.',
  },
  prop_dom_price: {
    whatItMeasures: 'Territory-wide monthly Private Domestic Price Index and Rental Index across all flat classes (A–E).',
    calculationMethod: 'Rating and Valuation Department (RVD) transaction-based indices rebased to 1999 = 100.',
    businessImplication: 'Divergence between rising residential rents (fueled by talent inflows) and softer/stabilizing capital prices compresses negative-equity risk and raises gross rental yields, improving buyer entry economics.',
    specialNote: 'Latest 1–2 months published by RVD are provisional (marked "P" in source CSV) and subject to minor revision as Land Registry filings settle.',
  },
  fnb_weekend_cross_border: {
    whatItMeasures: 'Monthly average daily Saturday–Sunday cross-border movement across Hong Kong’s 9 Mainland land, rail, and bridge checkpoints: Northbound HK Resident Departures vs. Southbound Mainland Visitor Arrivals, plus Net Weekend Flow.',
    calculationMethod: 'Aggregated from daily official Immigration Department control-point logs (Lo Wu, Lok Ma Chau Spur Line, Shenzhen Bay, Heung Yuen Wai, West Kowloon HSR, HZMB, Lok Ma Chau, Man Kam To, Sha Tau Kok) filtered strictly to Saturdays and Sundays.',
    formula: 'Net Weekend Flow = Weekend Southbound Mainland Arrivals − Weekend Northbound HK Departures',
    businessImplication: 'Directly quantifies the "northbound weekend dining" headwind ("北上消費") vs. southbound Mainland visitor offset (boosted by Dec 2024 Shenzhen multiple-entry IVS). Deeply negative net flow signals local Hong Kong restaurants losing peak weekend footfall.',
    keyThreshold: '0 = Balanced two-way weekend flow (Negative = Net HK resident dining outflow)',
    specialNote: 'Starts January 2020 when the Immigration Department began publishing daily control-point open CSV logs; 2020–2022 values reflect COVID border closures.',
  },
  fnb_establishments_by_type: {
    whatItMeasures: 'Total active Hong Kong eating and drinking establishments broken down into Chinese Restaurants, Non-Chinese Restaurants, Fast Food & Food Courts, and Bars & Lounges.',
    calculationMethod: 'Aggregated from C&SD Table 215-16010 (Quarterly Survey of Employment and Vacancies annual sub-class breakdown) across HSIC 5611xx, 561200, 561902, and 563100.',
    businessImplication: 'Tracks structural industry churn—net restaurant openings vs. closures—and reveals which dining formats (e.g., fast food & casual non-Chinese vs. traditional Chinese banquet halls) are expanding or consolidating under rent/labor and northbound competition.',
    specialNote: 'Annual structural sub-class dataset from C&SD Table 215-16010 (published through 2025).',
  },
  debt_neg_equity: {
    whatItMeasures: 'Quarterly number of Hong Kong residential mortgage loans where the outstanding loan balance exceeds the current market value of the mortgaged property.',
    calculationMethod: 'HKMA quarterly survey of Authorized Institutions covering staff housing loans and high-LTV Mortgage Insurance Programme (MIP) loans.',
    businessImplication: 'Headline household balance-sheet stress barometer in Hong Kong. While delinquency remains ultra-low (<0.15%), elevated negative-equity cases weigh on homeowner sentiment and discretionary retail/F&B spending.',
    keyThreshold: 'Lower = healthier homeowner equity cushion',
  },
  debt_cc_stress: {
    whatItMeasures: 'Quarterly annualized credit card charge-off ratio alongside the >90-day credit card delinquency ratio.',
    calculationMethod: 'Computed from HKMA Credit Card Lending Survey: Annualized Charge-Off % = (Quarterly Charge-Off Amount × 4 / Average Total Receivables) × 100.',
    formula: 'Annualized Charge-Off % = (ChargeOff_Q × 4 / AvgReceivables) × 100',
    businessImplication: 'Earliest unsecured consumer-credit stress signal in Hong Kong; rising charge-offs typically precede softening discretionary retail and dining spend.',
    keyThreshold: 'Delinquency < 0.5% & Charge-Off < 2.5% = Benign consumer credit',
  },
};

export function getIndicatorDetail(series: SeriesItem): IndicatorDetail {
  const custom = CUSTOM_DETAILS[series.id] ?? {};
  const isBasket = series.id.endsWith('_hkex_basket');
  const polarityDesc =
    series.polarity === 'higher_better'
      ? `Higher values / positive YoY momentum contribute positively (weight ${series.weight.toFixed(1)})`
      : series.polarity === 'lower_better'
        ? `Lower values / negative YoY changes contribute positively (weight ${series.weight.toFixed(1)})`
        : 'Informational context indicator (weight 0.0 — does not skew sector score)';

  return {
    id: series.id,
    title: series.title,
    subtitle: series.subtitle,
    whatItMeasures:
      custom.whatItMeasures ??
      (isBasket
        ? `Equal-weighted monthly stock-price index of representative Hong Kong Stock Exchange (HKEX) listed bellwethers in this sector, benchmarked against the broader market (${series.unit}).`
        : `Tracks ${series.title.toLowerCase()} for Hong Kong (${series.unit}), updated from official statistical releases.`),
    calculationMethod:
      custom.calculationMethod ??
      (isBasket
        ? 'Chain-linked equal-weighted monthly return index of active constituent closing prices, rebased so the 2019 calendar-year average equals 100. Newly listed constituents (such as FWD Group 1828.HK in Jul 2025) are dynamically linked from their listing month.'
        : `Reported directly by ${series.sourceName} (${series.sourceCode}) on a ${series.frequency} schedule. YoY and period-over-period deltas are computed strictly from non-missing observations without zero-fill fabrication.`),
    formula: custom.formula,
    businessImplication:
      custom.businessImplication ??
      (isBasket
        ? 'Forward-looking market pricing of corporate earnings expectations, valuation multiples, and capital flows across Hong Kong’s listed sector leaders.'
        : `Provides an official primary read on demand, pricing power, or balance-sheet conditions in Hong Kong’s ${series.industry.replace('_', ' ')} sector.`),
    keyThreshold: custom.keyThreshold,
    specialNote:
      custom.specialNote ??
      (series.freshness === 'structural'
        ? 'Annual structural official release; updated once per year following comprehensive C&SD survey finalization.'
        : undefined),
    sourceName: series.sourceName,
    seriesCode: series.sourceCode,
    frequency: series.frequency.charAt(0).toUpperCase() + series.frequency.slice(1),
    origin: series.origin,
    scoringRole: polarityDesc,
    sourceLinks: getSourceLinksForSeries(series),
  };
}
