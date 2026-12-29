import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Info, Maximize2 } from 'lucide-react';
import type { WorkforceExclFdhData } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

function buildWorkforceOption(params: {
  data: WorkforceExclFdhData;
  isCompact: boolean;
  enableDataZoom: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { data, isCompact, enableDataZoom, isZh } = params;
  const rows = data.rows;
  const years = rows.map((r) => r.year);

  return {
    animationDuration: 320,
    grid: {
      top: 46,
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
        const r = rows[first.dataIndex];
        if (!r) return '';
        const dot = (c: string) =>
          `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${c};border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>`;
        const nonWorkingM = (r.totalPopExclFdhM - r.labourForceExclFdhM).toFixed(2);
        return [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${isZh ? `${r.year} 年（不包括外傭）` : `${r.year} (Excluding FDH)`}</div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#94a3b8')}${isZh ? '全港人口（不含外傭）' : 'Whole Pop (Excl. FDH)'}:</span><strong style="color:#ffffff">${r.totalPopExclFdhM.toFixed(2)}M</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#3b82f6')}${isZh ? '15–64 歲適齡人口（不含外傭）' : 'Working-Age 15–64 (Excl. FDH)'}:</span><strong style="color:#ffffff">${r.workingAgeExclFdhM.toFixed(2)}M</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#0f766e')}${isZh ? '工作人口／勞動人口' : 'Working Pop / Labour Force'}:</span><strong style="color:#6ee7b7">${r.labourForceExclFdhM.toFixed(2)}M</strong></div>`,
          `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.2)">`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#e11d48')}${isZh ? '工作人口佔總人口比例' : 'Workforce % of Whole Pop'}:</span><strong style="color:#fda4af">${r.workforceShareOfPopPct.toFixed(1)}%</strong></div>`,
          r.lfprExclFdhPct !== null
            ? `<div style="display:flex;justify-content:space-between;gap:16px;font-size:11px"><span style="color:#cbd5e1">${isZh ? '15 歲以上勞動參與率（不含外傭）' : 'LFPR (Aged 15+, Excl. FDH)'}:</span><strong style="color:#ffffff">${r.lfprExclFdhPct.toFixed(1)}%</strong></div>`
            : '',
          `<div style="display:flex;justify-content:space-between;gap:16px;font-size:11px"><span style="color:#cbd5e1">${isZh ? '非勞動本地居民' : 'Non-Working Local Residents'}:</span><strong style="color:#ffffff">${nonWorkingM}M</strong></div>`,
          `</div>`,
        ].join('');
      },
    },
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
        min: 0,
        max: 8,
        nameTextStyle: { align: 'left', color: '#475569', fontSize: 11, fontWeight: 600 },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: { color: '#64748b', fontSize: isCompact ? 10 : 11, formatter: (v: number) => `${v}M` },
      },
      {
        type: 'value',
        name: isZh ? '工作比例 %' : 'Active %',
        nameLocation: 'end',
        nameGap: 10,
        min: 40,
        max: 65,
        nameTextStyle: { align: 'right', color: '#e11d48', fontSize: 11, fontWeight: 600 },
        splitLine: { show: false },
        axisLabel: { color: '#e11d48', fontSize: isCompact ? 10 : 11, formatter: (v: number) => `${v}%` },
      },
    ],
    series: [
      {
        name: isZh ? '全港人口（不含外傭）' : 'Whole Pop (Excl. FDH)',
        type: 'bar',
        barGap: '10%',
        itemStyle: { color: '#cbd5e1', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => r.totalPopExclFdhM),
      },
      {
        name: isZh ? '15–64 歲適齡人口（不含外傭）' : 'Working-Age 15–64 (Excl. FDH)',
        type: 'bar',
        itemStyle: { color: '#60a5fa', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => r.workingAgeExclFdhM),
      },
      {
        name: isZh ? '工作人口／勞動人口（不含外傭）' : 'Working Pop / Labour Force (Excl. FDH)',
        type: 'bar',
        itemStyle: { color: '#0f766e', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => r.labourForceExclFdhM),
      },
      {
        name: isZh ? '工作人口佔總人口比例（不含外傭）' : 'Workforce % of Whole Pop (Excl. FDH)',
        type: 'line',
        yAxisIndex: 1,
        smooth: 0.25,
        symbol: 'circle',
        symbolSize: 5,
        lineStyle: { width: 2.5, color: '#e11d48' },
        itemStyle: { color: '#e11d48' },
        data: rows.map((r) => r.workforceShareOfPopPct),
      },
    ],
  };
}

interface WorkforceExclFdhCardProps {
  data: WorkforceExclFdhData;
  onOpenDetail: () => void;
}

