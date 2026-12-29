import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type {
  IndicatorDetail,
  IndustryMeta,
  NumberedPolicyEvent,
  Scorecard,
  SeriesItem,
  SourceLink,
} from '../types';
import {
  CONSTITUENTS_ZH,
  EXTRA_SERIES_ZH,
  INDUSTRIES_ZH,
  ORIGINS_ZH,
  SERIES_ZH,
  SOURCE_NAMES_ZH,
  UNITS_ZH,
} from './seriesZh';
import { EVENTS_ZH, STATIC_DETAILS_ZH } from './domainZh';
import { UI_STRINGS, type Lang } from './ui';

const STORAGE_KEY = 'hk-pulse-lang';

function resolveInitialLang(): Lang {
  if (typeof window === 'undefined') return 'en';
  try {
    const params = new URLSearchParams(window.location.search);
    const q = (params.get('lang') ?? '').toLowerCase();
    if (q === 'zh' || q === 'zh-hk' || q === 'zh-tw' || q === 'tc') return 'zh-HK';
    if (q === 'en') return 'en';
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'zh-HK' || stored === 'en') return stored;
  } catch {
    // ignore storage access issues
  }
  return 'en';
}

interface I18nContextValue {
  lang: Lang;
  isZh: boolean;
  setLang: (next: Lang) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  localizeStatus: (status: 'Expanding' | 'Stable' | 'Contracting') => string;
  localizeUnit: (unit: string) => string;
  localizeOrigin: (origin: string) => string;
  localizeSourceName: (sourceName: string) => string;
  localizeExtraName: (name: string) => string;
  localizeIndustry: (ind: IndustryMeta) => IndustryMeta;
  localizeSeries: (s: SeriesItem) => SeriesItem;
  localizeScorecard: (sc: Scorecard, seriesMap?: Map<string, SeriesItem>) => Scorecard;
  localizeEvent: (ev: NumberedPolicyEvent) => NumberedPolicyEvent;
  localizeSourceLinks: (links: SourceLink[]) => SourceLink[];
  localizeDetail: (detail: IndicatorDetail) => IndicatorDetail;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(resolveInitialLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === 'zh-HK' ? 'zh-Hant-HK' : 'en';
    document.title =
      lang === 'zh-HK'
        ? '香港經濟脈搏 — 企業營商前景儀表板'
        : 'Hong Kong Economy Pulse — Corporate Business Prospects';
  }, [lang]);

  const isZh = lang === 'zh-HK';

  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      const entry = UI_STRINGS[key];
      let text = entry ? (isZh ? entry.zh : entry.en) : key;
      if (params) {
        for (const [k, v] of Object.entries(params)) {
          text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        }
      }
      return text;
    },
    [isZh]
  );

  const localizeStatus = useCallback(
    (status: 'Expanding' | 'Stable' | 'Contracting'): string => {
      if (!isZh) return status;
      if (status === 'Expanding') return '擴張';
      if (status === 'Contracting') return '收縮';
      return '平穩';
    },
    [isZh]
  );

  const localizeUnit = useCallback(
    (unit: string): string => (isZh ? UNITS_ZH[unit] ?? unit : unit),
    [isZh]
  );

  const localizeOrigin = useCallback(
    (origin: string): string => (isZh ? ORIGINS_ZH[origin] ?? origin : origin),
    [isZh]
  );

  const localizeSourceName = useCallback(
    (sourceName: string): string => (isZh ? SOURCE_NAMES_ZH[sourceName] ?? sourceName : sourceName),
    [isZh]
  );

  const localizeExtraName = useCallback(
    (name: string): string => (isZh ? EXTRA_SERIES_ZH[name] ?? name : name),
    [isZh]
  );

  const localizeIndustry = useCallback(
    (ind: IndustryMeta): IndustryMeta => {
      if (!isZh) return ind;
      const tr = INDUSTRIES_ZH[ind.id];
      if (!tr) return ind;
      return {
        ...ind,
        name: tr.name,
        shortName: tr.shortName,
        description: tr.description,
      };
    },
    [isZh]
  );

  const localizeSeries = useCallback(
    (s: SeriesItem): SeriesItem => {
      if (!isZh) return s;
      const tr = SERIES_ZH[s.id];
      return {
        ...s,
        title: tr?.title ?? s.title,
        subtitle: tr?.subtitle ?? s.subtitle,
        unit: UNITS_ZH[s.unit] ?? s.unit,
        sourceName: SOURCE_NAMES_ZH[s.sourceName] ?? s.sourceName,
        origin: ORIGINS_ZH[s.origin] ?? s.origin,
        extraSeries: s.extraSeries?.map((ex) => ({
          ...ex,
          name: EXTRA_SERIES_ZH[ex.name] ?? ex.name,
        })),
        constituents: s.constituents?.map((c) => ({
          ...c,
          ticker: CONSTITUENTS_ZH[c.ticker] ?? c.ticker,
        })),
      };
    },
    [isZh]
  );

  const localizeScorecard = useCallback(
    (sc: Scorecard, seriesMap?: Map<string, SeriesItem>): Scorecard => {
      if (!isZh) return sc;
      const indTr = INDUSTRIES_ZH[sc.industryId];
      const pk = sc.primaryKpi;
      const localizedPk = pk
        ? {
            ...pk,
            label: SERIES_ZH[pk.seriesId]?.title ?? pk.label,
            unit: UNITS_ZH[pk.unit] ?? pk.unit,
          }
        : null;

      // Localize auto-generated takeaway sentence cleanly
      let takeawayZh = sc.takeaway;
      const match = sc.takeaway.match(
        /^(Positive momentum led by|Headwinds reflected in|Mixed conditions anchored by)\s+(.+?)\s+\(([^)]+)\s+YoY\)\.$/
      );
      if (match) {
        const [, prefix, engTitle, deltaRaw] = match;
        let zhTitle = engTitle;
        if (seriesMap) {
          for (const s of seriesMap.values()) {
            if (s.title === engTitle && SERIES_ZH[s.id]?.title) {
              zhTitle = SERIES_ZH[s.id].title;
              break;
            }
          }
        }
        const zhDelta = deltaRaw.replace(' pp', ' 百分點');
        if (prefix.startsWith('Positive')) {
          takeawayZh = `由「${zhTitle}」（按年 ${zhDelta}）帶動擴張勢頭。`;
        } else if (prefix.startsWith('Headwinds')) {
          takeawayZh = `「${zhTitle}」（按年 ${zhDelta}）反映下行壓力。`;
        } else {
          takeawayZh = `市況個別發展，以「${zhTitle}」（按年 ${zhDelta}）為主要錨點。`;
        }
      } else if (sc.takeaway.includes('Tracking official')) {
        takeawayZh = '追蹤香港官方結構及市場指標。';
      }

      return {
        ...sc,
        name: indTr?.name ?? sc.name,
        shortName: indTr?.shortName ?? sc.shortName,
        description: indTr?.description ?? sc.description,
        primaryKpi: localizedPk,
        takeaway: takeawayZh,
      };
    },
    [isZh]
  );

  const localizeEvent = useCallback(
    (ev: NumberedPolicyEvent): NumberedPolicyEvent => {
      if (!isZh) return ev;
      const tr = EVENTS_ZH[ev.id];
      if (!tr) return ev;
      return {
        ...ev,
        title: tr.title,
        shortLabel: tr.shortLabel,
        category: tr.category,
        summary: tr.summary,
        businessImpact: tr.businessImpact,
      };
    },
    [isZh]
  );

  const localizeSourceLinks = useCallback(
    (links: SourceLink[]): SourceLink[] => {
      if (!isZh) return links;
      return links.map((link) => {
        let url = link.url;
        if (url.includes('censtatd.gov.hk/en/')) {
          url = url.replace('censtatd.gov.hk/en/', 'censtatd.gov.hk/tc/');
        } else if (url.includes('hkma.gov.hk/eng/')) {
          url = url.replace('hkma.gov.hk/eng/', 'hkma.gov.hk/chi/');
        } else if (url.includes('rvd.gov.hk/en/')) {
          url = url.replace('rvd.gov.hk/en/', 'rvd.gov.hk/tc/');
        } else if (url.includes('data.gov.hk/en-data/')) {
          url = url.replace('data.gov.hk/en-data/', 'data.gov.hk/tc-data/');
        }
        const label = link.label
          .replace(' — Excel (.xlsx)', ' — Excel (.xlsx)')
          .replace(' — Excel (.xls)', ' — Excel (.xls)')
          .replace(' — Web Table', ' — 統計表網頁')
          .replace(' — Bulletin Section', ' — 月報章節')
          .replace('DATA.GOV.HK Dataset Page', '資料一線通數據專頁')
          .replace('RVD Property Market Statistics', '差估署物業市場統計')
          .replace('HKEX Equities Market Data', '港交所證券市場數據')
          .replace('Hang Seng Index Official Page', '恒生指數官方網頁')
          .replace('Hang Seng TECH Index Official Page', '恒生科技指數官方網頁')
          .replace('US Treasury Interest Rates Portal', '美國財政部孳息率專頁')
          .replace('Table ', '統計表 ');
        return { ...link, url, label };
      });
    },
    [isZh]
  );

  const localizeDetail = useCallback(
    (detail: IndicatorDetail): IndicatorDetail => {
      if (!isZh) return detail;
      const staticTr = STATIC_DETAILS_ZH[detail.id];
      const seriesTr = SERIES_ZH[detail.id];
      const localizedLinks = detail.sourceLinks ? localizeSourceLinks(detail.sourceLinks) : undefined;

      if (staticTr) {
        return {
          ...detail,
          title: staticTr.title,
          subtitle: staticTr.subtitle ?? detail.subtitle,
          whatItMeasures: staticTr.whatItMeasures,
          calculationMethod: staticTr.calculationMethod,
          formula: staticTr.formula ?? detail.formula,
          businessImplication: staticTr.businessImplication,
          keyThreshold: staticTr.keyThreshold ?? detail.keyThreshold,
          specialNote: staticTr.specialNote ?? detail.specialNote,
          sourceName: SOURCE_NAMES_ZH[detail.sourceName] ?? detail.sourceName,
          origin: ORIGINS_ZH[detail.origin] ?? detail.origin,
          frequency: staticTr.frequency ?? detail.frequency,
          scoringRole: staticTr.scoringRole ?? detail.scoringRole,
          sourceLinks: localizedLinks,
        };
      }

      const freqZh =
        detail.frequency === 'Monthly'
          ? '每月'
          : detail.frequency === 'Quarterly'
            ? '每季'
            : detail.frequency === 'Annual'
              ? '每年'
              : detail.frequency;

      const scoringZh = detail.scoringRole.includes('Informational')
        ? '參考背景指標（權重 0.0 — 不影響板塊評分）'
        : detail.scoringRole.includes('Higher values')
          ? `數值上升／按年正增長屬正面貢獻（${detail.scoringRole.match(/weight [0-9.]+/)?.[0].replace('weight', '權重') ?? ''}）`
          : detail.scoringRole.includes('Lower values')
            ? `數值下降／按年負增長屬正面貢獻（${detail.scoringRole.match(/weight [0-9.]+/)?.[0].replace('weight', '權重') ?? ''}）`
            : detail.scoringRole;

      const isBasket = detail.id.endsWith('_hkex_basket');
      const isEst = detail.id.endsWith('_establishments');
      const isPayroll = detail.id.endsWith('_payroll_cost');
      const isWage = detail.id.endsWith('_employee_wage');
      const zhTitle = seriesTr?.title ?? detail.title;
      const zhSub = seriesTr?.subtitle ?? detail.subtitle;
      const zhSrc = SOURCE_NAMES_ZH[detail.sourceName] ?? detail.sourceName;

      return {
        ...detail,
        title: zhTitle,
        subtitle: zhSub,
        whatItMeasures: isBasket
          ? `追蹤該行業具代表性的香港交易所上市龍頭股等權重月度股價指數，並與大市基準對比。`
          : isEst
            ? `統計政府統計處表 215-16010 內該板塊按主要 HSIC 子類別分組的年度活躍商業機構單位數目。`
            : isPayroll
              ? `量度該行業就業人士人均名義薪金指數（1999 年第一季 = 100），涵蓋基本工資、超時補水及花紅，反映企業人工成本壓力。`
              : isWage
                ? `呈現該行業僱員的年度每月工資分佈（中位數及第 75／第 25 百分位數或細分類別對比，單位：港元）。`
                : `追蹤香港「${zhTitle}」的官方統計走勢，反映相關行業及經濟表現。`,
        calculationMethod: isBasket
          ? `採用活躍成份股月底收市價計算等權重連環回報指數，以 2019 全年平均 = 100 重設基準；新上市成份股於上市月份起自然銜接，絕不估算上市前股價。`
          : isEst
            ? `由政府統計處表 215-16010 的六位數 HSIC 行業細分機構數目彙總至各主要子類別（條柱為板塊總數，折線為各子類別走勢）。`
            : isPayroll
              ? `由政府統計處勞工收入統計調查（表 220-19023，NIPCP）按季發布（不包括外傭）；注意第一季常因農曆新年雙糧及花紅呈現季節性高位。`
              : isWage
                ? `由政府統計處收入及工時按年統計調查（表 220-23015）發布，涵蓋香港商業僱員（不包括政府公務員及留宿家庭傭工）。`
                : `直接採用「${zhSrc}」（${detail.seriesCode}）按${freqZh}發布的官方數據，按年及按期變動均嚴格按非缺失實數計算，絕不以零填補或估算。`,
        businessImplication: isBasket
          ? `反映資本市場對該行業香港上市龍頭企業盈利預期、估值倍數及資金流向的前瞻定價。`
          : isEst
            ? `衡量行業淨開業與結業整合趨勢，揭示各細分領域的擴張動力或競爭淘汰壓力。`
            : isPayroll
              ? `直接反映企業人工成本通脹；若薪金升幅快於業務收益增長，將對勞動密集企業的經營利潤率構成壓力。`
              : isWage
                ? `提供行業實際港元月薪基準，清楚顯示入門（P25）、中位數及高薪／資深（P75）各層級的人手成本。`
                : `為分析香港相關行業的需求強弱、定價能力或資產負債表狀況提供關鍵官方依據。`,
        specialNote: detail.specialNote
          ? detail.specialNote.includes('provisional')
            ? '差估署最新 1–2 個月數據屬臨時數字，隨土地註冊處登記完成後可能微調。'
            : detail.specialNote.includes('structural') || detail.specialNote.includes('Annual')
              ? '年度官方結構統計，每年隨政府統計處完成年度調查後更新一次。'
              : detail.specialNote
          : undefined,
        sourceName: zhSrc,
        origin: ORIGINS_ZH[detail.origin] ?? detail.origin,
        frequency: freqZh,
        scoringRole: scoringZh,
        sourceLinks: localizedLinks,
      };
    },
    [isZh, localizeSourceLinks]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      isZh,
      setLang,
      t,
      localizeStatus,
      localizeUnit,
      localizeOrigin,
      localizeSourceName,
      localizeExtraName,
      localizeIndustry,
      localizeSeries,
      localizeScorecard,
      localizeEvent,
      localizeSourceLinks,
      localizeDetail,
    }),
    [
      lang,
      isZh,
      setLang,
      t,
      localizeStatus,
      localizeUnit,
      localizeOrigin,
      localizeSourceName,
      localizeExtraName,
      localizeIndustry,
      localizeSeries,
      localizeScorecard,
      localizeEvent,
      localizeSourceLinks,
      localizeDetail,
    ]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside <I18nProvider>');
  }
  return ctx;
}
