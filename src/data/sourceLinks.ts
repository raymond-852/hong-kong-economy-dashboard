import type { SeriesItem, SourceLink } from '../types';

const HKMA_MSB_BASE =
  'https://www.hkma.gov.hk/eng/data-publications-and-research/data-and-statistics/monthly-statistical-bulletin/';
const HKMA_XLS_BASE =
  'https://www.hkma.gov.hk/media/eng/doc/market-data-and-statistics/monthly-statistical-bulletin/';

export function csdTableLinks(tableId: string, shortName?: string): SourceLink[] {
  const tag = shortName ? `${shortName} (${tableId})` : `Table ${tableId}`;
  return [
    {
      label: `${tag} — Excel (.xlsx)`,
      url: `https://www.censtatd.gov.hk/en/web_table.html?id=${encodeURIComponent(tableId)}&full_series=1&download_excel=1`,
      format: 'excel',
    },
    {
      label: `${tag} — Web Table`,
      url: `https://www.censtatd.gov.hk/en/web_table.html?id=${encodeURIComponent(tableId)}`,
      format: 'page',
    },
  ];
}

function hkmaTableLinks(
  fileName: string,
  sectionAnchor: string,
  label: string
): SourceLink[] {
  const ext = fileName.endsWith('.xlsx') ? '.xlsx' : '.xls';
  return [
    {
      label: `${label} — Excel (${ext})`,
      url: `${HKMA_XLS_BASE}${fileName}`,
      format: 'excel',
    },
    {
      label: `${label} — Bulletin Section`,
      url: `${HKMA_MSB_BASE}#${sectionAnchor}`,
      format: 'page',
    },
  ];
}

