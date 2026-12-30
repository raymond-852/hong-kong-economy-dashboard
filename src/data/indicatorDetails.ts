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

export const TOURISM_PORTS_DETAIL: IndicatorDetail = {
  id: 'tourism_ports',
  title: 'Visitor Arrivals by Port & Control Point',
  subtitle: 'Monthly inbound visitor arrivals (Mainland + Other Visitors) across air, land, rail & sea checkpoints',
  whatItMeasures:
    'Tracks where inbound tourists enter Hong Kong each month, broken down by major control points (Airport, Lo Wu, Lok Ma Chau Spur Line, West Kowloon High-Speed Rail, Shenzhen Bay & HZMB, Seaports & Cruise Terminals) and by transport mode (Air, Land/Rail/Bridge, Sea).',
  calculationMethod:
    'Aggregated monthly from daily Immigration Department Control Point Passenger Traffic open CSV records, summing Mainland Visitors and Other Visitors with Direction = Arrival.',
  businessImplication:
    'High-yield overnight international travellers arrive predominantly via Airport (HKIA) and Cruise Terminals, whereas high-frequency same-day and weekend GBA visitors enter via Lo Wu, Lok Ma Chau Spur, West Kowloon HSR, and HZMB—helping hospitality, retail, and transport operators target the right catchment corridors.',
  sourceName: 'Immigration Department (ImmD)',
  seriesCode: 'statistics_on_daily_passenger_traffic.csv',
  frequency: 'Monthly (aggregated from Daily)',
  origin: 'ImmD Open CSV',
  scoringRole: 'Granular port-channel context for Tourism & Hospitality',
  sourceLinks: [
    {
      label: 'ImmD Daily Passenger Traffic — CSV',
      url: 'https://www.immd.gov.hk/opendata/eng/transport/immigration_clearance/statistics_on_daily_passenger_traffic.csv',
      format: 'csv',
    },
    {
      label: 'DATA.GOV.HK Dataset Page',
      url: 'https://data.gov.hk/en-data/dataset/hk-immd-set5-statistics-daily-passenger-traffic',
      format: 'page',
    },
  ],
};

export const FNB_ESTABLISHMENTS_DETAIL: IndicatorDetail = {
  id: 'fnb_establishments_all',
  title: 'F&B Establishments by All Industry Sub-Classes (HSIC 56)',
  subtitle: 'Complete 20-sub-class active establishment breakdown across restaurants, cafés, takeaway, beverage bars & lounges',
  whatItMeasures:
    'Counts every active food and beverage business establishment in Hong Kong across all 20 official 6-digit HSIC Division 56 sub-classes—from Chinese, Western, Japanese, Korean, and Thai restaurants to Cha Chaan Teng, noodle shops, takeaway stalls, dessert shops, bubble-tea/coffee bars, and lounges.',
  calculationMethod:
    'Extracted directly from C&SD Table 215-16010 (Annual Number of Establishments by Industry Sub-Class, sv = EST) for 2015–2025, comparing the latest active count against pre-COVID 2019 baselines.',
  businessImplication:
    'Pinpoints exact structural winners and losers inside Hong Kong’s competitive dining market—showing whether takeaway, cafés/tea shops, and casual formats are replacing larger traditional dine-in restaurants under elevated rent, wage, and northbound dining pressure.',
  specialNote: 'Annual structural survey dataset published once per year by C&SD (Table 215-16010).',
  sourceName: 'Census and Statistics Department (C&SD)',
  seriesCode: 'Table 215-16010 (All HSIC 56 Sub-Classes)',
  frequency: 'Annual',
  origin: 'C&SD API',
  scoringRole: 'Full sub-class structural footprint for Food & Beverage',
  sourceLinks: csdTableLinks('215-16010', 'Establishments by Industry Sub-Class'),
};