export function WorkforceExclFdhCard({ data, onOpenDetail }: WorkforceExclFdhCardProps) {
  const { isZh, t, localizeOrigin, localizeSourceName } = useI18n();
  const [isCompact, setIsCompact] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [modalCompact, setModalCompact] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const modalChartRef = useRef<echarts.ECharts | null>(null);

  const latest = data.rows[data.rows.length - 1];
  const peakShareRow = [...data.rows].sort(
    (a, b) => b.workforceShareOfPopPct - a.workforceShareOfPopPct
  )[0];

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
      buildWorkforceOption({ data, isCompact, enableDataZoom: false, isZh }),
      true
    );
  }, [data, isCompact, isZh]);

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
      buildWorkforceOption({ data, isCompact: modalCompact, enableDataZoom: true, isZh }),
      true
    );
  }, [expanded, data, modalCompact, isZh]);

  const handleDownloadCsv = () => {
    downloadCsv(
      [
        'Year',
        'Whole Pop Excl. FDH (M)',
        'Working-Age 15-64 Excl. FDH (M)',
        'Working Pop / Labour Force Excl. FDH (M)',
        'Workforce % of Whole Pop Excl. FDH',
        'LFPR 15+ Excl. FDH (%)',
      ],
      data.rows.map((r) => [
        r.year,
        r.totalPopExclFdhM,
        r.workingAgeExclFdhM,
        r.labourForceExclFdhM,
        r.workforceShareOfPopPct,
        r.lfprExclFdhPct,
      ]),
      'HK Working Population vs Whole Population Excl FDH'
    );
  };

  if (!latest) return null;

  return (
    <>
      <article className="group flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-slate-300/80 hover:shadow-md sm:p-5 lg:col-span-2">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <button
              type="button"
              onClick={onOpenDetail}
              className="group/title inline-flex items-center gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-teal-700 sm:text-lg"
            >
              <span>
                {isZh
                  ? `工作人口對比全港人口（不包括外傭，2000–${latest.year}）`
                  : `Working Population vs. Whole Population (Excl. FDH, 2000–${latest.year})`}
              </span>
              <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-teal-600" />
            </button>
            <p className="mt-0.5 text-xs text-slate-500">
              {isZh
                ? '追蹤香港本地活躍勞動人口相對於 15–64 歲適齡人口及全港本地居民總數（不包括外傭）的結構比例'
                : 'Tracks Hong Kong’s active local labour force against working-age (15–64) and total resident population excluding Foreign Domestic Helpers'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="self-start rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 shadow-2xs transition hover:border-teal-300 hover:bg-teal-50/70 hover:text-teal-700"
            aria-label={t('enlargeChart')}
            title={t('enlargeChart')}
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 4 Summary Tiles */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <div className="text-[11px] font-medium text-slate-500">
              {isZh ? `全港本地人口 (${latest.year})` : `Whole Pop Excl. FDH (${latest.year})`}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-slate-900">
              {latest.totalPopExclFdhM.toFixed(2)}M
            </div>
            <div className="text-[10px] text-slate-400">
              {isZh ? '政府統計處表 110-01001A' : 'C&SD Table 110-01001A'}
            </div>
          </div>
          <div className="rounded-xl bg-blue-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-blue-700">
              {isZh ? '15–64 歲適齡人口' : 'Working-Age 15–64'}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-blue-900">
              {latest.workingAgeExclFdhM.toFixed(2)}M
            </div>
            <div className="text-[10px] text-blue-700/80">
              {isZh
                ? `佔本地人口 ${((latest.workingAgeExclFdhM / latest.totalPopExclFdhM) * 100).toFixed(1)}%`
                : `${((latest.workingAgeExclFdhM / latest.totalPopExclFdhM) * 100).toFixed(1)}% of local pop`}
            </div>
          </div>
          <div className="rounded-xl bg-teal-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-teal-700">
              {isZh ? '工作人口（不含外傭）' : 'Working Pop (LF Excl. FDH)'}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-teal-900">
              {latest.labourForceExclFdhM.toFixed(2)}M
            </div>
            <div className="text-[10px] text-teal-700/80">
              {latest.lfprExclFdhPct !== null
                ? isZh
                  ? `15+ 勞動參與率：${latest.lfprExclFdhPct.toFixed(1)}%`
                  : `LFPR 15+: ${latest.lfprExclFdhPct.toFixed(1)}%`
                : isZh
                  ? '政府統計處表 210-06201A'
                  : 'C&SD Table 210-06201A'}
            </div>
          </div>
          <div className="rounded-xl bg-rose-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-rose-700">
              {isZh ? '工作人口佔總人口比例' : 'Active Workforce Share'}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-rose-900">
              {latest.workforceShareOfPopPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-rose-700/80">
              {isZh
                ? `歷史高位：${peakShareRow.workforceShareOfPopPct.toFixed(1)}% (${peakShareRow.year})`
                : `Peak: ${peakShareRow.workforceShareOfPopPct.toFixed(1)}% (${peakShareRow.year})`}
            </div>
          </div>
        </div>

        {/* Chart */}
        <div
          ref={containerRef}
          onClick={() => setExpanded(true)}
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
            ? `工作人口對比全港人口（不包括外傭，2000–${latest.year}）`
            : `Working Population vs. Whole Population (Excl. FDH, 2000–${latest.year})`
        }
        subtitle={
          isZh
            ? '本地經濟活動勞動人口（表 210-06201A）對比 15–64 歲適齡人口及全港本地人口（表 110-01001A）'
            : 'Economically active local labour force (Table 210-06201A) vs. Working-Age 15–64 & Whole Population Excl. FDH (Table 110-01001A)'
        }
        onClose={() => setExpanded(false)}
        onOpenMethodology={onOpenDetail}
        onDownloadPng={() => downloadChartPng(modalChartRef.current, 'HK Working Population vs Whole Pop Excl FDH')}
        onDownloadCsv={handleDownloadCsv}
      >
        <div ref={modalContainerRef} className="h-[58vh] min-h-[380px] w-full sm:h-[64vh]" />
      </ChartModalShell>
    </>
  );
}