const CUSTOM_SERIES_LINKS: Record<string, SourceLink[]> = {
  macro_cpi_yoy: [
    ...csdTableLinks('510-60001A', 'Composite CPI'),
    ...csdTableLinks('510-60002', 'Underlying CPI'),
  ],
  macro_hibor_1m: [
    ...hkmaTableLinks('T060301.xls', 'section6_3', 'HIBOR (Table 6.3.1)'),
    ...hkmaTableLinks('T060402.xls', 'section6_4', 'HKD Interest Rates (Table 6.4.2)'),
  ],
  macro_usdhkd: hkmaTableLinks('T060101.xls', 'section6_1', 'Exchange Rates (Table 6.1.1)'),
  macro_hsi: [
    {
      label: 'Hang Seng Index Official Page',
      url: 'https://www.hsi.com.hk/eng/indexes/all-indexes/hsi',
      format: 'page',
    },
    {
      label: 'HKEX Market Data',
      url: 'https://www.hkex.com.hk/Market-Data/Securities-Prices/Equities',
      format: 'page',
    },
  ],
  finance_deposits_loans: [
    ...hkmaTableLinks('T0302.xls', 'section3_2', 'Customer Deposits (Table 3.2)'),
    ...hkmaTableLinks('T030401.xls', 'section3_4', 'Loans & Advances (Table 3.4.1)'),
  ],
  finance_monetary_base: [
    ...hkmaTableLinks('T0101.xls', 'section1_1', 'Monetary Statistics (Table 1.1)'),
    {
      label: 'HKMA Daily Monetary Base — Open API',
      url: 'https://apidocs.hkma.gov.hk/documentation/market-data-and-statistics/daily-monetary-statistics/daily-figures-monetary-base/',
      format: 'page',
    },
  ],
  finance_hkex_mktcap: [
    ...csdTableLinks('340-95003', 'HKEX Securities Market Stats'),
    ...hkmaTableLinks('T0103.xls', 'section1_3', 'Capital Market Statistics (Table 1.3)'),
    {
      label: 'SFC Table A1 — Stock Market Highlights (.xlsx)',
      url: 'https://www.sfc.hk/-/media/EN/files/SOM/MarketStatistics/a01x.xlsx',
      format: 'excel',
    },
  ],
  tech_ai_export_share: [
    ...csdTableLinks('410-50032', 'SITC 75+77 Exports'),
    ...csdTableLinks('410-50001', 'Total Exports'),
  ],
  prop_dom_price: [
    {
      label: 'Domestic Price Index — Excel (.xls)',
      url: 'https://www.rvd.gov.hk/doc/en/statistics/his_data_4.xls',
      format: 'excel',
    },
    {
      label: 'Domestic Rental Index — Excel (.xls)',
      url: 'https://www.rvd.gov.hk/doc/en/statistics/his_data_3.xls',
      format: 'excel',
    },
    {
      label: 'RVD Property Market Statistics',
      url: 'https://www.rvd.gov.hk/en/publications/property_market_statistics.html',
      format: 'page',
    },
  ],
  prop_comm_price: [
    {
      label: 'Private Offices Price Index — Excel (.xls)',
      url: 'https://www.rvd.gov.hk/doc/en/statistics/his_data_9.xls',
      format: 'excel',
    },
    {
      label: 'Private Retail Price & Rent — Excel (.xls)',
      url: 'https://www.rvd.gov.hk/doc/en/statistics/his_data_12.xls',
      format: 'excel',
    },
    {
      label: 'RVD Property Market Statistics',
      url: 'https://www.rvd.gov.hk/en/publications/property_market_statistics.html',
      format: 'page',
    },
  ],
  prop_bank_loans: hkmaTableLinks('T030501.xls', 'section3_5', 'Loans by Sector (Table 3.5.1)'),
  tourism_hotel_occupancy: [
    {
      label: 'Hotel Occupancy — CSV',
      url: 'https://www.tourism.gov.hk/datagovhk/hotelroomoccupancy/hotel_room_occupancy_rate_monthly_en.csv',
      format: 'csv',
    },
    {
      label: 'DATA.GOV.HK Dataset Page',
      url: 'https://data.gov.hk/en-data/dataset/hk-cstb-cstb_tc-tc-hotel-room-occupancy-rate',
      format: 'page',
    },
  ],
  fnb_weekend_cross_border: [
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
  debt_hh_to_gdp: [
    {
      label: 'BIS HK Household Debt — CSV',
      url: 'https://stats.bis.org/api/v1/data/WS_TC/Q.HK.H.A.M.770.A?format=csv',
      format: 'csv',
    },
    {
      label: 'BIS Total Credit Data Portal',
      url: 'https://data.bis.org/topics/TOTAL_CREDIT',
      format: 'page',
    },
  ],
  debt_dsr: [
    {
      label: 'BIS HK Debt Service Ratio — CSV',
      url: 'https://stats.bis.org/api/v1/data/WS_DSR/Q.HK.P?format=csv',
      format: 'csv',
    },
    {
      label: 'BIS Debt Service Ratios Portal',
      url: 'https://data.bis.org/topics/DSR',
      format: 'page',
    },
  ],
  debt_neg_equity: hkmaTableLinks('T0316.xlsx', 'section3_16', 'Negative Equity Mortgages (Table 3.16)'),
  debt_mortgage_drawn: hkmaTableLinks('T0307.xlsx', 'section3_7', 'Residential Mortgage Survey (Table 3.7)'),
  debt_mortgage_delinq: hkmaTableLinks('T0307.xlsx', 'section3_7', 'Residential Mortgage Survey (Table 3.7)'),
  debt_cc_stress: hkmaTableLinks('T0308.xls', 'section3_8', 'Credit Card Lending Survey (Table 3.8)'),
  tech_hkex_basket: [
    {
      label: 'HKEX Equities Market Data',
      url: 'https://www.hkex.com.hk/Market-Data/Securities-Prices/Equities',
      format: 'page',
    },
    {
      label: 'Hang Seng TECH Index Official Page',
      url: 'https://www.hsi.com.hk/eng/indexes/all-indexes/hstech',
      format: 'page',
    },
  ],
  insurance_ia_lt_nb: [
    {
      label: 'Insurance Authority Provisional Statistics',
      url: 'https://www.ia.org.hk/en/infocenter/statistics/market_2.html',
      format: 'page',
    },
  ],
  global_us_equities: [
    {
      label: 'S&P 500 Official Index Page',
      url: 'https://www.spglobal.com/spdji/en/indices/equity/sp-500/',
      format: 'page',
    },
    {
      label: 'Nasdaq-100 Index Overview',
      url: 'https://www.nasdaq.com/market-activity/index/ndx',
      format: 'page',
    },
  ],
  global_china_equities: [
    {
      label: 'CSI 300 Official Index Page',
      url: 'https://www.csindex.com.cn/#/indices/family/detail?indexCode=000300',
      format: 'page',
    },
    {
      label: 'Shanghai Stock Exchange Market Data',
      url: 'https://english.sse.com.cn/markets/indices/data/list/',
      format: 'page',
    },
  ],
  global_us_treasury: [
    {
      label: 'US Treasury Par Yield Curve — CSV (Current Year)',
      url: 'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/2026/all?type=daily_treasury_yield_curve&field_tdr_date_value=2026&page&_format=csv',
      format: 'csv',
    },
    {
      label: 'US Treasury Interest Rates Portal',
      url: 'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve&field_tdr_date_value=2026',
      format: 'page',
    },
  ],
  global_fx_cny_jpy: hkmaTableLinks('T060101.xls', 'section6_1', 'Exchange Rates (Table 6.1.1)'),
  global_wti_oil: [
    {
      label: 'IMF Primary Commodity Prices (WTI) — DBnomics',
      url: 'https://db.nomics.world/IMF/PCPS/M.W00.POILWTI.USD',
      format: 'page',
    },
    {
      label: 'US EIA Crude Oil Spot Prices',
      url: 'https://www.eia.gov/dnav/pet/pet_pri_spt_s1_m.htm',
      format: 'page',
    },
  ],
  global_gold_price: [
    {
      label: 'IMF Primary Commodity Prices (Gold) — DBnomics',
      url: 'https://db.nomics.world/IMF/PCPS/M.W00.PGOLD.USD',
      format: 'page',
    },
    {
      label: 'World Gold Council Gold Price Hub',
      url: 'https://www.gold.org/goldhub/data/gold-prices',
      format: 'page',
    },
  ],
  global_bitcoin: [
    {
      label: 'HKEX Virtual Asset Spot ETFs',
      url: 'https://www.hkex.com.hk/Products/Securities/Exchange-Traded-Products?sc_lang=en',
      format: 'page',
    },
    {
      label: 'Binance BTC/USDT Historical Data',
      url: 'https://www.binance.com/en/trade/BTC_USDT',
      format: 'page',
    },
  ],
};

export function getSourceLinksForSeries(
  series: Pick<SeriesItem, 'id' | 'origin' | 'sourceCode'>
): SourceLink[] {
  if (CUSTOM_SERIES_LINKS[series.id]) {
    return CUSTOM_SERIES_LINKS[series.id];
  }

  // Extract all C&SD table IDs (e.g. 310-31003, 510-60001A, 620-67002)
  const csdMatches = series.sourceCode.match(/\b\d{3}-\d{5}[A-Z]?\b/g);
  if (csdMatches && csdMatches.length > 0) {
    const uniqueIds = Array.from(new Set(csdMatches));
    return uniqueIds.flatMap((tid) => csdTableLinks(tid));
  }

  if (series.origin.includes('HKMA')) {
    return [
      {
        label: 'HKMA Monthly Statistical Bulletin',
        url: HKMA_MSB_BASE,
        format: 'page',
      },
    ];
  }

  if (series.id.endsWith('_hkex_basket')) {
    return [
      {
        label: 'HKEX Equities Market Data',
        url: 'https://www.hkex.com.hk/Market-Data/Securities-Prices/Equities',
        format: 'page',
      },
      {
        label: 'Hang Seng Index Official Page',
        url: 'https://www.hsi.com.hk/eng/indexes/all-indexes/hsi',
        format: 'page',
      },
    ];
  }

  return [];
}