export const POPULATION_FDH_DETAIL: IndicatorDetail = {
  id: 'population_fdh',
  title: 'Population by Sex & Implied Foreign Domestic Helpers (2000–Latest)',
  subtitle: 'Local Male & Female residents separated from implied Foreign Domestic Helpers by sex',
  whatItMeasures:
    'Isolates Hong Kong’s Foreign Domestic Helper (FDH) population (~355k, ~98.5% female) from the local resident population by sex each mid-year from 2000 onward.',
  calculationMethod:
    'Computed directly by subtracting C&SD Table 110-01001A (Population Excluding FDH by Sex) from C&SD Table 110-01001 (Total Population Including FDH by Sex) for Male, Female, and Total residents.',
  formula: 'Implied FDH (Sex) = Population Incl. FDH (110-01001) − Population Excl. FDH (110-01001A)',
  businessImplication:
    'Explains why Hong Kong’s headline population shows a large female surplus (~54.7% female) and tracks FDH supply recovery post-COVID—critical for household childcare/eldercare capacity and dual-income female labour participation.',
  sourceName: 'Census and Statistics Department (C&SD)',
  seriesCode: 'Tables 110-01001 & 110-01001A',
  frequency: 'Annual (Mid-Year)',
  origin: 'C&SD API',
  scoringRole: 'Structural FDH & sex-ratio decomposition',
  sourceLinks: [
    ...csdTableLinks('110-01001', 'Population Incl. FDH'),
    ...csdTableLinks('110-01001A', 'Population Excl. FDH'),
  ],
};

export const WORKFORCE_EXCL_FDH_DETAIL: IndicatorDetail = {
  id: 'workforce_excl_fdh',
  title: 'Working Population vs. Whole Population (Excl. FDH)',
  subtitle: 'Economically active local labour force compared against working-age (15–64) and whole resident population excluding FDHs',
  whatItMeasures:
    'Measures what share of Hong Kong’s non-FDH resident population is economically active in the workforce, side by side with the working-age (15–64) local cohort and the 15+ local Labour Force Participation Rate (LFPR).',
  calculationMethod:
    'Combines C&SD Table 210-06201A (Annual Labour Force Excluding FDH, LF_XFDH & LFPR_XFDH) with C&SD Table 110-01001A (Mid-Year Total & Aged 15–64 Population Excluding FDH).',
  formula: 'Active Workforce Share (%) = (Labour Force Excl. FDH / Whole Pop Excl. FDH) × 100',
  businessImplication:
    'Reveals Hong Kong’s real domestic labour-force shrinkage and rising dependency burden once FDHs are excluded—a core structural driver of wage inflation, talent-pass demand, and AI/automation adoption across HK enterprises.',
  sourceName: 'Census and Statistics Department (C&SD)',
  seriesCode: 'Tables 210-06201A & 110-01001A',
  frequency: 'Annual',
  origin: 'C&SD API',
  scoringRole: 'Core domestic labour-supply & dependency indicator',
  sourceLinks: [
    ...csdTableLinks('210-06201A', 'Labour Force Excl. FDH'),
    ...csdTableLinks('110-01001A', 'Population Excl. FDH'),
  ],
};

export const UNEMPLOYMENT_AGE_SEX_DETAIL: IndicatorDetail = {
  id: 'unemployment_age_sex',
  title: 'Unemployment by Age Group & Sex',
  subtitle: 'Monthly 3-month moving average unemployment rate (%) & unemployed persons (thousands) across 11 five-year age brackets, sex, and 6 career cohorts',
  whatItMeasures:
    'Breaks down Hong Kong’s labour market slack by sex (Male vs. Female) and across all 11 official 5-year age cohorts (15–19 through 65+), revealing youth entry friction (15–24), prime-age tightness (30–49), and senior employment trends.',
  calculationMethod:
    'Directly sourced from C&SD General Household Survey Table 210-06401 (5-year age × sex unemployment rates & unemployed persons in thousands) and Table 210-06103 (exact official 10-year cohorts 30–39, 40–49, 50–59) — 100% official prints, zero synthetic averaging.',
  formula: 'Unemployment Rate (%) = (Unemployed Persons / Economically Active Labour Force in Cohort) × 100',
  businessImplication:
    'Distinguishes structural youth graduate hiring softness (15–24) from tight prime-age (30–49) talent shortages and male-concentrated cyclical slowdowns in construction, trade, and logistics.',
  specialNote:
    'Age- and sex-specific unemployment rates are official 3-month moving averages (M3M, not seasonally adjusted), so the overall rate here may differ slightly from the seasonally adjusted headline unemployment rate (SAUR) shown in Table 210-06101.',
  sourceName: 'Census and Statistics Department (C&SD)',
  seriesCode: 'Tables 210-06401 & 210-06103',
  frequency: 'Monthly (3-Month Moving Average)',
  origin: 'C&SD API',
  scoringRole: 'Informational demographic labour-slack breakdown (Overview score unchanged)',
  sourceLinks: [
    ...csdTableLinks('210-06401', 'Unemployment by Age & Sex'),
    ...csdTableLinks('210-06103', 'Unemployment & Underemployment by Age'),
  ],
};

