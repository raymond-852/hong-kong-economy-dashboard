import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Info, Maximize2 } from 'lucide-react';
import type { PopulationProjectionData } from '../types';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

type ProjectionView = 'all' | 'sex_only';

function buildProjectionOption(params: {
  data: PopulationProjectionData;
  view: ProjectionView;
  isCompact: boolean;
  enableDataZoom: boolean;
}): echarts.EChartsOption {
  const { data, view, isCompact, enableDataZoom } = params;
  const rows = data.rows;
  const years = rows.map((r) => r.year);
  const lastActualIdx = rows.findIndex((r) => r.year === data.lastActualYear);
  const firstProjYear = rows.find((r) => r.projected)?.year;
  const lastProjYear = rows[rows.length - 1]?.year;

  // Split each line cleanly into Actual (0..lastActualIdx) and Projected (lastActualIdx..end)
  // overlapping at lastActualIdx so the solid line connects seamlessly to the dashed projection.
  const actualVal = (idx: number, val: number) => (idx <= lastActualIdx ? val : null);
  const projVal = (idx: number, val: number) => (idx >= lastActualIdx ? val : null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const projMarkArea: any =
    firstProjYear && lastProjYear
      ? {
          silent: true,
          data: [
            [
              {
                name: isCompact ? 'Projected' : 'C&SD Official Projection',
                xAxis: data.lastActualYear,
                itemStyle: { color: 'rgba(99, 102, 241, 0.08)' },
                label: {
                  show: true,
                  position: 'insideTop',
                  color: '#4338ca',
                  fontSize: isCompact ? 9.5 : 11,
                  fontWeight: 600,
                  padding: [4, 6],
                },
              },
              { xAxis: lastProjYear },
            ],
          ],
        }
      : undefined;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const boundaryMarkLine: any = firstProjYear
    ? {
        silent: true,
        symbol: ['none', 'none'],
        data: [
          {
            xAxis: data.lastActualYear,
            lineStyle: { color: '#6366f1', width: 1.25, type: 'dashed', opacity: 0.75 },
            label: {
              show: true,
              position: 'insideEndTop',
              formatter: `${data.lastActualYear} Actual`,
              color: '#4338ca',
              fontSize: isCompact ? 9 : 10,
              fontWeight: 600,
              backgroundColor: 'rgba(255,255,255,0.9)',
              padding: [1, 4],
              borderRadius: 3,
            },
          },
        ],
      }
    : undefined;

  const seriesList: echarts.SeriesOption[] = [];

  if (view === 'all') {
    seriesList.push(
      {
        name: 'Total (Actual)',
        type: 'line',
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 2.75, color: '#0f766e' },
        itemStyle: { color: '#0f766e' },
        data: rows.map((r, i) => actualVal(i, r.totalM)),
        markArea: projMarkArea,
        markLine: boundaryMarkLine,
      },
      {
        name: 'Total (Projected)',
        type: 'line',
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 2.5, color: '#0f766e', type: 'dashed' },
        itemStyle: { color: '#0f766e' },
        data: rows.map((r, i) => projVal(i, r.totalM)),
      }
    );
  }

  seriesList.push(
    {
      name: 'Female (Actual)',
      type: 'line',
      smooth: 0.2,
      symbol: 'none',
      lineStyle: { width: 2.25, color: '#e11d48' },
      itemStyle: { color: '#e11d48' },
      data: rows.map((r, i) => actualVal(i, r.femaleM)),
      markArea: view === 'sex_only' ? projMarkArea : undefined,
      markLine: view === 'sex_only' ? boundaryMarkLine : undefined,
    },
    {
      name: 'Female (Projected)',
      type: 'line',
      smooth: 0.2,
      symbol: 'none',
      lineStyle: { width: 2.25, color: '#e11d48', type: 'dashed' },
      itemStyle: { color: '#e11d48' },
      data: rows.map((r, i) => projVal(i, r.femaleM)),
    },
    {
      name: 'Male (Actual)',
      type: 'line',
      smooth: 0.2,
      symbol: 'none',
      lineStyle: { width: 2.25, color: '#2563eb' },
      itemStyle: { color: '#2563eb' },
      data: rows.map((r, i) => actualVal(i, r.maleM)),
    },
    {
      name: 'Male (Projected)',
      type: 'line',
      smooth: 0.2,
      symbol: 'none',
      lineStyle: { width: 2.25, color: '#2563eb', type: 'dashed' },
      itemStyle: { color: '#2563eb' },
      data: rows.map((r, i) => projVal(i, r.maleM)),
    }
  );

  return {
    animationDuration: 350,
    grid: {
      top: 44,
      right: isCompact ? 14 : 24,
      bottom: enableDataZoom ? 64 : 28,
      left: isCompact ? 48 : 58,
    },
    legend: {
      top: 0,
      type: 'scroll',
      itemWidth: 16,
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
        const badge = r.projected
          ? '<span style="margin-left:6px;background:rgba(99,102,241,0.3);color:#c7d2fe;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700">C&amp;SD Projected</span>'
          : '<span style="margin-left:6px;background:rgba(16,185,129,0.25);color:#6ee7b7;padding:1px 6px;border-radius:999px;font-size:10px;font-weight:700">Actual</span>';
        const dot = (c: string) =>
          `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${c};border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>`;
        const gap = (r.femaleM - r.maleM).toFixed(2);
        return [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${r.year} Mid-Year${badge}</div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#0f766e')}Total (M + F):</span><strong style="color:#ffffff">${r.totalM.toFixed(2)}M</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#e11d48')}Female:</span><strong style="color:#ffffff">${r.femaleM.toFixed(2)}M (${r.femaleSharePct}%)</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#2563eb')}Male:</span><strong style="color:#ffffff">${r.maleM.toFixed(2)}M (${(100 - r.femaleSharePct).toFixed(1)}%)</strong></div>`,
          `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.2);display:flex;justify-content:space-between;gap:16px;color:#cbd5e1;font-size:11px"><span>Female − Male Gap:</span><strong>+${gap}M</strong></div>`,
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
    yAxis: {
      type: 'value',
      name: 'Millions',
      nameLocation: 'end',
      nameGap: 10,
      nameTextStyle: { align: 'left', color: '#475569', fontSize: 11, fontWeight: 600, padding: [0, 0, 0, -6] },
      scale: true,
      splitNumber: isCompact ? 4 : 5,
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        formatter: (v: number) => `${Number(v.toFixed(1))}M`,
      },
    },
    series: seriesList,
  };
}

