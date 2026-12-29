import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Info, Maximize2 } from 'lucide-react';
import type { PopulationFdhData } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

type FdhView = 'breakdown' | 'fdh_by_sex';

function buildPopulationFdhOption(params: {
  data: PopulationFdhData;
  view: FdhView;
  isCompact: boolean;
  enableDataZoom: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { data, view, isCompact, enableDataZoom, isZh } = params;
  const rows = data.rows;
  const years = rows.map((r) => r.year);

  const tooltip: echarts.TooltipComponentOption = {
    trigger: 'axis',
    axisPointer: { type: view === 'breakdown' ? 'shadow' : 'line' },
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
      const fdhFemPct = r.fdhTotalK > 0 ? ((r.fdhFemaleK / r.fdhTotalK) * 100).toFixed(1) : '0.0';
      return [
        `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${isZh ? `${r.year} 年中 · 總人口：${r.totalM.toFixed(2)}M` : `${r.year} Mid-Year · Total: ${r.totalM.toFixed(2)}M`}</div>`,
        `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#2563eb')}${isZh ? '本地男性（不含外傭）' : 'Local Male (Excl. FDH)'}:</span><strong style="color:#ffffff">${r.localMaleM.toFixed(2)}M</strong></div>`,
        `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#e11d48')}${isZh ? '本地女性（不含外傭）' : 'Local Female (Excl. FDH)'}:</span><strong style="color:#ffffff">${r.localFemaleM.toFixed(2)}M</strong></div>`,
        `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.2)">`,
        `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#f59e0b')}${isZh ? '推算外傭總數' : 'Implied Total FDH'}:</span><strong style="color:#fde68a">${r.fdhTotalK.toFixed(1)}k (${r.fdhSharePct.toFixed(2)}%)</strong></div>`,
        `<div style="display:flex;justify-content:space-between;gap:16px;font-size:11px"><span style="color:#cbd5e1">${isZh ? '女性外傭／男性外傭' : 'Female FDH / Male FDH'}:</span><strong style="color:#ffffff">${r.fdhFemaleK.toFixed(1)}k (${fdhFemPct}%) / ${r.fdhMaleK.toFixed(1)}k</strong></div>`,
        `</div>`,
      ].join('');
    },
  };

  const dataZoom: echarts.DataZoomComponentOption[] | undefined = enableDataZoom
    ? [
        { type: 'inside', xAxisIndex: 0 },
        {
          type: 'slider',
          xAxisIndex: 0,
          bottom: 8,
          height: 22,
          borderColor: '#e2e8f0',
          backgroundColor: '#f8fafc',
          fillerColor: 'rgba(245, 158, 11, 0.16)',
          handleStyle: { color: '#d97706', borderColor: '#d97706' },
        },
      ]
    : undefined;

  if (view === 'breakdown') {
    return {
      animationDuration: 320,
      grid: {
        top: 44,
        right: isCompact ? 42 : 54,
        bottom: enableDataZoom ? 64 : 28,
        left: isCompact ? 46 : 56,
      },
      legend: {
        top: 0,
        type: 'scroll',
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { color: '#475569', fontSize: isCompact ? 9.5 : 11 },
      },
      dataZoom,
      tooltip,
      xAxis: {
        type: 'category',
        data: years,
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisTick: { show: false },
        axisLabel: { color: '#64748b', fontSize: isCompact ? 10 : 11, hideOverlap: true },
      },
      yAxis: [
        {
          type: 'value',
          name: isZh ? '百萬人' : 'Millions',
          nameLocation: 'end',
          nameGap: 10,
          nameTextStyle: { align: 'left', color: '#475569', fontSize: 11, fontWeight: 600 },
          splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
          axisLabel: { color: '#64748b', fontSize: isCompact ? 10 : 11, formatter: (v: number) => `${v}M` },
        },
        {
          type: 'value',
          name: isZh ? '外傭 %' : 'FDH %',
          nameLocation: 'end',
          nameGap: 10,
          min: 0,
          max: 7,
          nameTextStyle: { align: 'right', color: '#0f766e', fontSize: 11, fontWeight: 600 },
          splitLine: { show: false },
          axisLabel: { color: '#0f766e', fontSize: isCompact ? 10 : 11, formatter: (v: number) => `${v}%` },
        },
      ],
      series: [
        {
          name: isZh ? '本地男性（不含外傭）' : 'Local Male (Excl. FDH)',
          type: 'bar',
          stack: 'pop',
          itemStyle: { color: '#2563eb' },
          data: rows.map((r) => r.localMaleM),
        },
        {
          name: isZh ? '本地女性（不含外傭）' : 'Local Female (Excl. FDH)',
          type: 'bar',
          stack: 'pop',
          itemStyle: { color: '#e11d48' },
          data: rows.map((r) => r.localFemaleM),
        },
        {
          name: isZh ? '推算外傭（口徑差額）' : 'Implied FDH (Pop Gap)',
          type: 'bar',
          stack: 'pop',
          itemStyle: { color: '#f59e0b', borderRadius: [3, 3, 0, 0] },
          data: rows.map((r) => Number((r.fdhTotalK / 1000).toFixed(3))),
        },
        {
          name: isZh ? '外傭佔總人口比例 (%)' : 'FDH Share of Total Pop (%)',
          type: 'line',
          yAxisIndex: 1,
          smooth: 0.25,
          symbol: 'circle',
          symbolSize: 5,
          lineStyle: { width: 2.25, color: '#0f766e' },
          itemStyle: { color: '#0f766e' },
          data: rows.map((r) => r.fdhSharePct),
        },
      ],
    };
  }

  // Dedicated FDH by Sex view (in Thousands)
  return {
    animationDuration: 320,
    grid: {
      top: 44,
      right: isCompact ? 16 : 24,
      bottom: enableDataZoom ? 64 : 28,
      left: isCompact ? 48 : 58,
    },
    legend: {
      top: 0,
      type: 'scroll',
      itemWidth: 12,
      itemHeight: 8,
      textStyle: { color: '#475569', fontSize: isCompact ? 9.5 : 11 },
    },
    dataZoom,
    tooltip,
    xAxis: {
      type: 'category',
      data: years,
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: { color: '#64748b', fontSize: isCompact ? 10 : 11, hideOverlap: true },
    },
    yAxis: {
      type: 'value',
      name: isZh ? '外傭（千人）' : "FDHs ('000)",
      nameLocation: 'end',
      nameGap: 10,
      nameTextStyle: { align: 'left', color: '#475569', fontSize: 11, fontWeight: 600 },
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: { color: '#64748b', fontSize: isCompact ? 10 : 11, formatter: (v: number) => `${v}k` },
    },
    series: [
      {
        name: isZh ? '女性外傭（千人）' : 'Female FDH (Thousands)',
        type: 'bar',
        stack: 'fdhsex',
        itemStyle: { color: '#f59e0b' },
        data: rows.map((r) => r.fdhFemaleK),
      },
      {
        name: isZh ? '男性外傭（千人）' : 'Male FDH (Thousands)',
        type: 'bar',
        stack: 'fdhsex',
        itemStyle: { color: '#0284c7', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => r.fdhMaleK),
      },
      {
        name: isZh ? '推算外傭總數（千人）' : 'Total Implied FDH (Thousands)',
        type: 'line',
        smooth: 0.25,
        symbol: 'none',
        lineStyle: { width: 2.25, color: '#0f766e' },
        itemStyle: { color: '#0f766e' },
        data: rows.map((r) => r.fdhTotalK),
      },
    ],
  };
}