export const WAGE_HOUSEHOLD_DETAIL: IndicatorDetail = {
  id: 'wage_household_income',
  title: 'Household Wealth & Spending Capacity: Median Monthly Household Income',
  subtitle: 'Quarterly median monthly domestic household income (HK$) by household size (Excl. or Incl. FDH)',
  whatItMeasures:
    'Tracks Hong Kong domestic households’ median monthly income across 1-person, 2-person, 3-person, 4-person, and 5+ person households, with a switch to exclude or include Foreign Domestic Helpers (FDHs).',
  calculationMethod:
    'Compiled quarterly by C&SD’s General Household Survey (Table 130-06606A excluding FDH; Table 130-06606 including FDH).',
  businessImplication:
    'Direct household purchasing-power barometer for Hong Kong’s retail, F&B, residential rent/mortgage affordability, and wealth/insurance savings capacity.',
  sourceName: 'Census and Statistics Department (C&SD)',
  seriesCode: 'Tables 130-06606A & 130-06606',
  frequency: 'Quarterly',
  origin: 'C&SD API',
  scoringRole: 'Core HK population wealth & consumer spending context',
  sourceLinks: [
    ...csdTableLinks('130-06606A', 'Household Income Excl. FDH'),
    ...csdTableLinks('130-06606', 'Household Income Incl. FDH'),
  ],
};

export const WAGE_GENDER_AGE_DETAIL: IndicatorDetail = {
  id: 'wage_gender_age',
  title: 'Monthly Employment Earnings by Gender & Age Group',
  subtitle: '3-month moving average median monthly earnings (HK$) across Male, Female & 6 career age cohorts',
  whatItMeasures:
    'Compares median monthly employment earnings by sex (Male vs. Female + Gender Pay Gap %) and across six age brackets (15–24 through 60+), with a live Excl. FDH / Incl. FDH toggle.',
  calculationMethod:
    'Compiled from C&SD’s General Household Survey (Table 210-06314A excluding FDH; Table 210-06314 including FDH). Gender Pay Gap (%) = ((Male − Female) / Male) × 100.',
  formula: 'Gender Pay Gap (%) = ((Male Median − Female Median) / Male Median) × 100',
  businessImplication:
    'Because ~350k Foreign Domestic Helpers in Hong Kong are predominantly female at statutory minimum allowable wage, toggling to "Excl. FDH" reveals the true local resident gender pay gap and peak prime-age (35–54) consumer earning power.',
  sourceName: 'Census and Statistics Department (C&SD)',
  seriesCode: 'Tables 210-06314A & 210-06314',
  frequency: 'Monthly (3-Month Moving Average)',
  origin: 'C&SD API',
  scoringRole: 'Demographic income distribution & FDH adjustment lens',
  sourceLinks: [
    ...csdTableLinks('210-06314A', 'Earnings by Age & Sex Excl. FDH'),
    ...csdTableLinks('210-06314', 'Earnings by Age & Sex Incl. FDH'),
  ],
};

