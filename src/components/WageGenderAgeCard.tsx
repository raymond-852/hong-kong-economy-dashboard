import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Info, Maximize2 } from 'lucide-react';
import type {
  AgeEarningsSnapshot,
  FdhFilterMode,
  GenderEarningsRow,
  Timeframe,
  WageFdhSplit,
} from '../types';
import { useI18n } from '../i18n/I18nContext';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

type GenderAgeView = 'gender_trend' | 'age_gender';

function filterMonthly(rows: GenderEarningsRow[], tf: Timeframe): GenderEarningsRow[] {
  if (tf === 'ALL' || rows.length === 0) return rows;
  const count = tf === '1Y' ? 12 : tf === '3Y' ? 36 : 60;
  return rows.slice(-count);
}

function fmtHkd(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  return `HK$${Math.round(v).toLocaleString()}`;
}

function buildGenderTrendOption(params: {
  rows: GenderEarningsRow[];
  fdhMode: FdhFilterMode;
  isCompact: boolean;
  enableDataZoom: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { rows, fdhMode, isCompact, enableDataZoom, isZh } = params;
  const dates = rows.map((r) => r.date);
  const fdhTag = fdhMode === 'excl' ? (isZh ? '不包括外傭' : 'Excl. FDH') : isZh ? '包括外傭' : 'Incl. FDH';

  return {
    animationDuration: 320,
    grid: {
      top: 46,
      right: isCompact ? 42 : 52,
      bottom: enableDataZoom ? 64 : 28,
      left: isCompact ? 48 : 58,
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
            fillerColor: 'rgba(37, 99, 235, 0.14)',
            handleStyle: { color: '#2563eb', borderColor: '#2563eb' },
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
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${r.date} (${fdhTag})</div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#2563eb')}${isZh ? '男性中位數' : 'Male Median'}:</span><strong style="color:#ffffff">${fmtHkd(r.male)}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#0f766e')}${isZh ? '整體中位數' : 'Overall Median'}:</span><strong style="color:#ffffff">${fmtHkd(r.total)}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#e11d48')}${isZh ? '女性中位數' : 'Female Median'}:</span><strong style="color:#ffffff">${fmtHkd(r.female)}</strong></div>`,
          `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.2);display:flex;justify-content:space-between;gap:16px"><span style="color:#cbd5e1">${dot('#f59e0b')}${isZh ? '男女薪酬差距' : 'Male vs. Female Gap'}:</span><strong style="color:#fde68a">${r.gapPct.toFixed(1)}%</strong></div>`,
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
    yAxis: [
      {
        type: 'value',
        name: isZh ? '港元／月' : 'HK$ / Month',
        nameLocation: 'end',
        nameGap: 10,
        scale: true,
        nameTextStyle: { align: 'left', color: '#475569', fontSize: 11, fontWeight: 600 },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: {
          color: '#64748b',
          fontSize: isCompact ? 10 : 11,
          formatter: (v: number) => `${(v / 1000).toFixed(0)}k`,
        },
      },
      {
        type: 'value',
        name: isZh ? '差距 %' : 'Gap %',
        nameLocation: 'end',
        nameGap: 10,
        min: 0,
        max: 45,
        nameTextStyle: { align: 'right', color: '#d97706', fontSize: 11, fontWeight: 600 },
        splitLine: { show: false },
        axisLabel: { color: '#d97706', fontSize: isCompact ? 10 : 11, formatter: (v: number) => `${v}%` },
      },
    ],
    series: [
      {
        name: isZh ? '男性中位數（港元）' : 'Male Median (HK$)',
        type: 'line',
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 2.5, color: '#2563eb' },
        itemStyle: { color: '#2563eb' },
        data: rows.map((r) => r.male),
      },
      {
        name: isZh ? '整體中位數（港元）' : 'Overall Median (HK$)',
        type: 'line',
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 2.25, color: '#0f766e' },
        itemStyle: { color: '#0f766e' },
        data: rows.map((r) => r.total),
      },
      {
        name: isZh ? '女性中位數（港元）' : 'Female Median (HK$)',
        type: 'line',
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 2.5, color: '#e11d48' },
        itemStyle: { color: '#e11d48' },
        data: rows.map((r) => r.female),
      },
      {
        name: isZh ? '性別薪酬差距 (%)' : 'Gender Gap (%)',
        type: 'line',
        yAxisIndex: 1,
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 1.75, color: '#f59e0b', type: 'dashed' },
        itemStyle: { color: '#f59e0b' },
        data: rows.map((r) => r.gapPct),
      },
    ],
  };
}

