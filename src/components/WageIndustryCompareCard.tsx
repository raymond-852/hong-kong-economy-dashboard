import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Info, Maximize2 } from 'lucide-react';
import type {
  FdhFilterMode,
  IndustryMmeeItem,
  IndustryWageSpreadItem,
  WageFdhSplit,
} from '../types';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

type IndWageView = 'spread' | 'mmee_sex';

function fmtHkd(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  return `HK$${Math.round(v).toLocaleString()}`;
}

function buildSpreadOption(params: {
  items: IndustryWageSpreadItem[];
  latestYear: string;
  isCompact: boolean;
  isModal: boolean;
}): echarts.EChartsOption {
  const { items, latestYear, isCompact, isModal } = params;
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
        return [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${it.name} (${latestYear}, Excl. FDH)</div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#059669')}75th Percentile (Upper):</span><strong style="color:#ffffff">${fmtHkd(it.p75)}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#2563eb')}50th Percentile (Median):</span><strong style="color:#93c5fd">${fmtHkd(it.median)}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#f59e0b')}25th Percentile (Entry):</span><strong style="color:#ffffff">${fmtHkd(it.p25)}</strong></div>`,
          `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.2);display:flex;justify-content:space-between;gap:16px;font-size:11px"><span style="color:#cbd5e1">Median YoY Change:</span><strong style="color:#6ee7b7">${yoyStr}</strong></div>`,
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
      data: ordered.map((it) =>
        isCompact && it.name.length > 22 ? `${it.name.slice(0, 20)}…` : it.name
      ),
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: { color: '#334155', fontSize: isCompact ? 9.5 : 11, fontWeight: 500 },
    },
    series: [
      {
        name: '25th Percentile (Entry)',
        type: 'bar',
        barMaxWidth: 8,
        itemStyle: { color: '#f59e0b', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((it) => it.p25),
      },
      {
        name: 'Median (50th)',
        type: 'bar',
        barMaxWidth: 9,
        itemStyle: { color: '#2563eb', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((it) => it.median),
      },
      {
        name: '75th Percentile (Upper)',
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
}): echarts.EChartsOption {
  const { items, latestPeriod, fdhMode, isCompact, isModal } = params;
  const ordered = [...items].reverse();
  const fdhTag = fdhMode === 'excl' ? 'Excl. FDH' : 'Incl. FDH';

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
        return [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${it.name} (${latestPeriod}, ${fdhTag})</div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#0f766e')}Overall Median:</span><strong style="color:#ffffff">${fmtHkd(it.total)}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#2563eb')}Male Median:</span><strong style="color:#ffffff">${fmtHkd(it.male)}</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#e11d48')}Female Median:</span><strong style="color:#ffffff">${fmtHkd(it.female)}</strong></div>`,
          `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.2);display:flex;justify-content:space-between;gap:16px;font-size:11px"><span style="color:#cbd5e1">Overall YoY Change:</span><strong style="color:#6ee7b7">${yoyStr}</strong></div>`,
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
      data: ordered.map((it) =>
        isCompact && it.name.length > 22 ? `${it.name.slice(0, 20)}…` : it.name
      ),
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: { color: '#334155', fontSize: isCompact ? 9.5 : 11, fontWeight: 500 },
    },
    series: [
      {
        name: 'Male (HK$)',
        type: 'bar',
        barMaxWidth: 10,
        itemStyle: { color: '#2563eb', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((it) => it.male),
      },
      {
        name: 'Female (HK$)',
        type: 'bar',
        barMaxWidth: 10,
        itemStyle: { color: '#e11d48', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((it) => it.female),
      },
      {
        name: 'Overall (HK$)',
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
          })
        : buildMmeeOption({
            items: activeMmee.items,
            latestPeriod: activeMmee.latestPeriod,
            fdhMode,
            isCompact,
            isModal: false,
          });
    chartRef.current.setOption(opt, true);
    chartRef.current.resize();
  }, [view, industrySpread, activeMmee, fdhMode, isCompact]);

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
          })
        : buildMmeeOption({
            items: modalMmee.items,
            latestPeriod: modalMmee.latestPeriod,
            fdhMode: modalFdh,
            isCompact: modalCompact,
            isModal: true,
          });
    modalChartRef.current.setOption(opt, true);
    modalChartRef.current.resize();
  }, [expanded, modalView, industrySpread, modalMmee, modalFdh, modalCompact]);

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
  const fdhLabel = fdhMode === 'excl' ? 'Excl. FDH' : 'Incl. FDH';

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
                <span>Employee Monthly Salaries Across Hong Kong Industries</span>
                <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-emerald-600" />
              </button>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200/80">
                {view === 'spread' ? 'Excl. FDH by C&SD Survey Scope' : fdhLabel}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Compare 25th / Median / 75th percentile monthly wages across 16 industries (AEHS {industrySpread.latestYear}) or Male vs. Female earnings by sector ({activeMmee.latestPeriod})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(
                [
                  { id: 'spread', label: 'Wage Range (P25/50/75)' },
                  { id: 'mmee_sex', label: 'By Industry & Gender' },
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
              aria-label="Enlarge Industry Salaries Comparison chart"
              title="Enlarge chart"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 4 Summary Tiles */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl bg-emerald-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-emerald-700">Highest Median Sector</div>
            <div className="mt-0.5 truncate font-display text-sm font-extrabold text-emerald-900">
              {highestSpread.name}
            </div>
            <div className="text-[10px] text-emerald-700/80">
              Median {fmtHkd(highestSpread.median)} (P75 {fmtHkd(highestSpread.p75)})
            </div>
          </div>
          {lowestSpread && (
            <div className="rounded-xl bg-amber-50/80 px-3 py-2">
              <div className="text-[11px] font-medium text-amber-800">Lowest Median Sector</div>
              <div className="mt-0.5 truncate font-display text-sm font-extrabold text-amber-950">
                {lowestSpread.name}
              </div>
              <div className="text-[10px] text-amber-800/80">
                Median {fmtHkd(lowestSpread.median)} (P25 {fmtHkd(lowestSpread.p25)})
              </div>
            </div>
          )}
          {widestSpread && (
            <div className="rounded-xl bg-blue-50/70 px-3 py-2">
              <div className="text-[11px] font-medium text-blue-700">Widest P25–P75 Spread</div>
              <div className="mt-0.5 truncate font-display text-sm font-extrabold text-blue-900">
                {widestSpread.name}
              </div>
              <div className="text-[10px] text-blue-700/80">
                {fmtHkd(widestSpread.p75 - widestSpread.p25)} interquartile gap
              </div>
            </div>
          )}
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <div className="text-[11px] font-medium text-slate-500">Top / Bottom Median</div>
            <div className="mt-0.5 font-display text-base font-extrabold text-slate-900">
              {lowestSpread && lowestSpread.median > 0
                ? `${(highestSpread.median / lowestSpread.median).toFixed(2)}×`
                : '—'}
            </div>
            <div className="text-[10px] text-slate-500">Cross-industry pay dispersion</div>
          </div>
        </div>

        <div
          ref={containerRef}
          onClick={handleOpenExpand}
          className={`mt-3 w-full cursor-zoom-in ${
            view === 'spread' ? 'h-[470px] sm:h-[510px]' : 'h-[360px] sm:h-[395px]'
          }`}
          title="Click to enlarge chart"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Database className="h-3 w-3 text-slate-400" />
            <span>C&amp;SD API</span>
            <span>·</span>
            <span className="text-slate-500">
              {view === 'spread'
                ? 'Annual Earnings & Hours Survey (Table 220-23015)'
                : `General Household Survey (${fdhMode === 'excl' ? 'Table 210-06316A' : 'Table 210-06316'})`}
            </span>
          </span>
          <span className="font-medium text-indigo-600">
            {view === 'spread'
              ? `Latest: ${industrySpread.latestYear} · Annual Structural`
              : `Latest: ${activeMmee.latestPeriod} · Fresh`}
          </span>
        </div>
      </article>

      <ChartModalShell
        open={expanded}
        title="Employee Monthly Salaries Across Hong Kong Industries"
        subtitle="Compare P25 / Median / P75 monthly wage distributions (AEHS) and Gender-split median earnings across industries"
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
                    {m === 'excl' ? 'Excl. FDH' : 'Incl. FDH'}
                  </button>
                ))}
              </div>
            )}
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(
                [
                  { id: 'spread', label: 'Wage Range (P25/50/75)' },
                  { id: 'mmee_sex', label: 'By Industry & Gender' },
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