export const WAGE_OCCUPATION_DETAIL: IndicatorDetail = {
  id: 'wage_occupation',
  title: 'Monthly Employment Earnings by Job Position / Occupation',
  subtitle: 'Median monthly earnings (HK$) across all major Hong Kong occupational groups by sex',
  whatItMeasures:
    'Ranks Hong Kong’s 8 core occupational tiers—from Managers and Professionals down to Clerical, Services & Sales, Craft, Machine Operators, and Elementary Occupations—with Male/Female splits and annual trends.',
  calculationMethod:
    'Compiled from C&SD’s General Household Survey (Table 210-06317A excluding FDH; Table 210-06317 including FDH).',
  businessImplication:
    'Quantifies corporate white-collar vs. frontline staffing costs across Hong Kong employers while highlighting how strongly FDHs affect the Elementary Occupations benchmark when included.',
  sourceName: 'Census and Statistics Department (C&SD)',
  seriesCode: 'Tables 210-06317A & 210-06317',
  frequency: 'Monthly (3-Month Moving Average) & Annual',
  origin: 'C&SD API',
  scoringRole: 'Job-tier wage structure & staffing cost reference',
  sourceLinks: [
    ...csdTableLinks('210-06317A', 'Earnings by Occupation Excl. FDH'),
    ...csdTableLinks('210-06317', 'Earnings by Occupation Incl. FDH'),
  ],
};

