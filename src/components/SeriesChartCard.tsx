import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Cloud, Database, Flag, HardDrive, Info, Maximize2 } from 'lucide-react';
import type { NumberedPolicyEvent, Observation, SeriesItem, Timeframe, ViewMode } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { SERIES_ZH } from '../i18n/seriesZh';
import type { Lang } from '../i18n/ui';
import { formatEventDateLabel, mapEventDateToFrequency, resolvePeriodRange } from '../utils/events';
import { downloadChartPng, downloadCsv } from '../utils/export';
import {
  filterByTimeframe,
  formatDelta,
  formatValue,
  getDeltaColorClass,
  getFreshnessMeta,
} from '../utils/format';
import { ChartModalShell } from './ChartModalShell';

const TIMEFRAMES: Timeframe[] = ['1Y', '3Y', '5Y', 'ALL'];

const PRIMARY_LABEL_MAP: Record<string, string> = {
  fnb_weekend_cross_border: 'Net Flow (Southbound − Northbound)',
  fnb_receipts_by_format: 'Chinese Restaurants',
  fnb_establishments_by_type: 'Total Establishments',
  prop_dom_price: 'Domestic Price Index',
  prop_comm_price: 'Grade A Office Price',
  macro_cpi_yoy: 'Composite CPI YoY',
  macro_hibor_1m: '1M HIBOR',
  finance_deposits_loans: 'Total Deposits (HK$T)',
  finance_monetary_base: 'Monetary Base (HK$B)',
  finance_bri_banking: 'Banking Receipts',
  insurance_net_premiums: 'Total Net Premiums',
  trade_merch_exports: 'Total Exports (HK$B)',
  trade_bri_logistics: 'Import/Export Trade',
  tech_ai_hw_exports: 'Total AI Hardware (75+77)',
  tech_bri_it: 'IT Services',
  tech_rd_expenditure: 'Total R&D',
  retail_luxury_vs_staples: 'Jewellery & Watches',
  tourism_visitor_arrivals: 'Total Arrivals',
  tourism_per_capita_spend: 'Overnight Visitors',
  debt_cc_stress: 'Charge-Off Ratio (%)',
  pop_unemployment: 'Unemployment Rate (%)',
  global_us_equities: 'S&P 500 (2019=100)',
  global_china_equities: 'CSI 300',
  global_us_treasury: 'US 10-Year Yield (%)',
  global_fx_cny_jpy: 'USD/CNY',
  global_wti_oil: 'WTI Crude Oil (USD/bbl)',
  global_gold_price: 'Gold Spot (USD/oz)',
  global_bitcoin: 'Bitcoin (BTC/USD)',
  finance_establishments: 'Total Finance Establishments',
  insurance_establishments: 'Total Insurance Establishments',
  trade_establishments: 'Total Trade & Logistics',
  tech_establishments: 'Total Tech & Telecom',
  property_establishments: 'Total Real Estate',
  retail_establishments: 'Total Retail Establishments',
  tourism_establishments: 'Total Tourism & Hospitality',
  wages_payroll_real_vs_nominal: 'Real Payroll Index (CPI-Adjusted)',
  wages_median_hh_income: 'Excl. FDH (HK$)',
  wages_median_earnings: 'Excl. FDH (HK$)',
  finance_payroll_cost: 'Banking / Fin. Intermediation',
  finance_employee_wage: 'Median Monthly Wage (HK$)',
  insurance_payroll_cost: 'Insurance Payroll Index',
  insurance_employee_wage: 'Median Monthly Wage (HK$)',
  trade_payroll_cost: 'Import & Export Trade',
  trade_employee_wage: 'Import/Export Median (HK$)',
  tech_payroll_cost: 'IT & Info Services',
  tech_employee_wage: 'Median Monthly Wage (HK$)',
  property_payroll_cost: 'Real Estate Payroll Index',
  property_employee_wage: 'Real Estate Median (HK$)',
  retail_payroll_cost: 'Retail Trade Payroll Index',
  retail_employee_wage: 'Retail Median (HK$)',
  tourism_payroll_cost: 'Accommodation / Hotels',
  tourism_employee_wage: 'Hotels Median (HK$)',
  fnb_payroll_cost: 'F&B Services Payroll Index',
  fnb_employee_wage: 'All F&B Median (HK$)',
};

