import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Info, Maximize2 } from 'lucide-react';
import type { WorkforceExclFdhData } from '../types';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

function buildWorkforceOption(params: {
  data: WorkforceExclFdhData;
  isCompact: boolean;
  enableDataZoom: boolean;
}): echarts.EChartsOption {
  const { data, isCompact, enableDataZoom } = params;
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
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${r.year} (Excluding FDH)</div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#94a3b8')}Whole Pop (Excl. FDH):</span><strong style="color:#ffffff">${r.totalPopExclFdhM.toFixed(2)}M</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#3b82f6')}Working-Age 15–64 (Excl. FDH):</span><strong style="color:#ffffff">${r.workingAgeExclFdhM.toFixed(2)}M</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#0f766e')}Working Pop / Labour Force:</span><strong style="color:#6ee7b7">${r.labourForceExclFdhM.toFixed(2)}M</strong></div>`,
          `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.2)">`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#e11d48')}Workforce % of Whole Pop:</span><strong style="color:#fda4af">${r.workforceShareOfPopPct.toFixed(1)}%</strong></div>`,
          r.lfprExclFdhPct !== null
            ? `<div style="display:flex;justify-content:space-between;gap:16px;font-size:11px"><span style="color:#cbd5e1">LFPR (Aged 15+, Excl. FDH):</span><strong style="color:#ffffff">${r.lfprExclFdhPct.toFixed(1)}%</strong></div>`
            : '',
          `<div style="display:flex;justify-content:space-between;gap:16px;font-size:11px"><span style="color:#cbd5e1">Non-Working Local Residents:</span><strong style="color:#ffffff">${nonWorkingM}M</strong></div>`,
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
        name: 'Millions',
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
        name: 'Active %',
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
        name: 'Whole Pop (Excl. FDH)',
        type: 'bar',
        barGap: '10%',
        itemStyle: { color: '#cbd5e1', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => r.totalPopExclFdhM),
      },
      {
        name: 'Working-Age 15–64 (Excl. FDH)',
        type: 'bar',
        itemStyle: { color: '#60a5fa', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => r.workingAgeExclFdhM),
      },
      {
        name: 'Working Pop / Labour Force (Excl. FDH)',
        type: 'bar',
        itemStyle: { color: '#0f766e', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => r.labourForceExclFdhM),
      },
      {
        name: 'Workforce % of Whole Pop (Excl. FDH)',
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
      buildWorkforceOption({ data, isCompact, enableDataZoom: false }),
      true
    );
  }, [data, isCompact]);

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
      buildWorkforceOption({ data, isCompact: modalCompact, enableDataZoom: true }),
      true
    );
  }, [expanded, data, modalCompact]);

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
              <span>Working Population vs. Whole Population (Excl. FDH, 2000–{latest.year})</span>
              <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-teal-600" />
            </button>
            <p className="mt-0.5 text-xs text-slate-500">
              Tracks Hong Kong’s active local labour force against working-age (15–64) and total resident population excluding Foreign Domestic Helpers
            </p>
          </div>

          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="self-start rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 shadow-2xs transition hover:border-teal-300 hover:bg-teal-50/70 hover:text-teal-700"
            aria-label="Enlarge Working Population vs Whole Population chart"
            title="Enlarge chart"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 4 Summary Tiles */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 px-3 py-2">
            <div className="text-[11px] font-medium text-slate-500">Whole Pop Excl. FDH ({latest.year})</div>
            <div className="mt-0.5 font-display text-base font-extrabold text-slate-900">
              {latest.totalPopExclFdhM.toFixed(2)}M
            </div>
            <div className="text-[10px] text-slate-400">C&amp;SD Table 110-01001A</div>
          </div>
          <div className="rounded-xl bg-blue-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-blue-700">Working-Age 15–64</div>
            <div className="mt-0.5 font-display text-base font-extrabold text-blue-900">
              {latest.workingAgeExclFdhM.toFixed(2)}M
            </div>
            <div className="text-[10px] text-blue-700/80">
              {((latest.workingAgeExclFdhM / latest.totalPopExclFdhM) * 100).toFixed(1)}% of local pop
            </div>
          </div>
          <div className="rounded-xl bg-teal-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-teal-700">Working Pop (LF Excl. FDH)</div>
            <div className="mt-0.5 font-display text-base font-extrabold text-teal-900">
              {latest.labourForceExclFdhM.toFixed(2)}M
            </div>
            <div className="text-[10px] text-teal-700/80">
              {latest.lfprExclFdhPct !== null ? `LFPR 15+: ${latest.lfprExclFdhPct.toFixed(1)}%` : 'C&SD Table 210-06201A'}
            </div>
          </div>
          <div className="rounded-xl bg-rose-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-rose-700">Active Workforce Share</div>
            <div className="mt-0.5 font-display text-base font-extrabold text-rose-900">
              {latest.workforceShareOfPopPct.toFixed(1)}%
            </div>
            <div className="text-[10px] text-rose-700/80">
              Peak: {peakShareRow.workforceShareOfPopPct.toFixed(1)}% ({peakShareRow.year})
            </div>
          </div>
        </div>

        {/* Chart */}
        <div
          ref={containerRef}
          onClick={() => setExpanded(true)}
          className="mt-3 h-[280px] w-full cursor-zoom-in sm:h-[310px]"
          title="Click to enlarge chart"
        />

        {/* Footer */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Database className="h-3 w-3 text-slate-400" />
            <span>{data.origin}</span>
            <span>·</span>
            <span className="text-slate-500">{data.sourceName}</span>
          </span>
          <span className="font-medium text-indigo-600">Latest: {latest.year} · Annual Structural</span>
        </div>
      </article>

      <ChartModalShell
        open={expanded}
        title={`Working Population vs. Whole Population (Excl. FDH, 2000–${latest.year})`}
        subtitle="Economically active local labour force (Table 210-06201A) vs. Working-Age 15–64 & Whole Population Excl. FDH (Table 110-01001A)"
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
