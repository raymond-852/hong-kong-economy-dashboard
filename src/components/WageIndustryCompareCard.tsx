import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Info, Maximize2 } from 'lucide-react';
import type {
  FdhFilterMode,
  IndustryMmeeItem,
  IndustryWageSpreadItem,
  WageFdhSplit,
} from '../types';
import { useI18n } from '../i18n/I18nContext';
import { WAGE_INDUSTRY_ZH } from '../i18n/domainZh';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

type IndWageView = 'spread' | 'mmee_sex';

function fmtHkd(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  return `HK$${Math.round(v).toLocaleString()}`;
}

function getIndLabel(name: string, isZh: boolean): string {
  return isZh ? WAGE_INDUSTRY_ZH[name] ?? name : name;
}

function buildSpreadOption(params: {
  items: IndustryWageSpreadItem[];
  latestYear: string;
  isCompact: boolean;
  isModal: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { items, latestYear, isCompact, isModal, isZh } = params;
  const ordered = [...items].reverse();

  return {
    animationDuration: 320,
    grid: {
      top: 40,
      right: isCompact ? 16 : 30,
      bottom: 24,
      left: isCompact ? 142 : isModal ? 240 : 215,
    },
    legend: {
      top: 0,
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { color: '#475569', fontSize: isCompact ? 10 : 11 },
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
        const it = ordered[first.dataIndex];
        if (!it) return '';
        const dot = (c: string) =>
          `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${c};border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>`;
        const yoyStr =
          it.yoyPct !== null ? `${it.yoyPct >= 0 ? '+' : ''}${it.yoyPct.toFixed(1)}%` : '—';
        const lbl = getIndLabel(it.name, isZh);
        return [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${lbl} (${latestYear}, ${isZh ? '不包括外傭' : 'Excl. FDH'})</div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#059669')}${isZh ? '第 75 百分位數（較高）' : '75th Percentile (Upper)'}:</span><strong style="color:#ffffff">${fmtHkd(it.p75)}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#2563eb')}${isZh ? '第 50 百分位數（中位數）' : '50th Percentile (Median)'}:</span><strong style="color:#93c5fd">${fmtHkd(it.median)}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#f59e0b')}${isZh ? '第 25 百分位數（入門）' : '25th Percentile (Entry)'}:</span><strong style="color:#ffffff">${fmtHkd(it.p25)}</strong></div>`,
          `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.2);display:flex;justify-content:space-between;gap:16px;font-size:11px"><span style="color:#cbd5e1">${isZh ? '中位數按年變動' : 'Median YoY Change'}:</span><strong style="color:#6ee7b7">${yoyStr}</strong></div>`,
        ].join('');
      },
    },
    xAxis: {
      type: 'value',
      splitNumber: isCompact ? 3 : 5,
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        formatter: (v: number) => `${(v / 1000).toFixed(0)}k`,
      },
    },
    yAxis: {
      type: 'category',
      data: ordered.map((it) => {
        const lbl = getIndLabel(it.name, isZh);
        return isCompact && lbl.length > (isZh ? 11 : 22) ? `${lbl.slice(0, isZh ? 10 : 20)}…` : lbl;
      }),
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: { color: '#334155', fontSize: isCompact ? 9.5 : 11, fontWeight: 500 },
    },
    series: [
      {
        name: isZh ? '第 25 百分位數（入門）' : '25th Percentile (Entry)',
        type: 'bar',
        barMaxWidth: 8,
        itemStyle: { color: '#f59e0b', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((it) => it.p25),
      },
      {
        name: isZh ? '中位數（第 50）' : 'Median (50th)',
        type: 'bar',
        barMaxWidth: 9,
        itemStyle: { color: '#2563eb', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((it) => it.median),
      },
      {
        name: isZh ? '第 75 百分位數（較高）' : '75th Percentile (Upper)',
        type: 'bar',
        barMaxWidth: 8,
        itemStyle: { color: '#059669', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((it) => it.p75),
      },
    ],
  };
}

function buildMmeeOption(params: {
  items: IndustryMmeeItem[];
  latestPeriod: string;
  fdhMode: FdhFilterMode;
  isCompact: boolean;
  isModal: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { items, latestPeriod, fdhMode, isCompact, isModal, isZh } = params;
  const ordered = [...items].reverse();
  const fdhTag = fdhMode === 'excl' ? (isZh ? '不包括外傭' : 'Excl. FDH') : isZh ? '包括外傭' : 'Incl. FDH';

  return {
    animationDuration: 320,
    grid: {
      top: 40,
      right: isCompact ? 16 : 30,
      bottom: 24,
      left: isCompact ? 142 : isModal ? 240 : 215,
    },
    legend: {
      top: 0,
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { color: '#475569', fontSize: isCompact ? 10 : 11 },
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
        const it = ordered[first.dataIndex];
        if (!it) return '';
        const dot = (c: string) =>
          `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${c};border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>`;
        const yoyStr =
          it.yoyPct !== null ? `${it.yoyPct >= 0 ? '+' : ''}${it.yoyPct.toFixed(1)}%` : '—';
        const lbl = getIndLabel(it.name, isZh);
        return [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${lbl} (${latestPeriod}, ${fdhTag})</div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#0f766e')}${isZh ? '整體中位數' : 'Overall Median'}:</span><strong style="color:#ffffff">${fmtHkd(it.total)}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#2563eb')}${isZh ? '男性中位數' : 'Male Median'}:</span><strong style="color:#ffffff">${fmtHkd(it.male)}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#e11d48')}${isZh ? '女性中位數' : 'Female Median'}:</span><strong style="color:#ffffff">${fmtHkd(it.female)}</strong></div>`,
          `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.2);display:flex;justify-content:space-between;gap:16px;font-size:11px"><span style="color:#cbd5e1">${isZh ? '整體按年變動' : 'Overall YoY Change'}:</span><strong style="color:#6ee7b7">${yoyStr}</strong></div>`,
        ].join('');
      },
    },
    xAxis: {
      type: 'value',
      splitNumber: isCompact ? 3 : 5,
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        formatter: (v: number) => `${(v / 1000).toFixed(0)}k`,
      },
    },
    yAxis: {
      type: 'category',
      data: ordered.map((it) => {
        const lbl = getIndLabel(it.name, isZh);
        return isCompact && lbl.length > (isZh ? 11 : 22) ? `${lbl.slice(0, isZh ? 10 : 20)}…` : lbl;
      }),
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: { color: '#334155', fontSize: isCompact ? 9.5 : 11, fontWeight: 500 },
    },
    series: [
      {
        name: isZh ? '男性（港元）' : 'Male (HK$)',
        type: 'bar',
        barMaxWidth: 10,
        itemStyle: { color: '#2563eb', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((it) => it.male),
      },
      {
        name: isZh ? '女性（港元）' : 'Female (HK$)',
        type: 'bar',
        barMaxWidth: 10,
        itemStyle: { color: '#e11d48', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((it) => it.female),
      },
      {
        name: isZh ? '整體（港元）' : 'Overall (HK$)',
        type: 'bar',
        barMaxWidth: 10,
        itemStyle: { color: '#0f766e', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((it) => it.total),
      },
    ],
  };
}

interface WageIndustryCompareCardProps {
  industrySpread: { latestYear: string; items: IndustryWageSpreadItem[] };
  industryMmee: WageFdhSplit<{ latestPeriod: string; items: IndustryMmeeItem[] }>;
  fdhMode: FdhFilterMode;
  onOpenDetail: () => void;
}

export function WageIndustryCompareCard({
  industrySpread,
  industryMmee,
  fdhMode,
  onOpenDetail,
}: WageIndustryCompareCardProps) {
  const { isZh, t } = useI18n();
  const [view, setView] = useState<IndWageView>('spread');
  const [isCompact, setIsCompact] = useState(false);

  const [expanded, setExpanded] = useState(false);
  const [modalView, setModalView] = useState<IndWageView>('spread');
  const [modalFdh, setModalFdh] = useState<FdhFilterMode>(fdhMode);
  const [modalCompact, setModalCompact] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const modalChartRef = useRef<echarts.ECharts | null>(null);

  const activeMmee = fdhMode === 'excl' ? industryMmee.exclFdh : industryMmee.inclFdh;
  const modalMmee = modalFdh === 'excl' ? industryMmee.exclFdh : industryMmee.inclFdh;

  const handleOpenExpand = () => {
    setModalView(view);
    setModalFdh(fdhMode);
    setExpanded(true);
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = echarts.init(el);
    chartRef.current = chart;
    setIsCompact(el.clientWidth < 540);
    const ro = new ResizeObserver(() => {
      setIsCompact(el.clientWidth < 540);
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
      view === 'spread'
        ? buildSpreadOption({
            items: industrySpread.items,
            latestYear: industrySpread.latestYear,
            isCompact,
            isModal: false,
            isZh,
          })
        : buildMmeeOption({
            items: activeMmee.items,
            latestPeriod: activeMmee.latestPeriod,
            fdhMode,
            isCompact,
            isModal: false,
            isZh,
          });
    chartRef.current.setOption(opt, true);
    chartRef.current.resize();
  }, [view, industrySpread, activeMmee, fdhMode, isCompact, isZh]);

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
      modalView === 'spread'
        ? buildSpreadOption({
            items: industrySpread.items,
            latestYear: industrySpread.latestYear,
            isCompact: modalCompact,
            isModal: true,
            isZh,
          })
        : buildMmeeOption({
            items: modalMmee.items,
            latestPeriod: modalMmee.latestPeriod,
            fdhMode: modalFdh,
            isCompact: modalCompact,
            isModal: true,
            isZh,
          });
    modalChartRef.current.setOption(opt, true);
    modalChartRef.current.resize();
  }, [expanded, modalView, industrySpread, modalMmee, modalFdh, modalCompact, isZh]);

  const handleDownloadCsv = () => {
    if (modalView === 'spread') {
      downloadCsv(
        ['Industry', 'Year', '25th Percentile (HK$)', 'Median (HK$)', '75th Percentile (HK$)', 'Median YoY %'],
        industrySpread.items.map((it) => [it.name, it.latestYear, it.p25, it.median, it.p75, it.yoyPct]),
        'HK Monthly Wage Distribution by Industry'
      );
    } else {
      downloadCsv(
        ['Industry', 'Period', 'Overall (HK$)', 'Male (HK$)', 'Female (HK$)', 'YoY %'],
        modalMmee.items.map((it) => [it.name, modalMmee.latestPeriod, it.total, it.male, it.female, it.yoyPct]),
        `HK Median Earnings by Industry ${modalFdh}`
      );
    }
  };

  const highestSpread = industrySpread.items[0];
  const lowestSpread = industrySpread.items[industrySpread.items.length - 1];
  const widestSpread = [...industrySpread.items].sort((a, b) => (b.p75 - b.p25) - (a.p75 - a.p25))[0];
  const fdhLabel = fdhMode === 'excl' ? t('exclFdh') : t('inclFdh');

  if (!highestSpread) return null;

  return (
    <>
      <article className="group flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-slate-300/80 hover:shadow-md sm:p-5 lg:col-span-2">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenDetail}
                className="group/title inline-flex items-center gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-emerald-700 sm:text-lg"
              >
                <span>
                  {isZh
                    ? '香港各行業僱員每月薪酬比較'
                    : 'Employee Monthly Salaries Across Hong Kong Industries'}
                </span>
                <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-emerald-600" />
              </button>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200/80">
                {view === 'spread'
                  ? isZh
                    ? '統計調查範圍不包括外傭'
                    : 'Excl. FDH by C&SD Survey Scope'
                  : fdhLabel}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {isZh
                ? `對比 16 個行業之第 25／中位數／第 75 百分位月薪（AEHS ${industrySpread.latestYear}）或按行業及性別劃分之就業收入（${activeMmee.latestPeriod}）`
                : `Compare 25th / Median / 75th percentile monthly wages across 16 industries (AEHS ${industrySpread.latestYear}) or Male vs. Female earnings by sector (${activeMmee.latestPeriod})`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(
                [
                  { id: 'spread', label: isZh ? '工資區間 (P25/50/75)' : 'Wage Range (P25/50/75)' },
                  { id: 'mmee_sex', label: isZh ? '按行業與性別' : 'By Industry & Gender' },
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
              className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-700"
              aria-label={t('enlargeChart')}
              title={t('enlargeChart')}
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 4 Summary Tiles */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl bg-emerald-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-emerald-700">
              {isZh ? '最高中位數行業' : 'Highest Median Sector'}
            </div>
            <div className="mt-0.5 truncate font-display text-sm font-extrabold text-emerald-900">
              {getIndLabel(highestSpread.name, isZh)}
            </div>
            <div className="text-[10px] text-emerald-700/80">
              {isZh ? '中位數' : 'Median'} {fmtHkd(highestSpread.median)} (P75 {fmtHkd(highestSpread.p75)})
            </div>
          </div>
          {lowestSpread && (
            <div className="rounded-xl bg-amber-50/80 px-3 py-2">
              <div className="text-[11px] font-medium text-amber-800">
                {isZh ? '最低中位數行業' : 'Lowest Median Sector'}
              </div>
              <div className="mt-0.5 truncate font-display text-sm font-extrabold text-amber-950">
                {getIndLabel(lowestSpread.name, isZh)}
              </div>
              <div className="text-[10px] text-amber-800/80">
                {isZh ? '中位數' : 'Median'} {fmtHkd(lowestSpread.median)} (P25 {fmtHkd(lowestSpread.p25)})
              </div>
            </div>
          )}
          {widestSpread && (
            <div className="rounded-xl bg-blue-50/70 px-3 py-2">
              <div className="text-[11px] font-medium text-blue-700">
                {isZh ? 'P25–P75 差距最大' : 'Widest P25–P75 Spread'}
              </div>
              <div className="mt-0.5 truncate font-display text-sm font-extrabold text-blue-900">
                {getIndLabel(widestSpread.name, isZh)}
              </div>
              <div className="text-[10px] text-blue-700/80">
                {fmtHkd(widestSpread.p75 - widestSpread.p25)} {isZh ? '四分位間距' : 'interquartile gap'}
              </div>
            </div>
          )}
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <div className="text-[11px] font-medium text-slate-500">
              {isZh ? '最高／最低行業倍數' : 'Top / Bottom Median'}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-slate-900">
              {lowestSpread && lowestSpread.median > 0
                ? `${(highestSpread.median / lowestSpread.median).toFixed(2)}×`
                : '—'}
            </div>
            <div className="text-[10px] text-slate-500">
              {isZh ? '跨行業薪酬離散度' : 'Cross-industry pay dispersion'}
            </div>
          </div>
        </div>

        <div
          ref={containerRef}
          onClick={handleOpenExpand}
          className={`mt-3 w-full cursor-zoom-in ${
            view === 'spread' ? 'h-[470px] sm:h-[510px]' : 'h-[360px] sm:h-[395px]'
          }`}
          title={t('clickToEnlarge')}
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Database className="h-3 w-3 text-slate-400" />
            <span>{isZh ? '政府統計處 API' : 'C&SD API'}</span>
            <span>·</span>
            <span className="text-slate-500">
              {view === 'spread'
                ? isZh
                  ? '收入及工時按年統計調查（表 220-23015）'
                  : 'Annual Earnings & Hours Survey (Table 220-23015)'
                : isZh
                  ? `綜合住戶統計調查（表 ${fdhMode === 'excl' ? '210-06316A' : '210-06316'}）`
                  : `General Household Survey (${fdhMode === 'excl' ? 'Table 210-06316A' : 'Table 210-06316'})`}
            </span>
          </span>
          <span className="font-medium text-indigo-600">
            {view === 'spread'
              ? isZh
                ? `最新：${industrySpread.latestYear} · 年度結構數據`
                : `Latest: ${industrySpread.latestYear} · Annual Structural`
              : `${t('latestLabel')}: ${activeMmee.latestPeriod} · ${t('freshFresh')}`}
          </span>
        </div>
      </article>

      <ChartModalShell
        open={expanded}
        title={
          isZh
            ? '香港各行業僱員每月薪酬比較'
            : 'Employee Monthly Salaries Across Hong Kong Industries'
        }
        subtitle={
          isZh
            ? '對比各行業第 25／中位數／第 75 百分位月薪分佈（AEHS）及男女收入中位數'
            : 'Compare P25 / Median / P75 monthly wage distributions (AEHS) and Gender-split median earnings across industries'
        }
        onClose={() => setExpanded(false)}
        onOpenMethodology={onOpenDetail}
        onDownloadPng={() => downloadChartPng(modalChartRef.current, 'HK Industry Monthly Salaries')}
        onDownloadCsv={handleDownloadCsv}
        headerRight={
          <div className="flex flex-wrap items-center gap-1.5">
            {modalView === 'mmee_sex' && (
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
            )}
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(
                [
                  { id: 'spread', label: isZh ? '工資區間 (P25/50/75)' : 'Wage Range (P25/50/75)' },
                  { id: 'mmee_sex', label: isZh ? '按行業與性別' : 'By Industry & Gender' },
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
          </div>
        }
      >
        <div
          ref={modalContainerRef}
          className={modalView === 'spread' ? 'h-[610px] w-full' : 'h-[500px] w-full'}
        />
      </ChartModalShell>
    </>
  );
}
