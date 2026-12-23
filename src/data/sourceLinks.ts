import type { SeriesItem, SourceLink } from '../types';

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

const HKMA_BULLETIN_LINKS: SourceLink[] = [
  {
    label: 'HKMA Monthly Statistical Bulletin (Excel Tables)',
    url: 'https://www.hkma.gov.hk/eng/data-publications-and-research/data-and-statistics/monthly-statistical-bulletin/',
    format: 'page',
  },
  {
    label: 'HKMA Open Data API Portal',
    url: 'https://apidocs.hkma.gov.hk/',
    format: 'page',
  },
];

const CUSTOM_SERIES_LINKS: Record<string, SourceLink[]> = {
  macro_cpi_yoy: [
    ...csdTableLinks('510-60001A', 'Composite CPI'),
    ...csdTableLinks('510-60002', 'Underlying CPI'),
  ],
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
    return HKMA_BULLETIN_LINKS;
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
