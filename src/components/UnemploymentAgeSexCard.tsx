import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Flag, Info, Maximize2 } from 'lucide-react';
import type {
  NumberedPolicyEvent,
  Timeframe,
  UnemploymentAgeSexData,
  UnemploymentAgeTrendRow,
  UnemploymentSexTrendRow,
} from '../types';
import { useI18n } from '../i18n/I18nContext';
import { formatEventDateLabel, mapEventDateToFrequency, resolvePeriodRange } from '../utils/events';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

type UnempView = 'age_sex' | 'sex_trend' | 'age_trend';
type UnempMetric = 'rate' | 'persons';
type UnempSexFilter = 'all' | 'male' | 'female';

function selectAgeTrendRows(
  data: UnemploymentAgeSexData,
  sexFilter: UnempSexFilter
): UnemploymentAgeTrendRow[] {
  if (sexFilter === 'male' && data.ageTrendMale && data.ageTrendMale.length > 0) {
    return data.ageTrendMale;
  }
  if (sexFilter === 'female' && data.ageTrendFemale && data.ageTrendFemale.length > 0) {
    return data.ageTrendFemale;
  }
  return data.ageTrend;
}

function getSexFilterSuffix(sexFilter: UnempSexFilter, isZh: boolean): string {
  if (sexFilter === 'male') return isZh ? '（男性）' : ' (Male)';
  if (sexFilter === 'female') return isZh ? '（女性）' : ' (Female)';
  return '';
}

function computeLockedAgeTrendYMax(
  data: UnemploymentAgeSexData,
  tf: Timeframe
): number | undefined {
  const datasets = [data.ageTrend, data.ageTrendMale, data.ageTrendFemale].filter(
    (arr): arr is UnemploymentAgeTrendRow[] => Boolean(arr && arr.length > 0)
  );
  let maxVal = 0;
  for (const ds of datasets) {
    const sliced = filterMonthlyRows(ds, tf);
    for (const r of sliced) {
      const vals = [r.age15_24, r.age25_29, r.age30_39, r.age40_49, r.age50_59, r.age60Plus];
      for (const v of vals) {
        if (v !== null && v > maxVal) maxVal = v;
      }
    }
  }
  if (maxVal <= 0) return undefined;
  return Math.max(5, Math.ceil((maxVal * 1.08) / 5) * 5);
}

function filterMonthlyRows<T extends { date: string }>(rows: T[], tf: Timeframe): T[] {
  if (tf === 'ALL' || rows.length === 0) return rows;
  const count = tf === '1Y' ? 12 : tf === '3Y' ? 36 : 60;
  return rows.slice(-count);
}