function buildSeriesOption(params: {
  series: SeriesItem;
  visibleObs: Observation[];
  accentColor: string;
  viewMode: ViewMode;
  events: NumberedPolicyEvent[];
  showEvents: boolean;
  isCompact: boolean;
  enableDataZoom: boolean;
  lang: Lang;
}): echarts.EChartsOption {
  const {
    series,
    visibleObs,
    accentColor,
    viewMode,
    events,
    showEvents,
    isCompact,
    enableDataZoom,
    lang,
  } = params;

  const isZh = lang === 'zh-HK';
  const dates = visibleObs.map((o) => o.date);
  const values = visibleObs.map((o) => {
    if (viewMode === 'yoy') return o.yoy;
    if (viewMode === 'pop') return o.pop;
    return o.value;
  });

  const isChangeMode = viewMode !== 'value';
  const popLabel =
    series.frequency === 'quarterly'
      ? isZh
        ? '按季'
        : 'QoQ'
      : series.frequency === 'annual'
        ? isZh
          ? '按年'
          : 'YoY'
        : isZh
          ? '按月'
          : 'MoM';
  const yoyLabel = isZh ? '按年' : 'YoY';
  const unitLabel = isChangeMode ? (series.isRate ? 'pp' : '%') : series.unit;
  const isBar = isChangeMode || series.chartType === 'bar';

  const hasNeutral50 =
    !isChangeMode && (series.unit.includes('50=Neutral') || series.unit.includes('50=中性'));
  const hasNeutral0 =
    !isChangeMode &&
    (series.unit.includes('0=Neutral') ||
      series.unit.includes('0=Balanced') ||
      series.unit.includes('0=中性') ||
      series.unit.includes('0=平衡'));
  const hasReplacement21 =
    !isChangeMode &&
    (series.unit.includes('2.1=Replacement') || series.unit.includes('2.1=更替'));
  const hasPegBand =
    !isChangeMode && (series.unit.includes('7.80=Mid') || series.unit.includes('7.80=中位'));

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markLineData: any[] = [];
  if (hasNeutral50) {
    markLineData.push({
      yAxis: 50,
      lineStyle: { color: '#64748b', width: 1.75, type: 'dotted' },
      label: {
        show: true,
        position: 'insideEndTop',
        formatter: isZh ? '50 中性' : '50 Neutral',
        color: '#475569',
        fontSize: isCompact ? 10 : 11,
        fontWeight: 600,
        backgroundColor: 'rgba(255,255,255,0.88)',
        padding: [2, 5],
        borderRadius: 4,
      },
    });
  } else if (hasNeutral0) {
    markLineData.push({
      yAxis: 0,
      lineStyle: { color: '#64748b', width: 1.5, type: 'dotted' },
      label: { show: false },
    });
  } else if (hasReplacement21) {
    markLineData.push({
      yAxis: 2.1,
      lineStyle: { color: '#64748b', width: 1.75, type: 'dotted' },
      label: {
        show: true,
        position: 'insideEndTop',
        formatter: isZh ? '2.1 更替水平' : '2.1 Replacement',
        color: '#475569',
        fontSize: isCompact ? 10 : 11,
        fontWeight: 600,
        backgroundColor: 'rgba(255,255,255,0.88)',
        padding: [2, 5],
        borderRadius: 4,
      },
    });
  } else if (hasPegBand) {
    markLineData.push(
      {
        yAxis: 7.75,
        lineStyle: { color: '#059669', width: 1.25, type: 'dotted' },
        label: {
          show: true,
          position: 'insideEndTop',
          formatter: isZh ? '7.75 強方' : '7.75 Strong',
          color: '#047857',
          fontSize: 10,
          fontWeight: 600,
        },
      },
      {
        yAxis: 7.85,
        lineStyle: { color: '#e11d48', width: 1.25, type: 'dotted' },
        label: {
          show: true,
          position: 'insideEndBottom',
          formatter: isZh ? '7.85 弱方' : '7.85 Weak',
          color: '#be123c',
          fontSize: 10,
          fontWeight: 600,
        },
      }
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markAreaData: any[] = [];
  const dateSet = new Set(dates);
  const eventsAtDate = new Map<string, NumberedPolicyEvent[]>();

  if (showEvents && events.length > 0 && dates.length > 0) {
    let placedVertical = 0;
    let placedPeriod = 0;
    for (const ev of events) {
      if (ev.kind === 'period') {
        const range = resolvePeriodRange(ev, dates, series.frequency);
        if (range) {
          const periodOffsetY = (placedPeriod % 2) * (isCompact ? 13 : 15);
          placedPeriod += 1;
          markAreaData.push([
            {
              name: isCompact ? `#${ev.badgeIndex}` : ev.shortLabel,
              xAxis: range[0],
              itemStyle: { color: `${ev.color}14` },
              label: {
                show: true,
                position: 'insideTop',
                offset: [0, periodOffsetY],
                color: ev.color,
                fontSize: isCompact ? 9 : 10,
                fontWeight: 600,
                padding: [2, 4],
              },
            },
            { xAxis: range[1] },
          ]);
        }
      } else if (ev.kind === 'point' && ev.date) {
        const mapped = mapEventDateToFrequency(ev.date, series.frequency);
        if (dateSet.has(mapped)) {
          const list = eventsAtDate.get(mapped) ?? [];
          list.push(ev);
          eventsAtDate.set(mapped, list);

          const staggerOffset = (placedVertical % 2) * (isCompact ? 14 : 16);
          placedVertical += 1;
          markLineData.push({
            xAxis: mapped,
            lineStyle: { color: ev.color, width: 1.25, type: 'dashed', opacity: 0.78 },
            label: {
              show: true,
              position: 'insideEndTop',
              distance: [0, staggerOffset],
              formatter: isCompact ? `#${ev.badgeIndex}` : ev.shortLabel,
              color: ev.color,
              fontSize: isCompact ? 9 : 10,
              fontWeight: 600,
              backgroundColor: 'rgba(255,255,255,0.9)',
              padding: [1, 4],
              borderRadius: 3,
            },
          });
        }
      }
    }
  }

  const combinedMarkLine = markLineData.length
    ? { silent: true, symbol: ['none', 'none'], data: markLineData }
    : undefined;
  const combinedMarkArea = markAreaData.length
    ? { silent: true, data: markAreaData }
    : undefined;

  const primaryLabel = isZh
    ? SERIES_ZH[series.id]?.primaryLabel ?? series.title
    : PRIMARY_LABEL_MAP[series.id] ?? series.title;

  // Determine series-level bar color so the ECharts legend swatch always matches the bars
  // (without series-level itemStyle.color, ECharts falls back to default palette blue #5470c6)
  const nonNullVals = values.filter((v): v is number => v !== null && v !== undefined);
  const negCount = nonNullVals.filter((v) => v < 0).length;
  const latestNonNull = nonNullVals.length > 0 ? nonNullVals[nonNullVals.length - 1] : 0;
  const primaryBarColor = isChangeMode
    ? latestNonNull >= 0
      ? '#10b981'
      : '#f43f5e'
    : nonNullVals.length > 0 && negCount > nonNullVals.length / 2
      ? '#f43f5e'
      : accentColor;

  const primarySeries: echarts.SeriesOption = isBar
    ? {
        name:
          viewMode === 'value'
            ? primaryLabel
            : viewMode === 'yoy'
              ? isZh
                ? '按年變動'
                : 'YoY Change'
              : isZh
                ? `${popLabel}變動`
                : `${popLabel} Change`,
        type: 'bar',
        barMaxWidth: enableDataZoom ? 28 : isCompact ? 12 : 18,
        itemStyle: { color: primaryBarColor },
        markLine: combinedMarkLine,
        markArea: combinedMarkArea,
        data: values.map((v) => ({
          value: v,
          itemStyle: {
            color:
              v === null || v === undefined
                ? '#cbd5e1'
                : isChangeMode
                  ? v >= 0
                    ? '#10b981'
                    : '#f43f5e'
                  : v >= 0
                    ? accentColor
                    : '#f43f5e',
            borderRadius: v !== null && v !== undefined && v < 0 ? [0, 0, 3, 3] : [3, 3, 0, 0],
          },
        })),
      }
    : {
        name: primaryLabel,
        type: 'line',
        step: series.chartType === 'step' ? 'end' : undefined,
        smooth: series.chartType === 'step' ? false : 0.2,
        showSymbol: dates.length <= (enableDataZoom ? 24 : 16),
        symbolSize: isCompact ? 4 : 6,
        lineStyle: { width: enableDataZoom ? 2.75 : isCompact ? 2 : 2.5, color: accentColor },
        itemStyle: { color: accentColor },
        areaStyle:
          series.chartType === 'area'
            ? {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: `${accentColor}33` },
                  { offset: 1, color: `${accentColor}03` },
                ]),
              }
            : undefined,
        markLine: combinedMarkLine,
        markArea: combinedMarkArea,
        data: values,
      };

  const allSeriesList: echarts.SeriesOption[] = [primarySeries];
  const extraAlignedMaps: { name: string; color: string; map: Map<string, number | null> }[] = [];

  if (!isChangeMode && series.extraSeries && series.extraSeries.length > 0) {
    for (const ex of series.extraSeries) {
      const m = new Map<string, number | null>();
      for (const p of ex.observations) {
        m.set(p.date, p.value);
      }
      const exVals = dates.map((d) => m.get(d) ?? null);
      if (exVals.some((v) => v !== null)) {
        extraAlignedMaps.push({ name: ex.name, color: ex.color, map: m });
        allSeriesList.push({
          name: ex.name,
          type: 'line',
          smooth: 0.2,
          showSymbol: dates.length <= (enableDataZoom ? 20 : 14),
          symbolSize: 4,
          lineStyle: {
            width: ex.dashed ? 1.75 : enableDataZoom ? 2.25 : 2,
            color: ex.color,
            type: ex.dashed ? 'dashed' : 'solid',
          },
          itemStyle: { color: ex.color },
          data: exVals,
          z: 4,
        });
      }
    }
  }

  const allNumeric: number[] = [];
  for (const v of values) {
    if (v !== null && v !== undefined && !Number.isNaN(v)) allNumeric.push(v);
  }
  if (!isChangeMode) {
    for (const ex of extraAlignedMaps) {
      for (const d of dates) {
        const v = ex.map.get(d);
        if (v !== null && v !== undefined && !Number.isNaN(v)) allNumeric.push(v);
      }
    }
  }
  const yMinVal = allNumeric.length ? Math.min(...allNumeric) : 0;
  const yMaxVal = allNumeric.length ? Math.max(...allNumeric) : 0;
  const ySpan = Math.abs(yMaxVal - yMinVal);

  const yAxisTitle =
    viewMode === 'value'
      ? series.unit
      : viewMode === 'yoy'
        ? series.isRate
          ? isZh
            ? '按年變動（百分點）'
            : 'YoY Change (pp)'
          : isZh
            ? '按年變動（%）'
            : 'YoY % Change'
        : series.isRate
          ? isZh
            ? `${popLabel}變動（百分點）`
            : `${popLabel} Change (pp)`
          : isZh
            ? `${popLabel}變動（%）`
            : `${popLabel} % Change`;

  const hasLegend = !isChangeMode && extraAlignedMaps.length > 0;

  return {
    animationDuration: 350,
    grid: {
      top: hasLegend ? 46 : 32,
      right: isCompact ? 14 : 24,
      bottom: enableDataZoom ? 66 : isCompact ? 28 : 30,
      left: isCompact ? 50 : 62,
    },
    legend: hasLegend
      ? {
          top: 0,
          right: 0,
          type: 'scroll',
          itemWidth: 12,
          itemHeight: 8,
          textStyle: { color: '#475569', fontSize: isCompact ? 9.5 : 11 },
        }
      : undefined,
    dataZoom: enableDataZoom
      ? [
          { type: 'inside', xAxisIndex: 0 },
          {
            type: 'slider',
            xAxisIndex: 0,
            bottom: 8,
            height: 24,
            borderColor: '#e2e8f0',
            backgroundColor: '#f8fafc',
            fillerColor: `${accentColor}1f`,
            handleStyle: { color: accentColor, borderColor: accentColor },
            textStyle: { color: '#64748b', fontSize: 10 },
          },
        ]
      : undefined,
    tooltip: {
      trigger: 'axis',
      confine: true,
      backgroundColor: 'rgba(15, 23, 42, 0.94)',
      borderColor: 'rgba(148, 163, 184, 0.2)',
      borderWidth: 1,
      textStyle: { color: '#f8fafc', fontSize: isCompact ? 11 : 12 },
      formatter: (tipParams: unknown) => {
        const arr = Array.isArray(tipParams) ? tipParams : [tipParams];
        const first = arr[0] as { dataIndex?: number } | undefined;
        if (!first || first.dataIndex === undefined) return '';
        const obs = visibleObs[first.dataIndex];
        if (!obs) return '';
        const shortUnit =
          series.unit === '%' ? '' : series.unit.split(' (')[0].split('（')[0];
        const valStr = `${formatValue(obs.value, series.unit)} ${shortUnit}`.trim();
        const yoyStr = formatDelta(obs.yoy, series.isRate, lang);
        const popStr = formatDelta(obs.pop, series.isRate, lang);

        const extraLines = !isChangeMode
          ? extraAlignedMaps
              .map((ex) => {
                const evVal = ex.map.get(obs.date);
                if (evVal === null || evVal === undefined) return '';
                const dot = `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${ex.color};border:1px solid rgba(255,255,255,0.5);margin-right:6px;vertical-align:middle"></span>`;
                return `<div style="display:flex;justify-content:space-between;align-items:center;gap:14px"><span style="color:#e2e8f0">${dot}${ex.name}:</span><strong style="color:#ffffff">${formatValue(evVal, series.unit)} ${shortUnit}</strong></div>`;
              })
              .filter(Boolean)
              .join('')
          : '';

        const hoveredDotColor = isBar
          ? isChangeMode
            ? (viewMode === 'yoy' ? obs.yoy ?? 0 : obs.pop ?? 0) >= 0
              ? '#10b981'
              : '#f43f5e'
            : obs.value >= 0
              ? accentColor
              : '#f43f5e'
          : accentColor;
        const primaryDot = `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${hoveredDotColor};border:1px solid rgba(255,255,255,0.5);margin-right:6px;vertical-align:middle"></span>`;

        const hitEvents = eventsAtDate.get(obs.date) ?? [];
        const eventLines = hitEvents
          .map(
            (ev) =>
              `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.25);color:#fde68a;font-size:11px">★ ${ev.title}</div>`
          )
          .join('');

        return [
          `<div style="font-weight:700;margin-bottom:4px;color:#e2e8f0">${obs.date}</div>`,
          `<div style="display:flex;justify-content:space-between;align-items:center;gap:14px"><span style="color:#e2e8f0">${primaryDot}${primaryLabel}:</span><strong style="color:#ffffff">${valStr}</strong></div>`,
          extraLines,
          `<div style="margin-top:3px;padding-top:3px;border-top:1px solid rgba(148,163,184,0.2);display:flex;justify-content:space-between;gap:14px"><span>${yoyLabel}:</span><strong style="color:${(obs.yoy ?? 0) >= 0 ? '#34d399' : '#fb7185'}">${yoyStr}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px"><span>${popLabel}:</span><strong style="color:${(obs.pop ?? 0) >= 0 ? '#34d399' : '#fb7185'}">${popStr}</strong></div>`,
          eventLines,
        ].join('');
      },
    },
    xAxis: {
      type: 'category',
      data: dates,
      boundaryGap: isBar,
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        hideOverlap: true,
        interval: 'auto',
      },
    },
    yAxis: {
      type: 'value',
      name: yAxisTitle,
      nameLocation: 'end',
      nameGap: 10,
      nameTextStyle: {
        align: 'left',
        color: '#475569',
        fontSize: isCompact ? 10 : 11,
        fontWeight: 600,
        padding: [0, 0, 0, -6],
      },
      scale: !isBar || hasPegBand,
      min: hasPegBand
        ? 7.74
        : hasNeutral50
          ? (v) => Math.floor(Math.min(v.min, 48))
          : hasReplacement21
            ? (v) => Math.floor(Math.min(v.min, 0.7) * 10) / 10
            : undefined,
      max: hasPegBand
        ? 7.86
        : hasNeutral50
          ? (v) => Math.ceil(Math.max(v.max, 52))
          : hasReplacement21
            ? (v) => Math.ceil(Math.max(v.max, 2.2) * 10) / 10
            : undefined,
      splitNumber: isCompact ? 4 : enableDataZoom ? 6 : 5,
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        formatter: (val: number) => {
          if (hasPegBand) return val.toFixed(2);
          if (unitLabel === '%' || unitLabel === 'pp') {
            const decimals = ySpan < 1 ? 2 : ySpan < 10 ? 1 : 0;
            return `${Number(val.toFixed(decimals)).toString()}${unitLabel}`;
          }
          if (Math.abs(val) >= 1000) {
            if (ySpan < 30) {
              return val.toLocaleString('en-US', { maximumFractionDigits: 1 });
            }
            if (ySpan < 500) {
              return `${(val / 1000).toFixed(2)}k`;
            }
            return `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k`;
          }
          if (ySpan < 0.5) return val.toFixed(3);
          if (ySpan < 2) return val.toFixed(2);
          if (ySpan < 15 && !Number.isInteger(val)) return val.toFixed(1);
          return `${Number(val.toFixed(1))}`;
        },
      },
    },
    series: allSeriesList,
  };
}