interface PopulationFdhCardProps {
  data: PopulationFdhData;
  onOpenDetail: () => void;
}

export function PopulationFdhCard({ data, onOpenDetail }: PopulationFdhCardProps) {
  const { isZh, t, localizeOrigin, localizeSourceName } = useI18n();
  const [view, setView] = useState<FdhView>('breakdown');
  const [isCompact, setIsCompact] = useState(false);

  const [expanded, setExpanded] = useState(false);
  const [modalView, setModalView] = useState<FdhView>('breakdown');
  const [modalCompact, setModalCompact] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const modalChartRef = useRef<echarts.ECharts | null>(null);

  const latest = data.rows[data.rows.length - 1];

  const handleOpenExpand = () => {
    setModalView(view);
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
    chartRef.current.setOption(
      buildPopulationFdhOption({ data, view, isCompact, enableDataZoom: false, isZh }),
      true
    );
  }, [data, view, isCompact, isZh]);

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
    modalChartRef.current.setOption(
      buildPopulationFdhOption({ data, view: modalView, isCompact: modalCompact, enableDataZoom: true, isZh }),
      true
    );
  }, [expanded, data, modalView, modalCompact, isZh]);

  const handleDownloadCsv = () => {
    downloadCsv(
      [
        'Year',
        'Total Pop (M)',
        'Local Male Excl. FDH (M)',
        'Local Female Excl. FDH (M)',
        'Implied Total FDH (k)',
        'Female FDH (k)',
        'Male FDH (k)',
        'FDH Share (%)',
      ],
      data.rows.map((r) => [
        r.year,
        r.totalM,
        r.localMaleM,
        r.localFemaleM,
        r.fdhTotalK,
        r.fdhFemaleK,
        r.fdhMaleK,
        r.fdhSharePct,
      ]),
      'HK Population by Sex and Implied FDH'
    );
  };

  if (!latest) return null;
  const fdhFemaleShare =
    latest.fdhTotalK > 0 ? ((latest.fdhFemaleK / latest.fdhTotalK) * 100).toFixed(1) : '0.0';

  return (
    <>
      <article className="group flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-slate-300/80 hover:shadow-md sm:p-5 lg:col-span-2">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <button
              type="button"
              onClick={onOpenDetail}
              className="group/title inline-flex items-center gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-amber-700 sm:text-lg"
            >
              <span>
                {isZh
                  ? `按性別劃分人口與推算外傭人數（2000–${latest.year}）`
                  : `Population by Sex & Implied Foreign Domestic Helpers (2000–${latest.year})`}
              </span>
              <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-amber-600" />
            </button>
            <p className="mt-0.5 text-xs text-slate-500">
              {isZh
                ? '透過政府統計處表 110-01001 減去表 110-01001A，分離本地男女居民與推算外籍家庭傭工人口'
                : 'Separates local residents by sex from implied Foreign Domestic Helpers (C&SD Table 110-01001 minus Table 110-01001A)'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(
                [
                  { id: 'breakdown', label: isZh ? '本地居民 vs 外傭' : 'Local vs. FDH' },
                  { id: 'fdh_by_sex', label: isZh ? '按性別外傭人數' : 'Implied FDH by Sex' },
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
              className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 shadow-2xs transition hover:border-amber-300 hover:bg-amber-50/70 hover:text-amber-700"
              aria-label={t('enlargeChart')}
              title={t('enlargeChart')}
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 4 Summary Tiles */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl bg-amber-50/80 px-3 py-2">
            <div className="text-[11px] font-medium text-amber-800">
              {isZh ? `推算外傭總數 (${latest.year})` : `Implied Total FDH (${latest.year})`}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-amber-950">
              {latest.fdhTotalK.toFixed(1)}k
            </div>
            <div className="text-[10px] text-amber-800/80">
              {isZh ? `佔總人口 ${latest.fdhSharePct.toFixed(2)}%` : `${latest.fdhSharePct.toFixed(2)}% of total pop`}
            </div>
          </div>
          <div className="rounded-xl bg-rose-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-rose-700">{isZh ? '女性外傭' : 'Female FDH'}</div>
            <div className="mt-0.5 font-display text-base font-extrabold text-rose-900">
              {latest.fdhFemaleK.toFixed(1)}k
            </div>
            <div className="text-[10px] text-rose-700/80">
              {isZh ? `佔全體外傭 ${fdhFemaleShare}%` : `${fdhFemaleShare}% of all FDHs`}
            </div>
          </div>
          <div className="rounded-xl bg-blue-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-blue-700">{isZh ? '男性外傭' : 'Male FDH'}</div>
            <div className="mt-0.5 font-display text-base font-extrabold text-blue-900">
              {latest.fdhMaleK.toFixed(1)}k
            </div>
            <div className="text-[10px] text-blue-700/80">
              {isZh
                ? `佔全體外傭 ${(100 - Number(fdhFemaleShare)).toFixed(1)}%`
                : `${(100 - Number(fdhFemaleShare)).toFixed(1)}% of all FDHs`}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <div className="text-[11px] font-medium text-slate-500">
              {isZh ? '本地人口（不含外傭）' : 'Local Pop (Excl. FDH)'}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-slate-900">
              {(latest.localMaleM + latest.localFemaleM).toFixed(2)}M
            </div>
            <div className="text-[10px] text-slate-500">
              {isZh
                ? `男 ${latest.localMaleM.toFixed(2)}M · 女 ${latest.localFemaleM.toFixed(2)}M`
                : `M ${latest.localMaleM.toFixed(2)}M · F ${latest.localFemaleM.toFixed(2)}M`}
            </div>
          </div>
        </div>

        {/* Chart */}
        <div
          ref={containerRef}
          onClick={handleOpenExpand}
          className="mt-3 h-[280px] w-full cursor-zoom-in sm:h-[310px]"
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
          <span className="font-medium text-indigo-600">
            {isZh ? `最新：${latest.year} · 年度結構數據` : `Latest: ${latest.year} · Annual Structural`}
          </span>
        </div>
      </article>

      <ChartModalShell
        open={expanded}
        title={
          isZh
            ? `按性別劃分人口與推算外傭人數（2000–${latest.year}）`
            : `Population by Sex & Implied Foreign Domestic Helpers (2000–${latest.year})`
        }
        subtitle={
          isZh
            ? '由政府統計處表 110-01001（包括外傭）減去表 110-01001A（不包括外傭）直接計算'
            : 'Derived directly from C&SD Table 110-01001 (Incl. FDH) minus Table 110-01001A (Excl. FDH)'
        }
        onClose={() => setExpanded(false)}
        onOpenMethodology={onOpenDetail}
        onDownloadPng={() => downloadChartPng(modalChartRef.current, 'HK Population and Implied FDH')}
        onDownloadCsv={handleDownloadCsv}
        headerRight={
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
            {(
              [
                { id: 'breakdown', label: isZh ? '本地居民 vs 外傭' : 'Local vs. FDH' },
                { id: 'fdh_by_sex', label: isZh ? '按性別外傭人數' : 'Implied FDH by Sex' },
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
        }
      >
        <div ref={modalContainerRef} className="h-[58vh] min-h-[380px] w-full sm:h-[64vh]" />
      </ChartModalShell>
    </>
  );
}