function buildEventOverlays(
  dates: string[],
  events: NumberedPolicyEvent[],
  showEvents: boolean,
  isCompact: boolean
) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markLineData: any[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markAreaData: any[] = [];
  const dateSet = new Set(dates);

  if (!showEvents || events.length === 0 || dates.length === 0) {
    return { markLine: undefined, markArea: undefined };
  }

  let placedVertical = 0;
  let placedPeriod = 0;
  for (const ev of events) {
    if (ev.kind === 'period') {
      const rng = resolvePeriodRange(ev, dates, 'monthly');
      if (rng) {
        const offsetY = (placedPeriod % 2) * (isCompact ? 13 : 15);
        placedPeriod += 1;
        markAreaData.push([
          {
            name: isCompact ? `#${ev.badgeIndex}` : ev.shortLabel,
            xAxis: rng[0],
            itemStyle: { color: `${ev.color}14` },
            label: {
              show: true,
              position: 'insideTop',
              offset: [0, offsetY],
              color: ev.color,
              fontSize: isCompact ? 9 : 10,
              fontWeight: 600,
              padding: [2, 4],
            },
          },
          { xAxis: rng[1] },
        ]);
      }
    } else if (ev.kind === 'point' && ev.date) {
      const mapped = mapEventDateToFrequency(ev.date, 'monthly');
      if (dateSet.has(mapped)) {
        const stagger = (placedVertical % 2) * (isCompact ? 14 : 16);
        placedVertical += 1;
        markLineData.push({
          xAxis: mapped,
          lineStyle: { color: ev.color, width: 1.25, type: 'dashed', opacity: 0.78 },
          label: {
            show: true,
            position: 'insideEndTop',
            distance: [0, stagger],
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

  return {
    markLine: markLineData.length
      ? { silent: true, symbol: ['none', 'none'], data: markLineData }
      : undefined,
    markArea: markAreaData.length ? { silent: true, data: markAreaData } : undefined,
  };
}

function buildAgeSexSnapshotOption(params: {
  data: UnemploymentAgeSexData;
  metric: UnempMetric;
  isCompact: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { data, metric, isCompact, isZh } = params;
  const rows = data.snapshot;
  const isRate = metric === 'rate';

  return {
    animationDuration: 320,
    grid: {
      top: isCompact ? 54 : 46,
      right: isCompact ? 14 : 24,
      bottom: isCompact ? 34 : 28,
      left: isCompact ? 44 : 54,
    },
    legend: {
      top: 0,
      type: 'scroll',
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { color: '#475569', fontSize: isCompact ? 9.5 : 11 },
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      confine: true,
      backgroundColor: 'rgba(15, 23, 42, 0.94)',
      borderColor: 'rgba(148, 163, 184, 0.2)',
      borderWidth: 1,
      textStyle: { color: '#f8fafc', fontSize: isCompact ? 11 : 12 },
      formatter: (tipParams: unknown) => {
        const arr = Array.isArray(tipParams) ? tipParams : [tipParams];
        const first = arr[0] as { dataIndex?: number } | undefined;
        if (!first || first.dataIndex === undefined) return '';
        const b = rows[first.dataIndex];
        if (!b) return '';
        const dot = (c: string) =>
          `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${c};border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>`;
        const fmtRate = (v: number | null) => (v !== null ? `${v.toFixed(1)}%` : '—');
        const fmtK = (v: number | null) => (v !== null ? `${v.toFixed(1)}k` : '—');
        return [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${isZh ? `${b.ageGroup} 歲` : `Age ${b.ageGroup}`} · ${data.latestPeriod}</div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#2563eb')}${isZh ? '男性' : 'Male'}:</span><strong style="color:#ffffff">${fmtRate(b.rateMale)} (${fmtK(b.personsMaleK)})</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#e11d48')}${isZh ? '女性' : 'Female'}:</span><strong style="color:#ffffff">${fmtRate(b.rateFemale)} (${fmtK(b.personsFemaleK)})</strong></div>`,
          `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.2);display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#0f766e')}${isZh ? '整體' : 'Overall'}:</span><strong style="color:#6ee7b7">${fmtRate(b.rateTotal)} (${fmtK(b.personsTotalK)})</strong></div>`,
        ].join('');
      },
    },
    xAxis: {
      type: 'category',
      data: rows.map((r) => (isZh ? `${r.ageGroup}歲` : r.ageGroup)),
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#334155',
        fontSize: isCompact ? 9.5 : 11,
        fontWeight: 600,
        interval: 0,
        rotate: isCompact ? 35 : 0,
      },
    },
    yAxis: {
      type: 'value',
      name: isRate
        ? isZh
          ? '失業率 (%)'
          : 'Rate (%)'
        : isZh
          ? '失業人數 (千人)'
          : "Persons ('000)",
      nameLocation: 'end',
      nameGap: 10,
      nameTextStyle: { align: 'left', color: '#475569', fontSize: 11, fontWeight: 600 },
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        formatter: (v: number) => (isRate ? `${v}%` : `${v}k`),
      },
    },
    series: [
      {
        name: isRate
          ? isZh
            ? '男性失業率 (%)'
            : 'Male Rate (%)'
          : isZh
            ? '男性失業人數 (千人)'
            : "Male ('000)",
        type: 'bar',
        barMaxWidth: 18,
        itemStyle: { color: '#2563eb', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => (isRate ? r.rateMale : r.personsMaleK)),
      },
      {
        name: isRate
          ? isZh
            ? '女性失業率 (%)'
            : 'Female Rate (%)'
          : isZh
            ? '女性失業人數 (千人)'
            : "Female ('000)",
        type: 'bar',
        barMaxWidth: 18,
        itemStyle: { color: '#e11d48', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => (isRate ? r.rateFemale : r.personsFemaleK)),
      },
      {
        name: isRate
          ? isZh
            ? '整體失業率 (%)'
            : 'Overall Rate (%)'
          : isZh
            ? '整體失業人數 (千人)'
            : "Overall ('000)",
        type: 'line',
        smooth: 0.25,
        symbol: 'circle',
        symbolSize: 6,
        lineStyle: { width: 2.5, color: '#0f766e' },
        itemStyle: { color: '#0f766e' },
        data: rows.map((r) => (isRate ? r.rateTotal : r.personsTotalK)),
      },
    ],
  };
}

function buildSexTrendOption(params: {
  rows: UnemploymentSexTrendRow[];
  metric: UnempMetric;
  events: NumberedPolicyEvent[];
  showEvents: boolean;
  isCompact: boolean;
  enableDataZoom: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { rows, metric, events, showEvents, isCompact, enableDataZoom, isZh } = params;
  const dates = rows.map((r) => r.date);
  const isRate = metric === 'rate';
  const { markLine, markArea } = buildEventOverlays(dates, events, showEvents, isCompact);

  return {
    animationDuration: 320,
    grid: {
      top: isCompact ? 54 : 46,
      right: isCompact ? 14 : 24,
      bottom: enableDataZoom ? 64 : 28,
      left: isCompact ? 46 : 56,
    },
    legend: {
      top: 0,
      type: 'scroll',
      itemWidth: 14,
      itemHeight: 8,
      textStyle: { color: '#475569', fontSize: isCompact ? 9.5 : 11 },
    },
    dataZoom: enableDataZoom
      ? [
          { type: 'inside', xAxisIndex: 0 },
          {
            type: 'slider',
            xAxisIndex: 0,
            bottom: 8,
            height: 22,
            borderColor: '#e2e8f0',
            backgroundColor: '#f8fafc',
            fillerColor: 'rgba(15, 118, 110, 0.14)',
            handleStyle: { color: '#0f766e', borderColor: '#0f766e' },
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
        const r = rows[first.dataIndex];
        if (!r) return '';
        const dot = (c: string) =>
          `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${c};border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>`;
        const fmtRate = (v: number | null) => (v !== null ? `${v.toFixed(1)}%` : '—');
        const fmtK = (v: number | null) => (v !== null ? `${v.toFixed(1)}k` : '—');
        const gap =
          r.rateMale !== null && r.rateFemale !== null
            ? `${r.rateMale - r.rateFemale >= 0 ? '+' : ''}${(r.rateMale - r.rateFemale).toFixed(1)} ${isZh ? '百分點' : 'pp'}`
            : '—';
        return [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${r.date}</div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#2563eb')}${isZh ? '男性' : 'Male'}:</span><strong style="color:#ffffff">${fmtRate(r.rateMale)} (${fmtK(r.personsMaleK)})</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#0f766e')}${isZh ? '整體' : 'Overall'}:</span><strong style="color:#6ee7b7">${fmtRate(r.rateTotal)} (${fmtK(r.personsTotalK)})</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#e11d48')}${isZh ? '女性' : 'Female'}:</span><strong style="color:#ffffff">${fmtRate(r.rateFemale)} (${fmtK(r.personsFemaleK)})</strong></div>`,
          `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.2);display:flex;justify-content:space-between;gap:16px;font-size:11px"><span style="color:#cbd5e1">${isZh ? '男減女差距' : 'Male − Female Gap'}:</span><strong style="color:#fde68a">${gap}</strong></div>`,
        ].join('');
      },
    },
    xAxis: {
      type: 'category',
      data: dates,
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: { color: '#64748b', fontSize: isCompact ? 10 : 11, hideOverlap: true },
    },
    yAxis: {
      type: 'value',
      name: isRate
        ? isZh
          ? '失業率 (%)'
          : 'Rate (%)'
        : isZh
          ? '失業人數 (千人)'
          : "Persons ('000)",
      nameLocation: 'end',
      nameGap: 10,
      nameTextStyle: { align: 'left', color: '#475569', fontSize: 11, fontWeight: 600 },
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        formatter: (v: number) => (isRate ? `${v}%` : `${v}k`),
      },
    },
    series: [
      {
        name: isRate
          ? isZh
            ? '男性失業率 (%)'
            : 'Male (%)'
          : isZh
            ? '男性失業人數 (千人)'
            : "Male ('000)",
        type: 'line',
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 2.5, color: '#2563eb' },
        itemStyle: { color: '#2563eb' },
        data: rows.map((r) => (isRate ? r.rateMale : r.personsMaleK)),
        markLine,
        markArea,
      },
      {
        name: isRate
          ? isZh
            ? '整體失業率 (%)'
            : 'Overall (%)'
          : isZh
            ? '整體失業人數 (千人)'
            : "Overall ('000)",
        type: 'line',
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 2.25, color: '#0f766e', type: 'dashed' },
        itemStyle: { color: '#0f766e' },
        data: rows.map((r) => (isRate ? r.rateTotal : r.personsTotalK)),
      },
      {
        name: isRate
          ? isZh
            ? '女性失業率 (%)'
            : 'Female (%)'
          : isZh
            ? '女性失業人數 (千人)'
            : "Female ('000)",
        type: 'line',
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 2.5, color: '#e11d48' },
        itemStyle: { color: '#e11d48' },
        data: rows.map((r) => (isRate ? r.rateFemale : r.personsFemaleK)),
      },
    ],
  };
}

function buildAgeTrendOption(params: {
  rows: UnemploymentAgeTrendRow[];
  sexFilter: UnempSexFilter;
  yAxisMax?: number;
  events: NumberedPolicyEvent[];
  showEvents: boolean;
  isCompact: boolean;
  enableDataZoom: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { rows, sexFilter, yAxisMax, events, showEvents, isCompact, enableDataZoom, isZh } = params;
  const dates = rows.map((r) => r.date);
  const { markLine, markArea } = buildEventOverlays(dates, events, showEvents, isCompact);
  const sexSuffix = getSexFilterSuffix(sexFilter, isZh);

  const cohorts: { key: keyof Omit<UnemploymentAgeTrendRow, 'date'>; label: string; color: string; width: number }[] = [
    { key: 'age15_24', label: isZh ? '15–24 歲（青年）' : '15–24 (Youth)', color: '#e11d48', width: 2.75 },
    { key: 'age25_29', label: isZh ? '25–29 歲' : '25–29', color: '#f59e0b', width: 2.25 },
    { key: 'age30_39', label: isZh ? '30–39 歲' : '30–39', color: '#2563eb', width: 2 },
    { key: 'age40_49', label: isZh ? '40–49 歲' : '40–49', color: '#0f766e', width: 2 },
    { key: 'age50_59', label: isZh ? '50–59 歲' : '50–59', color: '#7c3aed', width: 2 },
    { key: 'age60Plus', label: isZh ? '60 歲及以上' : '60+', color: '#64748b', width: 2 },
  ];

  return {
    animationDuration: 320,
    grid: {
      top: isCompact ? 54 : 46,
      right: isCompact ? 14 : 24,
      bottom: enableDataZoom ? 64 : 28,
      left: isCompact ? 46 : 56,
    },
    legend: {
      top: 0,
      type: 'scroll',
      itemWidth: 14,
      itemHeight: 8,
      textStyle: { color: '#475569', fontSize: isCompact ? 9.5 : 11 },
    },
    dataZoom: enableDataZoom
      ? [
          { type: 'inside', xAxisIndex: 0 },
          {
            type: 'slider',
            xAxisIndex: 0,
            bottom: 8,
            height: 22,
            borderColor: '#e2e8f0',
            backgroundColor: '#f8fafc',
            fillerColor: 'rgba(225, 29, 72, 0.14)',
            handleStyle: { color: '#e11d48', borderColor: '#e11d48' },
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
        const r = rows[first.dataIndex];
        if (!r) return '';
        const dot = (c: string) =>
          `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${c};border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>`;
        return [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${r.date} · ${isZh ? `各年齡組別失業率${sexSuffix}` : `Unemployment Rate by Age${sexSuffix}`}</div>`,
          ...cohorts.map((c) => {
            const v = r[c.key];
            return `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot(c.color)}${c.label}:</span><strong style="color:#ffffff">${v !== null ? `${v.toFixed(1)}%` : '—'}</strong></div>`;
          }),
        ].join('');
      },
    },
    xAxis: {
      type: 'category',
      data: dates,
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: { color: '#64748b', fontSize: isCompact ? 10 : 11, hideOverlap: true },
    },
    yAxis: {
      type: 'value',
      min: 0,
      max: yAxisMax,
      name: isZh ? '失業率 (%)' : 'Rate (%)',
      nameLocation: 'end',
      nameGap: 10,
      nameTextStyle: { align: 'left', color: '#475569', fontSize: 11, fontWeight: 600 },
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        formatter: (v: number) => `${v}%`,
      },
    },
    series: cohorts.map((c, idx) => ({
      name: c.label,
      type: 'line',
      smooth: 0.2,
      symbol: 'none',
      lineStyle: { width: c.width, color: c.color },
      itemStyle: { color: c.color },
      data: rows.map((r) => r[c.key]),
      markLine: idx === 0 ? markLine : undefined,
      markArea: idx === 0 ? markArea : undefined,
    })),
  };
}

interface UnemploymentAgeSexCardProps {
  data: UnemploymentAgeSexData;
  timeframe: Timeframe;
  events: NumberedPolicyEvent[];
  showEvents: boolean;
  onOpenDetail: () => void;
  onOpenEvent?: (ev: NumberedPolicyEvent) => void;
}

export function UnemploymentAgeSexCard({
  data,
  timeframe,
  events,
  showEvents,
  onOpenDetail,
  onOpenEvent,
}: UnemploymentAgeSexCardProps) {
  const { lang, isZh, t, localizeOrigin, localizeSourceName } = useI18n();

  const [view, setView] = useState<UnempView>('age_sex');
  const [metric, setMetric] = useState<UnempMetric>('rate');
  const [ageSexFilter, setAgeSexFilter] = useState<UnempSexFilter>('all');
  const [isCompact, setIsCompact] = useState(false);

  const [expanded, setExpanded] = useState(false);
  const [modalView, setModalView] = useState<UnempView>('age_sex');
  const [modalMetric, setModalMetric] = useState<UnempMetric>('rate');
  const [modalAgeSexFilter, setModalAgeSexFilter] = useState<UnempSexFilter>('all');
  const [modalTf, setModalTf] = useState<Timeframe>(timeframe);
  const [modalShowEvents, setModalShowEvents] = useState<boolean>(showEvents);
  const [modalCompact, setModalCompact] = useState(false);

  const hasAgeSexSplit = Boolean(
    (data.ageTrendMale && data.ageTrendMale.length > 0) ||
      (data.ageTrendFemale && data.ageTrendFemale.length > 0)
  );

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const modalChartRef = useRef<echarts.ECharts | null>(null);

  const visibleSexRows = useMemo(
    () => filterMonthlyRows(data.sexTrend, timeframe),
    [data.sexTrend, timeframe]
  );
  const visibleAgeRows = useMemo(
    () => filterMonthlyRows(selectAgeTrendRows(data, ageSexFilter), timeframe),
    [data, ageSexFilter, timeframe]
  );
  const inlineAgeYMax = useMemo(
    () => computeLockedAgeTrendYMax(data, timeframe),
    [data, timeframe]
  );
  const modalSexRows = useMemo(
    () => filterMonthlyRows(data.sexTrend, modalTf),
    [data.sexTrend, modalTf]
  );
  const modalAgeRows = useMemo(
    () => filterMonthlyRows(selectAgeTrendRows(data, modalAgeSexFilter), modalTf),
    [data, modalAgeSexFilter, modalTf]
  );
  const modalAgeYMax = useMemo(
    () => computeLockedAgeTrendYMax(data, modalTf),
    [data, modalTf]
  );

  const latestSex = data.sexTrend[data.sexTrend.length - 1];
  const lowestBracket = useMemo(() => {
    const valid = data.snapshot.filter((b) => b.rateTotal !== null);
    return [...valid].sort((a, b) => (a.rateTotal ?? 99) - (b.rateTotal ?? 99))[0] ?? null;
  }, [data.snapshot]);

  const handleOpenExpand = () => {
    setModalView(view);
    setModalMetric(metric);
    setModalAgeSexFilter(ageSexFilter);
    setModalTf(timeframe);
    setModalShowEvents(showEvents);
    setExpanded(true);
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = echarts.init(el);
    chartRef.current = chart;
    setIsCompact(el.clientWidth < 520);
    const ro = new ResizeObserver(() => {
      setIsCompact(el.clientWidth < 520);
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
    chartRef.current.clear();
    const opt =
      view === 'age_sex'
        ? buildAgeSexSnapshotOption({ data, metric, isCompact, isZh })
        : view === 'sex_trend'
          ? buildSexTrendOption({
              rows: visibleSexRows,
              metric,
              events,
              showEvents,
              isCompact,
              enableDataZoom: false,
              isZh,
            })
          : buildAgeTrendOption({
              rows: visibleAgeRows,
              sexFilter: ageSexFilter,
              yAxisMax: inlineAgeYMax,
              events,
              showEvents,
              isCompact,
              enableDataZoom: false,
              isZh,
            });
    chartRef.current.setOption(opt, true);
  }, [
    data,
    view,
    metric,
    ageSexFilter,
    inlineAgeYMax,
    visibleSexRows,
    visibleAgeRows,
    events,
    showEvents,
    isCompact,
    isZh,
  ]);

  useEffect(() => {
    if (!expanded) return;
    const el = modalContainerRef.current;
    if (!el) return;
    const chart = echarts.init(el);
    modalChartRef.current = chart;
    setModalCompact(el.clientWidth < 560);
    const ro = new ResizeObserver(() => {
      setModalCompact(el.clientWidth < 560);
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
    modalChartRef.current.clear();
    const opt =
      modalView === 'age_sex'
        ? buildAgeSexSnapshotOption({ data, metric: modalMetric, isCompact: modalCompact, isZh })
        : modalView === 'sex_trend'
          ? buildSexTrendOption({
              rows: modalSexRows,
              metric: modalMetric,
              events,
              showEvents: modalShowEvents,
              isCompact: modalCompact,
              enableDataZoom: true,
              isZh,
            })
          : buildAgeTrendOption({
              rows: modalAgeRows,
              sexFilter: modalAgeSexFilter,
              yAxisMax: modalAgeYMax,
              events,
              showEvents: modalShowEvents,
              isCompact: modalCompact,
              enableDataZoom: true,
              isZh,
            });
    modalChartRef.current.setOption(opt, true);
  }, [
    expanded,
    data,
    modalView,
    modalMetric,
    modalAgeSexFilter,
    modalAgeYMax,
    modalSexRows,
    modalAgeRows,
    events,
    modalShowEvents,
    modalCompact,
    isZh,
  ]);

  const handleDownloadCsv = () => {
    if (modalView === 'age_sex') {
      downloadCsv(
        [
          'Age Group',
          'Overall Rate (%)',
          'Male Rate (%)',
          'Female Rate (%)',
          'Overall Persons (k)',
          'Male Persons (k)',
          'Female Persons (k)',
        ],
        data.snapshot.map((b) => [
          b.ageGroup,
          b.rateTotal,
          b.rateMale,
          b.rateFemale,
          b.personsTotalK,
          b.personsMaleK,
          b.personsFemaleK,
        ]),
        `HK Unemployment by Age and Sex ${data.latestPeriod}`
      );
    } else if (modalView === 'sex_trend') {
      downloadCsv(
        [
          'Month',
          'Overall Rate (%)',
          'Male Rate (%)',
          'Female Rate (%)',
          'Overall Persons (k)',
          'Male Persons (k)',
          'Female Persons (k)',
        ],
        modalSexRows.map((r) => [
          r.date,
          r.rateTotal,
          r.rateMale,
          r.rateFemale,
          r.personsTotalK,
          r.personsMaleK,
          r.personsFemaleK,
        ]),
        'HK Unemployment Trend by Sex'
      );
    } else {
      const sexTag =
        modalAgeSexFilter === 'male'
          ? ' (Male)'
          : modalAgeSexFilter === 'female'
            ? ' (Female)'
            : '';
      downloadCsv(
        ['Month', '15-24 (%)', '25-29 (%)', '30-39 (%)', '40-49 (%)', '50-59 (%)', '60+ (%)'],
        modalAgeRows.map((r) => [
          r.date,
          r.age15_24,
          r.age25_29,
          r.age30_39,
          r.age40_49,
          r.age50_59,
          r.age60Plus,
        ]),
        `HK Unemployment Trend by Age Group${sexTag}`
      );
    }
  };

  if (!latestSex) return null;

  const sexGapStr =
    latestSex.rateMale !== null && latestSex.rateFemale !== null
      ? `${latestSex.rateMale - latestSex.rateFemale >= 0 ? '+' : ''}${(latestSex.rateMale - latestSex.rateFemale).toFixed(1)} ${isZh ? '百分點' : 'pp'}`
      : '—';

  return (
    <>
      <article className="group flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-slate-300/80 hover:shadow-md sm:p-5 lg:col-span-2">
        <div className="flex flex-col justify-between gap-3 xl:flex-row xl:items-start">
          <div>
            <button
              type="button"
              onClick={onOpenDetail}
              className="group/title inline-flex items-center gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-teal-700 sm:text-lg"
            >
              <span>
                {isZh
                  ? `按年齡組別及性別劃分失業率與失業人數（${data.latestPeriod}）`
                  : `Unemployment by Age Group & Sex (${data.latestPeriod})`}
              </span>
              <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-teal-600" />
            </button>
            <p className="mt-0.5 text-xs text-slate-500">
              {isZh
                ? '官方 3 個月移動平均失業率（%）及失業人數（千人）——涵蓋 11 個五歲年齡組、男女走勢及 6 大職涯年齡層'
                : 'Official 3-month moving average unemployment rate (%) & unemployed persons (thousands) across 11 five-year age brackets, sex & 6 career cohorts'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* 3-View Segmented Control */}
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(
                [
                  { id: 'age_sex', label: isZh ? '按年齡及性別' : 'By Age & Sex' },
                  { id: 'sex_trend', label: isZh ? '性別走勢' : 'Sex Trend' },
                  { id: 'age_trend', label: isZh ? '年齡組別走勢' : 'Age Group Trend' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setView(opt.id)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    view === opt.id
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Rate (%) | Persons ('000) Switch — or All | Male | Female Sex Filter on Age Group Trend */}
            {view !== 'age_trend' ? (
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
                {(
                  [
                    { id: 'rate', label: isZh ? '失業率 (%)' : 'Rate (%)' },
                    { id: 'persons', label: isZh ? '失業人數 (千人)' : "Persons ('000)" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMetric(opt.id)}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      metric === opt.id
                        ? 'bg-white text-teal-800 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : (
              hasAgeSexSplit && (
                <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
                  {(
                    [
                      { id: 'all', label: isZh ? '全部' : 'All' },
                      { id: 'male', label: isZh ? '男性' : 'Male' },
                      { id: 'female', label: isZh ? '女性' : 'Female' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAgeSexFilter(opt.id)}
                      className={`rounded-lg px-2.5 py-1 transition ${
                        ageSexFilter === opt.id
                          ? 'bg-white text-teal-800 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )
            )}

            <button
              type="button"
              onClick={handleOpenExpand}
              className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 shadow-2xs transition hover:border-teal-300 hover:bg-teal-50/70 hover:text-teal-700"
              aria-label={t('enlargeChart')}
              title={t('enlargeChart')}
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 4 Summary Tiles */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <div className="text-[11px] font-medium text-slate-500">
              {isZh ? `整體失業率 (${data.latestPeriod})` : `Overall (${data.latestPeriod})`}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-slate-900">
              {latestSex.rateTotal.toFixed(1)}%
            </div>
            <div className="text-[10px] text-slate-500">
              {latestSex.personsTotalK !== null
                ? isZh
                  ? `失業人數 ${latestSex.personsTotalK.toFixed(1)} 千人`
                  : `${latestSex.personsTotalK.toFixed(1)}k unemployed`
                : 'M3M'}
            </div>
          </div>

          <div className="rounded-xl bg-blue-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-blue-700">
              {isZh ? '男性 vs. 女性' : 'Male vs. Female'}
            </div>
            <div className="mt-0.5 font-display text-sm font-extrabold text-blue-950 sm:text-base">
              {isZh ? '男' : 'M'} {latestSex.rateMale?.toFixed(1) ?? '—'}% · {isZh ? '女' : 'F'}{' '}
              {latestSex.rateFemale?.toFixed(1) ?? '—'}%
            </div>
            <div className="text-[10px] text-blue-700/80">
              {isZh ? `性別差：${sexGapStr}` : `Gap: ${sexGapStr}`}
            </div>
          </div>

          <div className="rounded-xl bg-rose-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-rose-700">
              {isZh ? '青年失業率（15–24 歲）' : 'Youth Rate (15–24)'}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-rose-900">
              {data.youthSummary.rateTotal !== null ? `${data.youthSummary.rateTotal.toFixed(1)}%` : '—'}
            </div>
            <div className="text-[10px] text-rose-700/80">
              {isZh ? '男' : 'M'} {data.youthSummary.rateMale?.toFixed(1) ?? '—'}% · {isZh ? '女' : 'F'}{' '}
              {data.youthSummary.rateFemale?.toFixed(1) ?? '—'}%
            </div>
          </div>

          {lowestBracket && (
            <div className="rounded-xl bg-teal-50/70 px-3 py-2">
              <div className="text-[11px] font-medium text-teal-700">
                {isZh ? '最低失業率年齡層' : 'Lowest-Rate Cohort'}
              </div>
              <div className="mt-0.5 font-display text-base font-extrabold text-teal-900">
                {isZh ? `${lowestBracket.ageGroup} 歲` : `Age ${lowestBracket.ageGroup}`}
              </div>
              <div className="text-[10px] text-teal-700/80">
                {lowestBracket.rateTotal?.toFixed(1)}%
                {lowestBracket.personsTotalK !== null ? ` (${lowestBracket.personsTotalK.toFixed(1)}k)` : ''}
              </div>
            </div>
          )}
        </div>

        {/* Chart Canvas */}
        <div
          ref={containerRef}
          onClick={handleOpenExpand}
          className="mt-3 h-[285px] w-full cursor-zoom-in sm:h-[315px]"
          title={t('clickToEnlarge')}
        />

        {/* Footer */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Database className="h-3 w-3 text-slate-400" />
            <span>{localizeOrigin(data.origin)}</span>
            <span>·</span>
            <span className="text-slate-500">{localizeSourceName(data.sourceName)}</span>
          </span>
          <span className="font-medium text-emerald-600">
            {t('latestLabel')}: {data.latestPeriod} · {t('freshFresh')}
          </span>
        </div>
      </article>

      {/* Enlarged Pop-up Modal */}
      <ChartModalShell
        open={expanded}
        title={
          isZh
            ? `按年齡組別及性別劃分失業率與失業人數（${data.latestPeriod}）`
            : `Unemployment by Age Group & Sex (${data.latestPeriod})`
        }
        subtitle={
          isZh
            ? '政府統計處表 210-06401 及表 210-06103 — 3 個月移動平均失業率（%）及失業人數（千人）'
            : 'C&SD Tables 210-06401 & 210-06103 — 3-month moving average unemployment rate (%) & unemployed persons (thousands)'
        }
        onClose={() => setExpanded(false)}
        onOpenMethodology={onOpenDetail}
        onDownloadPng={() => downloadChartPng(modalChartRef.current, 'HK Unemployment by Age and Sex')}
        onDownloadCsv={handleDownloadCsv}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-slate-50/90 p-3 ring-1 ring-inset ring-slate-200/70">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-semibold">
              {(
                [
                  { id: 'age_sex', label: isZh ? '按年齡及性別' : 'By Age & Sex' },
                  { id: 'sex_trend', label: isZh ? '性別走勢' : 'Sex Trend' },
                  { id: 'age_trend', label: isZh ? '年齡組別走勢' : 'Age Group Trend' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setModalView(opt.id)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    modalView === opt.id ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {modalView !== 'age_trend' ? (
              <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-semibold">
                {(
                  [
                    { id: 'rate', label: isZh ? '失業率 (%)' : 'Rate (%)' },
                    { id: 'persons', label: isZh ? '失業人數 (千人)' : "Persons ('000)" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setModalMetric(opt.id)}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      modalMetric === opt.id ? 'bg-white text-teal-800 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            ) : (
              hasAgeSexSplit && (
                <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-semibold">
                  {(
                    [
                      { id: 'all', label: isZh ? '全部' : 'All' },
                      { id: 'male', label: isZh ? '男性' : 'Male' },
                      { id: 'female', label: isZh ? '女性' : 'Female' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setModalAgeSexFilter(opt.id)}
                      className={`rounded-lg px-2.5 py-1 transition ${
                        modalAgeSexFilter === opt.id
                          ? 'bg-white text-teal-800 shadow-2xs'
                          : 'text-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )
            )}

            {modalView !== 'age_sex' && (
              <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-semibold">
                {(['1Y', '3Y', '5Y', 'ALL'] as Timeframe[]).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setModalTf(tf)}
                    className={`rounded-lg px-2 py-1 transition ${
                      modalTf === tf ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    {tf === 'ALL' ? t('rangeAll') : tf}
                  </button>
                ))}
              </div>
            )}
          </div>

          {modalView !== 'age_sex' && events.length > 0 && (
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

        {modalView !== 'age_sex' && modalShowEvents && events.length > 0 && onOpenEvent && (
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

        <div ref={modalContainerRef} className="mt-3 h-[52vh] min-h-[360px] w-full sm:h-[58vh]" />
      </ChartModalShell>
    </>
  );
}