export const WAGE_INDUSTRY_COMPARE_DETAIL: IndicatorDetail = {
  id: 'wage_industry_compare',
  title: 'Employee Monthly Salaries Across Hong Kong Industries',
  subtitle: 'P25 / Median / P75 monthly wage spread (AEHS) and Gender-split median earnings by industry',
  whatItMeasures:
    'Provides two complementary industry salary views: (1) 25th, 50th (Median), and 75th percentile monthly employee wages across 16 Hong Kong industries from the Annual Earnings & Hours Survey (AEHS, which excludes live-in domestic helpers and civil servants), and (2) timely General Household Survey median earnings by industry & sex with live Excl./Incl. FDH toggle.',
  calculationMethod:
    'Combines C&SD Table 220-23015 (AEHS monthly wage percentiles, EMP_NATURE = Total) with Tables 210-06316A / 210-06316 (MMEE by industry and sex).',
  businessImplication:
    'Benchmarks cross-sector talent competition and labour-cost dispersion—showing how high-margin sectors (Finance, IT/Comms, Prof. Services) pull away from labour-intensive consumer sectors (Retail, F&B, Hotels).',
  sourceName: 'Census and Statistics Department (C&SD)',
  seriesCode: 'Tables 220-23015, 210-06316A & 210-06316',
  frequency: 'Annual (AEHS) & Monthly (GHS)',
  origin: 'C&SD API',
  scoringRole: 'Cross-industry wage dispersion & talent-cost benchmark',
  sourceLinks: [
    ...csdTableLinks('220-23015', 'AEHS Monthly Wage by Industry'),
    ...csdTableLinks('210-06316A', 'MMEE by Industry Excl. FDH'),
    ...csdTableLinks('210-06316', 'MMEE by Industry Incl. FDH'),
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
  global_us_equities: {
    whatItMeasures: 'Monthly performance of the S&P 500 and Nasdaq 100 indices rebased to 2019 = 100 for direct comparison.',
    calculationMethod: 'Month-end index closes rebased against their respective 2019 calendar-year averages (= 100).',
    businessImplication: 'Sets global risk appetite, equity valuation multiples, and AI/tech hardware capex momentum that directly spill over into HKEX capital flows and Hong Kong’s semiconductor re-export cycle.',
  },
  global_china_equities: {
    whatItMeasures: 'Month-end index levels for Mainland China’s flagship CSI 300 and Shanghai Composite benchmarks.',
    calculationMethod: 'Official month-end closing levels of CSI 300 (000300.SH) and Shanghai Composite (000001.SH).',
    businessImplication: 'Primary barometer of Mainland household wealth, corporate earnings, and policy stimulus—closely linked to Southbound Stock Connect inflows, HKEX IPO activity, and Mainland visitor spending in Hong Kong.',
  },
  global_us_treasury: {
    whatItMeasures: 'Month-end yields on 10-Year and 2-Year U.S. Treasury securities from the official U.S. Treasury Par Yield Curve.',
    calculationMethod: 'Aggregated to month-end from official U.S. Department of the Treasury daily yield-curve CSV releases.',
    businessImplication: 'Under Hong Kong’s USD Linked Exchange Rate System, U.S. yields directly anchor HKD HIBOR, mortgage funding costs, developer refinancing spreads, and insurance investment yields.',
    keyThreshold: 'Lower US yields ease HKD funding & property cap-rate pressure',
  },
  global_fx_cny_jpy: {
    whatItMeasures: 'Month-end USD/CNY exchange rate alongside HKD per 100 Japanese Yen.',
    calculationMethod: 'Derived from HKMA end-of-month spot exchange rates (Table 6.1.1): USD/CNY = (HKD/USD) ÷ (HKD/CNY); HKD per 100 JPY = (HKD/JPY) × 100.',
    businessImplication: 'Because HKD is pegged to USD, a weaker RMB (higher USD/CNY) or weaker Yen (lower HKD/100 JPY) makes Shenzhen and Japan sharply cheaper for Hong Kong residents—accelerating retail/F&B outbound leakage while dampening Mainland tourists’ HKD purchasing power.',
  },
  global_wti_oil: {
    whatItMeasures: 'Monthly West Texas Intermediate (WTI) crude oil benchmark price in USD per barrel.',
    calculationMethod: 'Combines IMF Primary Commodity Price System (PCPS) historical monthly WTI averages with live NYMEX WTI futures (CL) month-end closes for recent months.',
    businessImplication: 'Key cost driver for Cathay Pacific / HKIA aviation fuel, shipping freight rates, electricity tariff fuel-clause surcharges, and headline Hong Kong CPI.',
  },
  global_gold_price: {
    whatItMeasures: 'Monthly global spot Gold price in USD per troy ounce.',
    calculationMethod: 'Combines IMF PCPS monthly Gold price history with live physical-gold-backed spot market closes (PAXG/USD) for up-to-the-month tracking.',
    businessImplication: 'Directly affects Hong Kong’s major jewellery & gold retailers (Chow Tai Fook, Luk Fook) — surging gold prices lift store ticket values and safe-haven demand but can temporarily compress gold-gram volumes.',
  },
  global_bitcoin: {
    whatItMeasures: 'Monthly Bitcoin (BTC/USD) spot price from 2015 to latest.',
    calculationMethod: 'Combines Kraken historical monthly closes (2015–2017) with Binance BTC/USDT monthly closes (2017–Latest).',
    businessImplication: 'High-beta barometer of global USD liquidity and risk sentiment, increasingly relevant to Hong Kong’s SFC-licensed virtual-asset exchanges and HKEX spot crypto ETFs.',
  },
  wages_payroll_real_vs_nominal: {
    whatItMeasures: 'Quarterly Indices of Payroll per Person Engaged across all surveyed Hong Kong industries: CPI-adjusted Real Payroll (employee purchasing power) vs. Nominal Payroll (corporate wage bill), base Q1 1999 = 100.',
    calculationMethod: 'Compiled by C&SD’s Labour Earnings Survey (Table 220-19022 Real & Table 220-19021 Nominal), covering basic wages, overtime, bonuses, and allowances (excludes live-in domestic helpers).',
    businessImplication: 'Captures the dual impact of wages in Hong Kong: positive Real Payroll growth strengthens household retail & dining purchasing power, while rapid Nominal Payroll growth raises operating cost pressure on employers.',
  },
  wages_median_hh_income: {
    whatItMeasures: 'Quarterly territory-wide Median Monthly Domestic Household Income in Hong Kong (HK$), comparing Excluding FDH vs. Including FDH.',
    calculationMethod: 'Compiled by C&SD’s General Household Survey (Tables 130-06606A & 130-06606).',
    businessImplication: 'Headline measure of Hong Kong household wealth flow supporting mortgage servicing, retail consumption, travel, and insurance/investment savings.',
  },
  wages_median_earnings: {
    whatItMeasures: 'Monthly (3-month moving average) Median Monthly Employment Earnings of all employed persons in Hong Kong (HK$), comparing Excluding FDH vs. Including FDH.',
    calculationMethod: 'Compiled by C&SD’s General Household Survey (Tables 210-06314A & 210-06314).',
    businessImplication: 'Timeliest monthly gauge of individual worker income growth across Hong Kong’s labour market—excluding FDHs strips out ~350k statutory-minimum-wage helpers to show true resident earnings.',
  },
};

export function getIndicatorDetail(series: SeriesItem): IndicatorDetail {
  const custom = CUSTOM_DETAILS[series.id] ?? {};
  const isBasket = series.id.endsWith('_hkex_basket');
  const isEstablishments = series.id.endsWith('_establishments');
  const isPayrollCost = series.id.endsWith('_payroll_cost');
  const isEmployeeWage = series.id.endsWith('_employee_wage');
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
        : isEstablishments
          ? `Annual number of active Hong Kong business establishments in this sector grouped into major HSIC sub-categories from C&SD Table 215-16010.`
          : isPayrollCost
            ? `Quarterly Nominal Index of Payroll per Person Engaged (Q1 1999 = 100) for this industry division—tracking total employer labour cost per worker including base pay, overtime, and bonuses.`
            : isEmployeeWage
              ? `Annual monthly employee salary distribution (Median 50th percentile, plus 75th/25th percentiles or format peers in HK$) for workers employed in this Hong Kong industry.`
              : `Tracks ${series.title.toLowerCase()} for Hong Kong (${series.unit}), updated from official statistical releases.`),
    calculationMethod:
      custom.calculationMethod ??
      (isBasket
        ? 'Chain-linked equal-weighted monthly return index of active constituent closing prices, rebased so the 2019 calendar-year average equals 100. Newly listed constituents (such as FWD Group 1828.HK in Jul 2025) are dynamically linked from their listing month.'
        : isEstablishments
          ? 'Aggregates 6-digit HSIC industry sub-class active establishment counts (sv = EST) from C&SD Table 215-16010 into meaningful sector sub-categories (bars show sector total; lines show each major sub-category).'
          : isPayrollCost
            ? 'Reported quarterly by C&SD’s Labour Earnings Survey (Table 220-19023, NIPCP, Q1 1999 = 100), covering commercial employers in Hong Kong (excludes live-in domestic helpers). Note that Q1 figures often show seasonal Lunar New Year bonus spikes.'
            : isEmployeeWage
              ? 'Reported annually by C&SD’s Annual Earnings and Hours Survey (Table 220-23015, EMP_NATURE = Total), covering employees in Hong Kong excluding government employees and live-in domestic helpers.'
              : `Reported directly by ${series.sourceName} (${series.sourceCode}) on a ${series.frequency} schedule. YoY and period-over-period deltas are computed strictly from non-missing observations without zero-fill fabrication.`),
    formula: custom.formula,
    businessImplication:
      custom.businessImplication ??
      (isBasket
        ? 'Forward-looking market pricing of corporate earnings expectations, valuation multiples, and capital flows across Hong Kong’s listed sector leaders.'
        : isEstablishments
          ? 'Measures net business formation vs. consolidation across sub-sectors—revealing where new firms are expanding or where competitive pressure is pruning active establishments.'
          : isPayrollCost
            ? 'Direct measure of corporate payroll-cost inflation in this sector; faster growth than revenue receipts squeezes operating margins, especially in labour-intensive industries.'
            : isEmployeeWage
              ? 'Benchmarks actual HK$ monthly compensation paid to employees in this industry—showing entry-level (P25), typical (Median), and senior (P75) staffing cost tiers.'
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