function buildAgeGroupOption(params: {
  snapshot: AgeEarningsSnapshot;
  fdhMode: FdhFilterMode;
  isCompact: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { snapshot, fdhMode, isCompact, isZh } = params;
  const groups = snapshot.groups;
  const fdhTag = fdhMode === 'excl' ? (isZh ? '不包括外傭' : 'Excl. FDH') : isZh ? '包括外傭' : 'Incl. FDH';

  return {
    animationDuration: 320,
    grid: {
      top: isCompact ? 54 : 46,
      right: isCompact ? 14 : 24,
      bottom: 28,
      left: isCompact ? 48 : 58,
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
        const g = groups[first.dataIndex];
        if (!g) return '';
        const dot = (c: string) =>
          `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${c};border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>`;
        const gap = g.male > 0 ? (((g.male - g.female) / g.male) * 100).toFixed(1) : '0.0';
        return [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${isZh ? `${g.ageGroup} 歲` : `Age ${g.ageGroup}`} · ${snapshot.latestPeriod} (${fdhTag})</div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#2563eb')}${isZh ? '男性中位數' : 'Male Median'}:</span><strong style="color:#ffffff">${fmtHkd(g.male)}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#e11d48')}${isZh ? '女性中位數' : 'Female Median'}:</span><strong style="color:#ffffff">${fmtHkd(g.female)}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#0f766e')}${isZh ? '整體中位數' : 'Overall Median'}:</span><strong style="color:#6ee7b7">${fmtHkd(g.total)}</strong></div>`,
          `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.2);display:flex;justify-content:space-between;gap:16px;font-size:11px"><span style="color:#cbd5e1">${isZh ? '男女薪酬差距' : 'Male vs. Female Gap'}:</span><strong style="color:#fde68a">${gap}%</strong></div>`,
        ].join('');
      },
    },
    xAxis: {
      type: 'category',
      data: groups.map((g) => (isZh ? `${g.ageGroup}歲` : `Age ${g.ageGroup}`)),
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: { color: '#334155', fontSize: isCompact ? 10 : 11, fontWeight: 600 },
    },
    yAxis: {
      type: 'value',
      name: isZh ? '港元／月' : 'HK$ / Month',
      nameLocation: 'end',
      nameGap: 10,
      nameTextStyle: { align: 'left', color: '#475569', fontSize: 11, fontWeight: 600 },
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        formatter: (v: number) => `${(v / 1000).toFixed(0)}k`,
      },
    },
    series: [
      {
        name: isZh ? '男性中位數（港元）' : 'Male Median (HK$)',
        type: 'bar',
        barMaxWidth: 26,
        itemStyle: { color: '#2563eb', borderRadius: [4, 4, 0, 0] },
        data: groups.map((g) => g.male),
      },
      {
        name: isZh ? '女性中位數（港元）' : 'Female Median (HK$)',
        type: 'bar',
        barMaxWidth: 26,
        itemStyle: { color: '#e11d48', borderRadius: [4, 4, 0, 0] },
        data: groups.map((g) => g.female),
      },
      {
        name: isZh ? '整體中位數（港元）' : 'Overall Median (HK$)',
        type: 'line',
        smooth: 0.25,
        symbol: 'circle',
        symbolSize: 7,
        lineStyle: { width: 2.5, color: '#0f766e' },
        itemStyle: { color: '#0f766e' },
        data: groups.map((g) => g.total),
      },
    ],
  };
}

interface WageGenderAgeCardProps {
  genderTrend: WageFdhSplit<GenderEarningsRow[]>;
  ageEarnings: WageFdhSplit<AgeEarningsSnapshot>;
  fdhMode: FdhFilterMode;
  timeframe: Timeframe;
  onOpenDetail: () => void;
}