interface PopulationProjectionCardProps {
  data: PopulationProjectionData;
  onOpenDetail: () => void;
}

export function PopulationProjectionCard({ data, onOpenDetail }: PopulationProjectionCardProps) {
  const [view, setView] = useState<ProjectionView>('all');
  const [isCompact, setIsCompact] = useState(false);

  const [expanded, setExpanded] = useState(false);
  const [modalView, setModalView] = useState<ProjectionView>('all');
  const [modalCompact, setModalCompact] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const modalChartRef = useRef<echarts.ECharts | null>(null);

  const handleOpenExpand = () => {
    setModalView(view);
    setExpanded(true);
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = echarts.init(el);
    chartRef.current = chart;

    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 700;
      setIsCompact(w < 460);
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
      buildProjectionOption({ data, view, isCompact, enableDataZoom: false }),
      true
    );
  }, [data, view, isCompact]);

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
      buildProjectionOption({ data, view: modalView, isCompact: modalCompact, enableDataZoom: true }),
      true
    );
  }, [expanded, data, modalView, modalCompact]);

  const handleDownloadCsv = () => {
    const headers = ['year', 'status', 'total_millions', 'male_millions', 'female_millions', 'female_share_pct'];
    const rows = data.rows.map((r) => [
      r.year,
      r.projected ? 'projected' : 'actual',
      r.totalM,
      r.maleM,
      r.femaleM,
      r.femaleSharePct,
    ]);
    downloadCsv(headers, rows, 'hong-kong-population-by-sex-and-projection');
  };

  const actualRow = data.rows.find((r) => r.year === data.lastActualYear) ?? data.rows[0];
  const projRow = data.rows[data.rows.length - 1];
  if (!actualRow || !projRow) return null;

  const pctDiff = (a: number, b: number) => {
    const d = ((b - a) / a) * 100;
    return `${d >= 0 ? '+' : ''}${d.toFixed(1)}%`;
  };

  const renderKpis = () => (
    <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
      <div className="rounded-xl bg-teal-50/70 px-3 py-2.5 ring-1 ring-inset ring-teal-200/70">
        <div className="text-[11px] font-semibold text-teal-700">Total ({actualRow.year} Actual)</div>
        <div className="mt-0.5 font-display text-base font-extrabold text-teal-950">
          {actualRow.totalM.toFixed(2)}M
        </div>
        <div className="text-[11px] text-teal-700">
          M {actualRow.maleM.toFixed(2)}M · F {actualRow.femaleM.toFixed(2)}M
        </div>
      </div>

      <div className="rounded-xl bg-indigo-50/70 px-3 py-2.5 ring-1 ring-inset ring-indigo-200/70">
        <div className="text-[11px] font-semibold text-indigo-700">
          Total ({projRow.year} Projected)
        </div>
        <div className="mt-0.5 font-display text-base font-extrabold text-indigo-950">
          {projRow.totalM.toFixed(2)}M
        </div>
        <div className="text-[11px] font-semibold text-indigo-700">
          {pctDiff(actualRow.totalM, projRow.totalM)} vs {actualRow.year}
        </div>
      </div>

      <div className="rounded-xl bg-blue-50/70 px-3 py-2.5 ring-1 ring-inset ring-blue-100">
        <div className="text-[11px] font-semibold text-blue-700">
          Male ({projRow.year} Projected)
        </div>
        <div className="mt-0.5 font-display text-base font-extrabold text-blue-950">
          {projRow.maleM.toFixed(2)}M
        </div>
        <div className="text-[11px] font-semibold text-blue-700">
          {pctDiff(actualRow.maleM, projRow.maleM)} · {(100 - projRow.femaleSharePct).toFixed(1)}% share
        </div>
      </div>

      <div className="rounded-xl bg-rose-50/70 px-3 py-2.5 ring-1 ring-inset ring-rose-100">
        <div className="text-[11px] font-semibold text-rose-700">
          Female ({projRow.year} Projected)
        </div>
        <div className="mt-0.5 font-display text-base font-extrabold text-rose-950">
          {projRow.femaleM.toFixed(2)}M
        </div>
        <div className="text-[11px] font-semibold text-rose-700">
          {pctDiff(actualRow.femaleM, projRow.femaleM)} · {projRow.femaleSharePct}% share
        </div>
      </div>
    </div>
  );

  return (
    <>
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6 lg:col-span-2">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <button
              type="button"
              onClick={onOpenDetail}
              className="group/title inline-flex items-center gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-teal-700 sm:text-lg"
            >
              <span>Population by Sex &amp; Official Projection ({data.rows[0]?.year}–{projRow.year})</span>
              <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-teal-600" />
            </button>
            <p className="mt-0.5 text-xs text-slate-500">
              Mid-year Male, Female &amp; Total population (solid = actual through {data.lastActualYear}, dashed = C&amp;SD official projection through {projRow.year})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setView('all')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  view === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Total &amp; By Sex
              </button>
              <button
                type="button"
                onClick={() => setView('sex_only')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  view === 'sex_only' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Male vs. Female
              </button>
            </div>

            <button
              type="button"
              onClick={handleOpenExpand}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-500 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
              aria-label="Enlarge Population by Sex & Official Projection"
              title="Enlarge chart"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {renderKpis()}

        <div ref={containerRef} className="mt-4 h-[290px] w-full sm:h-[330px]" />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-semibold text-slate-600">{data.origin}</span>
            <span className="text-slate-300">•</span>
            <span>{data.sourceName}</span>
          </div>
          <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            Actual to {data.lastActualYear} · Projected to {projRow.year}
          </span>
        </div>
      </section>

      <ChartModalShell
        open={expanded}
        title={`Population by Sex & Official Projection (${data.rows[0]?.year}–${projRow.year})`}
        subtitle={`Solid lines = actual mid-year population through ${data.lastActualYear}; dashed lines = C&SD official projections through ${projRow.year} (Incl. FDH)`}
        onClose={() => setExpanded(false)}
        onOpenMethodology={onOpenDetail}
        onDownloadPng={() => downloadChartPng(modalChartRef.current, 'population-by-sex-projection')}
        onDownloadCsv={handleDownloadCsv}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50/90 p-3 ring-1 ring-inset ring-slate-200/70">
          <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setModalView('all')}
              className={`rounded-lg px-2.5 py-1 transition ${
                modalView === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
              }`}
            >
              Total &amp; By Sex
            </button>
            <button
              type="button"
              onClick={() => setModalView('sex_only')}
              className={`rounded-lg px-2.5 py-1 transition ${
                modalView === 'sex_only' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
              }`}
            >
              Male vs. Female
            </button>
          </div>
          <span className="text-xs text-slate-500">Drag bottom slider or scroll to zoom into any decade</span>
        </div>

        {renderKpis()}

        <div ref={modalContainerRef} className="mt-4 h-[46vh] min-h-[340px] w-full sm:h-[52vh]" />
      </ChartModalShell>
    </>
  );
}