interface SeriesChartCardProps {
  series: SeriesItem;
  accentColor: string;
  timeframe: Timeframe;
  viewMode: ViewMode;
  events: NumberedPolicyEvent[];
  showEvents: boolean;
  highlighted?: boolean;
  onOpenDetail: (series: SeriesItem) => void;
  onOpenEvent?: (ev: NumberedPolicyEvent) => void;
}

export function SeriesChartCard({
  series,
  accentColor,
  timeframe,
  viewMode,
  events,
  showEvents,
  highlighted = false,
  onOpenDetail,
  onOpenEvent,
}: SeriesChartCardProps) {
  const { lang, isZh, t } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const [isCompact, setIsCompact] = useState(false);

  // Enlarged pop-up state (independent local controls initialized from current tab state)
  const [expanded, setExpanded] = useState(false);
  const [modalTimeframe, setModalTimeframe] = useState<Timeframe>(timeframe);
  const [modalViewMode, setModalViewMode] = useState<ViewMode>(viewMode);
  const [modalShowEvents, setModalShowEvents] = useState<boolean>(showEvents);
  const [modalCompact, setModalCompact] = useState(false);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const modalChartRef = useRef<echarts.ECharts | null>(null);

  const visibleObs = useMemo(
    () => filterByTimeframe(series.observations, timeframe, series.frequency),
    [series.observations, timeframe, series.frequency]
  );

  const modalVisibleObs = useMemo(
    () => filterByTimeframe(series.observations, modalTimeframe, series.frequency),
    [series.observations, modalTimeframe, series.frequency]
  );

  const handleOpenExpand = () => {
    setModalTimeframe(timeframe);
    setModalViewMode(viewMode);
    setModalShowEvents(showEvents);
    setExpanded(true);
  };

  // Inline card chart lifecycle
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = echarts.init(el);
    chartRef.current = chart;

    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 520;
      setIsCompact(w < 420);
      chart.resize();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!chartRef.current) return;
    chartRef.current.setOption(
      buildSeriesOption({
        series,
        visibleObs,
        accentColor,
        viewMode,
        events,
        showEvents,
        isCompact,
        enableDataZoom: false,
        lang,
      }),
      true
    );
  }, [series, visibleObs, accentColor, viewMode, events, showEvents, isCompact, lang]);

  // Enlarged pop-up chart lifecycle
  useEffect(() => {
    if (!expanded) return;
    const el = modalContainerRef.current;
    if (!el) return;
    const chart = echarts.init(el);
    modalChartRef.current = chart;

    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 900;
      setModalCompact(w < 460);
      chart.resize();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.dispose();
      modalChartRef.current = null;
    };
  }, [expanded]);

  useEffect(() => {
    if (!expanded || !modalChartRef.current) return;
    modalChartRef.current.setOption(
      buildSeriesOption({
        series,
        visibleObs: modalVisibleObs,
        accentColor,
        viewMode: modalViewMode,
        events,
        showEvents: modalShowEvents,
        isCompact: modalCompact,
        enableDataZoom: true,
        lang,
      }),
      true
    );
  }, [expanded, series, modalVisibleObs, accentColor, modalViewMode, events, modalShowEvents, modalCompact, lang]);

  const handleDownloadCsv = () => {
    const popCol = series.frequency === 'quarterly' ? 'qoq' : series.frequency === 'annual' ? 'yoy_prev' : 'mom';
    const primaryLabel = isZh
      ? SERIES_ZH[series.id]?.primaryLabel ?? series.title
      : PRIMARY_LABEL_MAP[series.id] ?? series.title;
    const extras = series.extraSeries ?? [];
    const extraMaps = extras.map((ex) => {
      const m = new Map<string, number | null>();
      ex.observations.forEach((p) => m.set(p.date, p.value));
      return m;
    });
    const headers = [
      'date',
      `${primaryLabel} (${series.unit})`,
      `yoy_${series.isRate ? 'pp' : 'pct'}`,
      `${popCol}_${series.isRate ? 'pp' : 'pct'}`,
      ...extras.map((ex) => ex.name),
    ];
    const rows = modalVisibleObs.map((o) => [
      o.date,
      o.value,
      o.yoy,
      o.pop,
      ...extraMaps.map((m) => m.get(o.date) ?? null),
    ]);
    downloadCsv(headers, rows, series.title);
  };

  const fm = getFreshnessMeta(series.freshness, lang);
  const popShort =
    series.frequency === 'quarterly'
      ? t('qoq')
      : series.frequency === 'annual'
        ? t('yoy')
        : t('mom');
  const OriginIcon =
    series.origin.includes('Local') || series.origin.includes('本地')
      ? HardDrive
      : series.origin.includes('C&SD') ||
          series.origin.includes('HKMA') ||
          series.origin.includes('政府統計處') ||
          series.origin.includes('金管局')
        ? Database
        : Cloud;

  const renderKpiPill = (activeView: ViewMode) => (
    <div className="shrink-0 rounded-xl bg-slate-50 px-3 py-2 text-left sm:text-right">
      <div className="font-display text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
        {formatValue(series.latestValue, series.unit)}
        {series.unit !== '%' && (
          <span className="ml-1 text-[11px] font-semibold text-slate-500">
            {series.unit.split(' (')[0].split('（')[0]}
          </span>
        )}
      </div>
      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold sm:justify-end">
        <span
          className={`${getDeltaColorClass(series.latestYoy, series.polarity)} ${
            activeView === 'yoy'
              ? 'rounded-md bg-white px-1.5 py-0.5 shadow-2xs ring-1 ring-slate-200/90'
              : ''
          }`}
        >
          {t('yoy')} {formatDelta(series.latestYoy, series.isRate, lang)}
        </span>
        {series.frequency !== 'annual' && (
          <>
            <span className="text-slate-300">·</span>
            <span
              className={`${getDeltaColorClass(series.latestPop, series.polarity)} ${
                activeView === 'pop'
                  ? 'rounded-md bg-white px-1.5 py-0.5 shadow-2xs ring-1 ring-slate-200/90'
                  : ''
              }`}
            >
              {popShort} {formatDelta(series.latestPop, series.isRate, lang)}
            </span>
          </>
        )}
      </div>
    </div>
  );

  const renderConstituents = () =>
    series.constituents && series.constituents.length > 0 ? (
      <div className="mt-3 rounded-xl bg-slate-50/80 px-3 py-2">
        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {t('trackedLeaders')}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {series.constituents.map((c) => (
            <span
              key={c.symbol}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200/80"
            >
              <span className="font-semibold text-slate-900">{c.ticker}</span>
              <span className="font-mono text-[10px] text-slate-400">{c.symbol}</span>
              <span
                className={`font-bold ${
                  c.yoyPct === null
                    ? 'text-slate-600'
                    : c.yoyPct >= 0
                      ? 'text-emerald-600'
                      : 'text-rose-600'
                }`}
              >
                {c.yoyPct === null
                  ? `HK$${c.latestPrice.toFixed(2)}`
                  : `${c.yoyPct >= 0 ? '+' : ''}${c.yoyPct.toFixed(1)}%`}
              </span>
            </span>
          ))}
        </div>
      </div>
    ) : null;

  return (
    <>
      <article
        id={`series-card-${series.id}`}
        className={`flex scroll-mt-32 flex-col justify-between rounded-2xl border bg-white p-4 shadow-xs transition hover:shadow-md sm:p-5 ${
          highlighted
            ? 'border-blue-500 ring-2 ring-blue-500/30'
            : 'border-slate-200/80'
        }`}
      >
        <div>
          {/* Card Header */}
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div className="min-w-0 flex-1">
              <div className="flex items-start gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenDetail(series)}
                  className="group/title inline-flex items-start gap-1.5 text-left font-display text-sm font-bold leading-snug text-slate-900 hover:text-blue-700 sm:text-[15px]"
                >
                  <span>{series.title}</span>
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover/title:text-blue-600" />
                </button>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">{series.subtitle}</p>
            </div>

            <div className="flex items-start justify-between gap-2 sm:justify-end">
              {renderKpiPill(viewMode)}
              <button
                type="button"
                onClick={handleOpenExpand}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-500 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                aria-label={`${t('enlargeChart')}: ${series.title}`}
                title={t('enlargeChart')}
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Chart Canvas */}
          <div ref={containerRef} className="mt-3 h-[230px] w-full sm:h-[260px] lg:h-[280px]" />

          {renderConstituents()}
        </div>

        {/* Footer */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
          <div className="flex min-w-0 items-center gap-1.5 truncate">
            <OriginIcon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="font-semibold text-slate-600">{series.origin}</span>
            <span className="text-slate-300">•</span>
            <span className="truncate">{series.sourceName}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="font-mono text-slate-600">
              {t('latestLabel')}: {series.latestDate ?? '—'}
            </span>
            <span className={`inline-flex items-center gap-1 font-semibold ${fm.text}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${fm.dot}`} />
              {fm.label}
            </span>
          </div>
        </div>
      </article>

      {/* Enlarged Pop-up Modal */}
      <ChartModalShell
        open={expanded}
        title={series.title}
        subtitle={series.subtitle}
        onClose={() => setExpanded(false)}
        onOpenMethodology={() => onOpenDetail(series)}
        onDownloadPng={() => downloadChartPng(modalChartRef.current, series.title)}
        onDownloadCsv={handleDownloadCsv}
        headerRight={renderKpiPill(modalViewMode)}
      >
        {/* Independent Local Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50/90 p-3 ring-1 ring-inset ring-slate-200/70">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {t('rangeLabel')}
              </span>
              <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-semibold">
                {TIMEFRAMES.map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setModalTimeframe(tf)}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      modalTimeframe === tf ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tf === 'ALL' ? t('rangeAll') : tf}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {t('viewLabel')}
              </span>
              <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-semibold">
                {(
                  [
                    { id: 'value', full: t('viewLevelFull'), short: t('viewLevelShort') },
                    { id: 'yoy', full: t('viewYoyFull'), short: t('viewYoyShort') },
                    { id: 'pop', full: t('viewPopFull'), short: t('viewPopShort') },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setModalViewMode(opt.id)}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      modalViewMode === opt.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span className="hidden sm:inline">{opt.full}</span>
                    <span className="sm:hidden">{opt.short}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {events.length > 0 && (
            <button
              type="button"
              onClick={() => setModalShowEvents((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                modalShowEvents
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              <span>{modalShowEvents ? t('eventsOn') : t('eventsOff')}</span>
            </button>
          )}
        </div>

        {/* Policy Pills inside Pop-up */}
        {modalShowEvents && events.length > 0 && onOpenEvent && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {events.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onOpenEvent(ev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/80 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-white"
              >
                <span
                  className="inline-flex h-4 min-w-[18px] items-center justify-center rounded-md px-1 text-[10px] font-bold text-white"
                  style={{ backgroundColor: ev.color }}
                >
                  #{ev.badgeIndex}
                </span>
                <span className="text-slate-900">{ev.shortLabel}</span>
                <span className="text-[10px] font-normal text-slate-400">
                  ({formatEventDateLabel(ev, lang)})
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Enlarged Interactive Canvas with Zoom Slider */}
        <div ref={modalContainerRef} className="mt-3 h-[46vh] min-h-[340px] w-full sm:h-[54vh]" />

        {renderConstituents()}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <OriginIcon className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-semibold text-slate-700">{series.origin}</span>
            <span>•</span>
            <span>
              {series.sourceName} ({series.sourceCode})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400">
              {isZh ? '拖動時間軸或滾輪縮放' : 'Drag slider or scroll to zoom'}
            </span>
            <span className="font-mono text-slate-700">
              {t('latestLabel')}: {series.latestDate ?? '—'}
            </span>
          </div>
        </div>
      </ChartModalShell>
    </>
  );
}