export function WageGenderAgeCard({
  genderTrend,
  ageEarnings,
  fdhMode,
  timeframe,
  onOpenDetail,
}: WageGenderAgeCardProps) {
  const { isZh, t } = useI18n();
  const [view, setView] = useState<GenderAgeView>('age_gender');
  const [isCompact, setIsCompact] = useState(false);

  const [expanded, setExpanded] = useState(false);
  const [modalView, setModalView] = useState<GenderAgeView>('age_gender');
  const [modalFdh, setModalFdh] = useState<FdhFilterMode>(fdhMode);
  const [modalTf, setModalTf] = useState<Timeframe>(timeframe);
  const [modalCompact, setModalCompact] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const modalChartRef = useRef<echarts.ECharts | null>(null);

  const activeGenderAll = fdhMode === 'excl' ? genderTrend.exclFdh : genderTrend.inclFdh;
  const visibleGender = useMemo(
    () => filterMonthly(activeGenderAll, timeframe),
    [activeGenderAll, timeframe]
  );
  const activeAge = fdhMode === 'excl' ? ageEarnings.exclFdh : ageEarnings.inclFdh;

  const modalGenderAll = modalFdh === 'excl' ? genderTrend.exclFdh : genderTrend.inclFdh;
  const modalGender = useMemo(
    () => filterMonthly(modalGenderAll, modalTf),
    [modalGenderAll, modalTf]
  );
  const modalAge = modalFdh === 'excl' ? ageEarnings.exclFdh : ageEarnings.inclFdh;

  const latestG = activeGenderAll[activeGenderAll.length - 1];
  const peakAge = [...activeAge.groups].sort((a, b) => b.total - a.total)[0];

  const handleOpenExpand = () => {
    setModalView(view);
    setModalFdh(fdhMode);
    setModalTf(timeframe);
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
      view === 'gender_trend'
        ? buildGenderTrendOption({ rows: visibleGender, fdhMode, isCompact, enableDataZoom: false, isZh })
        : buildAgeGroupOption({ snapshot: activeAge, fdhMode, isCompact, isZh });
    chartRef.current.setOption(opt, true);
  }, [view, visibleGender, activeAge, fdhMode, isCompact, isZh]);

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
      modalView === 'gender_trend'
        ? buildGenderTrendOption({
            rows: modalGender,
            fdhMode: modalFdh,
            isCompact: modalCompact,
            enableDataZoom: true,
            isZh,
          })
        : buildAgeGroupOption({ snapshot: modalAge, fdhMode: modalFdh, isCompact: modalCompact, isZh });
    modalChartRef.current.setOption(opt, true);
  }, [expanded, modalView, modalGender, modalAge, modalFdh, modalCompact, isZh]);

  const handleDownloadCsv = () => {
    if (modalView === 'gender_trend') {
      downloadCsv(
        ['Month', 'Overall (HK$)', 'Male (HK$)', 'Female (HK$)', 'Gender Gap (%)'],
        modalGender.map((r) => [r.date, r.total, r.male, r.female, r.gapPct]),
        `HK Monthly Earnings by Gender ${modalFdh}`
      );
    } else {
      downloadCsv(
        ['Age Group', 'Overall (HK$)', 'Male (HK$)', 'Female (HK$)'],
        modalAge.groups.map((g) => [g.ageGroup, g.total, g.male, g.female]),
        `HK Monthly Earnings by Age and Gender ${modalFdh}`
      );
    }
  };

  if (!latestG) return null;
  const fdhLabel = fdhMode === 'excl' ? t('exclFdh') : t('inclFdh');

  return (
    <>
      <article className="group flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-slate-300/80 hover:shadow-md sm:p-5 lg:col-span-2">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenDetail}
                className="group/title inline-flex items-center gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-blue-700 sm:text-lg"
              >
                <span>
                  {isZh
                    ? '按性別及年齡組別劃分每月就業收入'
                    : 'Monthly Employment Earnings by Gender & Age Group'}
                </span>
                <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-blue-600" />
              </button>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200/80">
                {fdhLabel}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {isZh
                ? '比較男女於不同職涯年齡層及歷年的每月就業收入中位數（切換上方外傭篩選可觀察外傭對女性收入中位數之影響）'
                : 'Compares Male vs. Female median monthly earnings across career age brackets and over time (toggle Excl./Incl. FDH above to see the FDH impact on female medians)'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(
                [
                  { id: 'age_gender', label: isZh ? '按年齡與性別' : 'By Age & Gender' },
                  { id: 'gender_trend', label: isZh ? '性別走勢' : 'Gender Trend' },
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

            <button
              type="button"
              onClick={handleOpenExpand}
              className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 shadow-2xs transition hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-700"
              aria-label={t('enlargeChart')}
              title={t('enlargeChart')}
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 4 Summary Tiles */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl bg-blue-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-blue-700">
              {isZh ? `男性中位數 (${latestG.date})` : `Male Median (${latestG.date})`}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-blue-900">
              {fmtHkd(latestG.male)}
            </div>
            <div className="text-[10px] text-blue-700/80">{fdhLabel}</div>
          </div>
          <div className="rounded-xl bg-rose-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-rose-700">
              {isZh ? `女性中位數 (${latestG.date})` : `Female Median (${latestG.date})`}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-rose-900">
              {fmtHkd(latestG.female)}
            </div>
            <div className="text-[10px] text-rose-700/80">{fdhLabel}</div>
          </div>
          <div className="rounded-xl bg-amber-50/80 px-3 py-2">
            <div className="text-[11px] font-medium text-amber-800">
              {isZh ? '性別薪酬差距' : 'Gender Pay Gap'}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-amber-950">
              {latestG.gapPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-amber-800/80">
              {isZh ? '（男 − 女）÷ 男' : '(Male − Female) / Male'}
            </div>
          </div>
          {peakAge && (
            <div className="rounded-xl bg-teal-50/70 px-3 py-2">
              <div className="text-[11px] font-medium text-teal-700">
                {isZh ? '最高收入年齡層' : 'Peak Earning Cohort'}
              </div>
              <div className="mt-0.5 font-display text-base font-extrabold text-teal-900">
                {isZh ? `${peakAge.ageGroup} 歲` : `Age ${peakAge.ageGroup}`}
              </div>
              <div className="text-[10px] text-teal-700/80">
                {isZh ? '整體' : 'Overall'} {fmtHkd(peakAge.total)}
              </div>
            </div>
          )}
        </div>

        <div
          ref={containerRef}
          onClick={handleOpenExpand}
          className="mt-3 h-[285px] w-full cursor-zoom-in sm:h-[315px]"
          title={t('clickToEnlarge')}
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Database className="h-3 w-3 text-slate-400" />
            <span>{isZh ? '政府統計處 API' : 'C&SD API'}</span>
            <span>·</span>
            <span className="text-slate-500">
              {isZh
                ? `綜合住戶統計調查（表 ${fdhMode === 'excl' ? '210-06314A' : '210-06314'}）`
                : `General Household Survey (${fdhMode === 'excl' ? 'Table 210-06314A' : 'Table 210-06314'})`}
            </span>
          </span>
          <span className="font-medium text-emerald-600">
            {t('latestLabel')}: {latestG.date} · {t('freshFresh')}
          </span>
        </div>
      </article>

      <ChartModalShell
        open={expanded}
        title={
          isZh
            ? '按性別及年齡組別劃分每月就業收入'
            : 'Monthly Employment Earnings by Gender & Age Group'
        }
        subtitle={
          isZh
            ? '按性別及年齡組別劃分每月就業收入中位數（港元）'
            : 'Median monthly employment earnings (HK$) by sex and age bracket'
        }
        onClose={() => setExpanded(false)}
        onOpenMethodology={onOpenDetail}
        onDownloadPng={() => downloadChartPng(modalChartRef.current, 'HK Earnings by Gender and Age')}
        onDownloadCsv={handleDownloadCsv}
        headerRight={
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(['excl', 'incl'] as FdhFilterMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModalFdh(m)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    modalFdh === m ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  {m === 'excl' ? t('exclFdh') : t('inclFdh')}
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(
                [
                  { id: 'age_gender', label: isZh ? '按年齡與性別' : 'By Age & Gender' },
                  { id: 'gender_trend', label: isZh ? '性別走勢' : 'Gender Trend' },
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
            {modalView === 'gender_trend' && (
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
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
        }
      >
        <div ref={modalContainerRef} className="h-[58vh] min-h-[380px] w-full sm:h-[64vh]" />
      </ChartModalShell>
    </>
  );
}
