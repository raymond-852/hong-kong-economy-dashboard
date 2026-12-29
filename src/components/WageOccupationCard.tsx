import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Info, Maximize2 } from 'lucide-react';
import type { FdhFilterMode, OccupationEarningsData, WageFdhSplit } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { OCCUPATION_ZH } from '../i18n/domainZh';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

type OccView = 'ranked' | 'trend';

const OCC_PALETTE = [
  '#2563eb',
  '#7c3aed',
  '#0f766e',
  '#0284c7',
  '#f59e0b',
  '#ea580c',
  '#db2777',
  '#64748b',
];

function fmtHkd(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  return `HK$${Math.round(v).toLocaleString()}`;
}

function shortOccName(name: string, isZh: boolean): string {
  if (isZh) return OCCUPATION_ZH[name] ?? name;
  const map: Record<string, string> = {
    'Plant and machine operators and assemblers': 'Machine Operators & Drivers',
    'Craft and related trades workers': 'Craft & Trades Workers',
    'Services and sales workers': 'Services & Sales Workers',
    'Clerical support workers': 'Clerical Support Workers',
    'Associate professionals': 'Associate Professionals',
    'Elementary occupations': 'Elementary Occupations',
  };
  return map[name] ?? name;
}

function buildOccRankedOption(params: {
  data: OccupationEarningsData;
  fdhMode: FdhFilterMode;
  isCompact: boolean;
  isModal: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { data, fdhMode, isCompact, isModal, isZh } = params;
  const ordered = [...data.occupations].reverse();
  const fdhTag = fdhMode === 'excl' ? (isZh ? '不包括外傭' : 'Excl. FDH') : isZh ? '包括外傭' : 'Incl. FDH';

  return {
    animationDuration: 320,
    grid: {
      top: 40,
      right: isCompact ? 16 : 30,
      bottom: 24,
      left: isCompact ? 136 : isModal ? 215 : 195,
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
        const o = ordered[first.dataIndex];
        if (!o) return '';
        const dot = (c: string) =>
          `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${c};border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>`;
        const yoyStr =
          o.yoyPct !== null ? `${o.yoyPct >= 0 ? '+' : ''}${o.yoyPct.toFixed(1)}%` : '—';
        const lbl = shortOccName(o.name, isZh);
        return [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${lbl} (${data.latestPeriod}, ${fdhTag})</div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#0f766e')}${isZh ? '整體中位數' : 'Overall Median'}:</span><strong style="color:#ffffff">${fmtHkd(o.total)}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#2563eb')}${isZh ? '男性中位數' : 'Male Median'}:</span><strong style="color:#ffffff">${fmtHkd(o.male)}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#e11d48')}${isZh ? '女性中位數' : 'Female Median'}:</span><strong style="color:#ffffff">${fmtHkd(o.female)}</strong></div>`,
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
      data: ordered.map((o) => {
        const lbl = shortOccName(o.name, isZh);
        return isCompact && lbl.length > (isZh ? 10 : 20) ? `${lbl.slice(0, isZh ? 9 : 18)}…` : lbl;
      }),
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: { color: '#334155', fontSize: isCompact ? 10 : 11, fontWeight: 500 },
    },
    series: [
      {
        name: isZh ? '男性（港元）' : 'Male (HK$)',
        type: 'bar',
        barMaxWidth: 10,
        itemStyle: { color: '#2563eb', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((o) => o.male),
      },
      {
        name: isZh ? '女性（港元）' : 'Female (HK$)',
        type: 'bar',
        barMaxWidth: 10,
        itemStyle: { color: '#e11d48', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((o) => o.female),
      },
      {
        name: isZh ? '整體（港元）' : 'Overall (HK$)',
        type: 'bar',
        barMaxWidth: 10,
        itemStyle: { color: '#0f766e', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((o) => o.total),
      },
    ],
  };
}

function buildOccTrendOption(params: {
  data: OccupationEarningsData;
  isCompact: boolean;
  enableDataZoom: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { data, isCompact, enableDataZoom, isZh } = params;
  const years = data.trendYears;

  const seriesList: echarts.SeriesOption[] = data.occupations.map((o, idx) => {
    const color = OCC_PALETTE[idx % OCC_PALETTE.length];
    const yrMap = data.byOccYear[o.name] ?? {};
    return {
      name: shortOccName(o.name, isZh),
      type: 'line',
      smooth: 0.2,
      symbol: 'circle',
      symbolSize: 5,
      lineStyle: { width: 2.25, color },
      itemStyle: { color },
      data: years.map((yr) => yrMap[yr] ?? null),
    };
  });

  return {
    animationDuration: 320,
    grid: {
      top: 46,
      right: isCompact ? 14 : 24,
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
        const arr = (Array.isArray(tipParams) ? tipParams : [tipParams]) as {
          seriesName?: string;
          value?: number | null;
          color?: string;
          axisValue?: string;
        }[];
        const yr = arr[0]?.axisValue ?? '';
        const lines = [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${yr} ${isZh ? '年度月薪中位數（港元）' : 'Annual Median (HK$)'}</div>`,
        ];
        for (const p of arr) {
          if (p.value === null || p.value === undefined) continue;
          const dot = `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${p.color ?? '#fff'};border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>`;
          lines.push(
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#e2e8f0">${dot}${p.seriesName}:</span><strong style="color:#ffffff">${fmtHkd(p.value)}</strong></div>`
          );
        }
        return lines.join('');
      },
    },
    xAxis: {
      type: 'category',
      data: years,
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: { color: '#64748b', fontSize: isCompact ? 10 : 11 },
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
    series: seriesList,
  };
}

interface WageOccupationCardProps {
  data: WageFdhSplit<OccupationEarningsData>;
  fdhMode: FdhFilterMode;
  onOpenDetail: () => void;
}

export function WageOccupationCard({ data, fdhMode, onOpenDetail }: WageOccupationCardProps) {
  const { isZh, t } = useI18n();
  const [view, setView] = useState<OccView>('ranked');
  const [isCompact, setIsCompact] = useState(false);

  const [expanded, setExpanded] = useState(false);
  const [modalView, setModalView] = useState<OccView>('ranked');
  const [modalFdh, setModalFdh] = useState<FdhFilterMode>(fdhMode);
  const [modalCompact, setModalCompact] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const modalChartRef = useRef<echarts.ECharts | null>(null);

  const activeData = fdhMode === 'excl' ? data.exclFdh : data.inclFdh;
  const modalData = modalFdh === 'excl' ? data.exclFdh : data.inclFdh;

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
      view === 'ranked'
        ? buildOccRankedOption({ data: activeData, fdhMode, isCompact, isModal: false, isZh })
        : buildOccTrendOption({ data: activeData, isCompact, enableDataZoom: false, isZh });
    chartRef.current.setOption(opt, true);
    chartRef.current.resize();
  }, [activeData, view, fdhMode, isCompact, isZh]);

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
      modalView === 'ranked'
        ? buildOccRankedOption({ data: modalData, fdhMode: modalFdh, isCompact: modalCompact, isModal: true, isZh })
        : buildOccTrendOption({ data: modalData, isCompact: modalCompact, enableDataZoom: true, isZh });
    modalChartRef.current.setOption(opt, true);
    modalChartRef.current.resize();
  }, [expanded, modalData, modalView, modalFdh, modalCompact, isZh]);

  const handleDownloadCsv = () => {
    downloadCsv(
      ['Occupation', 'Overall (HK$)', 'Male (HK$)', 'Female (HK$)', 'YoY %'],
      modalData.occupations.map((o) => [o.name, o.total, o.male, o.female, o.yoyPct]),
      `HK Earnings by Occupation ${modalFdh}`
    );
  };

  const topOcc = activeData.occupations[0];
  const botOcc = activeData.occupations[activeData.occupations.length - 1];
  const profOcc = activeData.occupations.find((o) => o.name === 'Professionals');
  const elemOcc = activeData.occupations.find((o) => o.name === 'Elementary occupations');
  const fdhLabel = fdhMode === 'excl' ? t('exclFdh') : t('inclFdh');

  if (!topOcc) return null;

  return (
    <>
      <article className="group flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-slate-300/80 hover:shadow-md sm:p-5 lg:col-span-2">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenDetail}
                className="group/title inline-flex items-center gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-indigo-700 sm:text-lg"
              >
                <span>
                  {isZh
                    ? '按職位／職業組別劃分每月就業收入'
                    : 'Monthly Earnings by Job Position / Occupation'}
                </span>
                <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-indigo-600" />
              </button>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200/80">
                {fdhLabel}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {isZh
                ? `涵蓋全港 ${activeData.occupations.length} 個官方職業組別按性別劃分之每月就業收入中位數（港元，${activeData.latestPeriod}）`
                : `Median monthly employment earnings (HK$) across all ${activeData.occupations.length} official Hong Kong occupational groups by sex (${activeData.latestPeriod})`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(
                [
                  { id: 'ranked', label: isZh ? '按性別排名' : 'Ranked by Sex' },
                  { id: 'trend', label: isZh ? '年度走勢' : 'Annual Trend' },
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
              className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 shadow-2xs transition hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700"
              aria-label={t('enlargeChart')}
              title={t('enlargeChart')}
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 4 Summary Tiles */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl bg-indigo-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-indigo-700">
              {isZh ? `最高職位（${shortOccName(topOcc.name, true)}）` : `Top Role (${topOcc.name})`}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-indigo-900">
              {fmtHkd(topOcc.total)}
            </div>
            <div className="text-[10px] text-indigo-700/80">
              {isZh ? '男' : 'M'} {fmtHkd(topOcc.male)} · {isZh ? '女' : 'F'} {fmtHkd(topOcc.female)}
            </div>
          </div>
          {profOcc && (
            <div className="rounded-xl bg-blue-50/70 px-3 py-2">
              <div className="text-[11px] font-medium text-blue-700">
                {shortOccName(profOcc.name, isZh)}
              </div>
              <div className="mt-0.5 font-display text-base font-extrabold text-blue-900">
                {fmtHkd(profOcc.total)}
              </div>
              <div className="text-[10px] text-blue-700/80">
                {isZh ? '男' : 'M'} {fmtHkd(profOcc.male)} · {isZh ? '女' : 'F'} {fmtHkd(profOcc.female)}
              </div>
            </div>
          )}
          {elemOcc && (
            <div className="rounded-xl bg-amber-50/80 px-3 py-2">
              <div className="text-[11px] font-medium text-amber-800">
                {isZh ? `非技術工人（${fdhLabel}）` : `Elementary (${fdhLabel})`}
              </div>
              <div className="mt-0.5 font-display text-base font-extrabold text-amber-950">
                {fmtHkd(elemOcc.total)}
              </div>
              <div className="text-[10px] text-amber-800/80">
                {isZh ? '男' : 'M'} {fmtHkd(elemOcc.male)} · {isZh ? '女' : 'F'} {fmtHkd(elemOcc.female)}
              </div>
            </div>
          )}
          {botOcc && (
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              <div className="text-[11px] font-medium text-slate-500">
                {isZh ? '最高／最低倍數' : 'Top / Bottom Ratio'}
              </div>
              <div className="mt-0.5 font-display text-base font-extrabold text-slate-900">
                {botOcc.total > 0 ? `${(topOcc.total / botOcc.total).toFixed(1)}×` : '—'}
              </div>
              <div className="text-[10px] text-slate-500">
                {shortOccName(topOcc.name, isZh)} vs. {shortOccName(botOcc.name, isZh)}
              </div>
            </div>
          )}
        </div>

        <div
          ref={containerRef}
          onClick={handleOpenExpand}
          className={`mt-3 w-full cursor-zoom-in ${
            view === 'ranked' ? 'h-[370px] sm:h-[395px]' : 'h-[300px] sm:h-[330px]'
          }`}
          title={t('clickToEnlarge')}
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Database className="h-3 w-3 text-slate-400" />
            <span>{isZh ? '政府統計處 API' : 'C&SD API'}</span>
            <span>·</span>
            <span className="text-slate-500">
              {isZh
                ? `綜合住戶統計調查（表 ${fdhMode === 'excl' ? '210-06317A' : '210-06317'}）`
                : `General Household Survey (${fdhMode === 'excl' ? 'Table 210-06317A' : 'Table 210-06317'})`}
            </span>
          </span>
          <span className="font-medium text-emerald-600">
            {t('latestLabel')}: {activeData.latestPeriod} · {t('freshFresh')}
          </span>
        </div>
      </article>

      <ChartModalShell
        open={expanded}
        title={
          isZh
            ? '按職位／職業組別劃分每月就業收入'
            : 'Monthly Earnings by Job Position / Occupation'
        }
        subtitle={
          isZh
            ? '香港各職業組別每月就業收入中位數（港元）'
            : 'Median monthly employment earnings (HK$) across Hong Kong occupational groups'
        }
        onClose={() => setExpanded(false)}
        onOpenMethodology={onOpenDetail}
        onDownloadPng={() => downloadChartPng(modalChartRef.current, 'HK Earnings by Occupation')}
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
                  { id: 'ranked', label: isZh ? '按性別排名' : 'Ranked by Sex' },
                  { id: 'trend', label: isZh ? '年度走勢' : 'Annual Trend' },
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
          className={modalView === 'ranked' ? 'h-[520px] w-full' : 'h-[56vh] min-h-[380px] w-full'}
        />
      </ChartModalShell>
    </>
  );
}
