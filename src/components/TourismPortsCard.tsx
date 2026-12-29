import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Info, Maximize2 } from 'lucide-react';
import type { Timeframe, TourismPortRow, TourismPortsData } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

type PortView = 'port' | 'mode';

function filterPortRows(rows: TourismPortRow[], timeframe: Timeframe): TourismPortRow[] {
  if (timeframe === 'ALL' || rows.length === 0) return rows;
  const count = timeframe === '1Y' ? 12 : timeframe === '3Y' ? 36 : 60;
  return rows.slice(-count);
}

function fmtK(val: number): string {
  if (val >= 1000) return `${(val / 1000).toFixed(2)}M`;
  return `${val.toFixed(1)}k`;
}

function buildTourismPortsOption(params: {
  rows: TourismPortRow[];
  view: PortView;
  isCompact: boolean;
  enableDataZoom: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { rows, view, isCompact, enableDataZoom, isZh } = params;
  const dates = rows.map((r) => r.date);

  const portLabels = {
    airport: isZh ? '機場（航空）' : 'Airport (Air)',
    loWu: isZh ? '羅湖' : 'Lo Wu',
    lokMaChauSpur: isZh ? '落馬洲支線' : 'Lok Ma Chau Spur Line',
    westKowloonHsr: isZh ? '高鐵西九龍站' : 'West Kowloon HSR',
    shenzhenBayHzmb: isZh ? '深圳灣及港珠澳大橋' : 'Shenzhen Bay & HZMB',
    seaportsCruise: isZh ? '海路及郵輪碼頭' : 'Seaports & Cruise',
    otherLand: isZh ? '其他陸路口岸' : 'Other Land Ports',
    landMode: isZh ? '陸路／鐵路／大橋' : 'Land / Rail / Bridge',
    airMode: isZh ? '航空（香港國際機場）' : 'Air (HKIA)',
    seaMode: isZh ? '海路（渡輪及郵輪）' : 'Sea (Ferries & Cruise)',
  };

  const seriesList: echarts.SeriesOption[] =
    view === 'port'
      ? [
          {
            name: portLabels.airport,
            type: 'bar',
            stack: 'ports',
            itemStyle: { color: '#0284c7' },
            data: rows.map((r) => r.airport),
          },
          {
            name: portLabels.loWu,
            type: 'bar',
            stack: 'ports',
            itemStyle: { color: '#ea580c' },
            data: rows.map((r) => r.loWu),
          },
          {
            name: portLabels.lokMaChauSpur,
            type: 'bar',
            stack: 'ports',
            itemStyle: { color: '#059669' },
            data: rows.map((r) => r.lokMaChauSpur),
          },
          {
            name: portLabels.westKowloonHsr,
            type: 'bar',
            stack: 'ports',
            itemStyle: { color: '#7c3aed' },
            data: rows.map((r) => r.westKowloonHsr),
          },
          {
            name: portLabels.shenzhenBayHzmb,
            type: 'bar',
            stack: 'ports',
            itemStyle: { color: '#d97706' },
            data: rows.map((r) => r.shenzhenBayHzmb),
          },
          {
            name: portLabels.seaportsCruise,
            type: 'bar',
            stack: 'ports',
            itemStyle: { color: '#0891b2' },
            data: rows.map((r) => r.seaportsCruise),
          },
          {
            name: portLabels.otherLand,
            type: 'bar',
            stack: 'ports',
            itemStyle: { color: '#94a3b8', borderRadius: [3, 3, 0, 0] },
            data: rows.map((r) => r.otherLand),
          },
        ]
      : [
          {
            name: portLabels.landMode,
            type: 'bar',
            stack: 'modes',
            itemStyle: { color: '#ea580c' },
            data: rows.map((r) => r.landMode),
          },
          {
            name: portLabels.airMode,
            type: 'bar',
            stack: 'modes',
            itemStyle: { color: '#0284c7' },
            data: rows.map((r) => r.airMode),
          },
          {
            name: portLabels.seaMode,
            type: 'bar',
            stack: 'modes',
            itemStyle: { color: '#0891b2', borderRadius: [3, 3, 0, 0] },
            data: rows.map((r) => r.seaMode),
          },
        ];

  return {
    animationDuration: 320,
    grid: {
      top: 46,
      right: isCompact ? 12 : 20,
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
            fillerColor: 'rgba(13, 148, 136, 0.14)',
            handleStyle: { color: '#0d9488', borderColor: '#0d9488' },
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
        const pct = (v: number) => (r.total > 0 ? `${((v / r.total) * 100).toFixed(1)}%` : '0%');
        const lines = [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${r.date} · ${isZh ? '總計' : 'Total'}: ${fmtK(r.total)}</div>`,
        ];
        if (view === 'port') {
          const items: [string, string, number][] = [
            ['#0284c7', portLabels.airport, r.airport],
            ['#ea580c', portLabels.loWu, r.loWu],
            ['#059669', portLabels.lokMaChauSpur, r.lokMaChauSpur],
            ['#7c3aed', portLabels.westKowloonHsr, r.westKowloonHsr],
            ['#d97706', portLabels.shenzhenBayHzmb, r.shenzhenBayHzmb],
            ['#0891b2', portLabels.seaportsCruise, r.seaportsCruise],
            ['#94a3b8', portLabels.otherLand, r.otherLand],
          ];
          for (const [c, lbl, v] of items) {
            lines.push(
              `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#e2e8f0">${dot(c)}${lbl}:</span><strong style="color:#ffffff">${fmtK(v)} (${pct(v)})</strong></div>`
            );
          }
        } else {
          const items: [string, string, number][] = [
            ['#ea580c', portLabels.landMode, r.landMode],
            ['#0284c7', portLabels.airMode, r.airMode],
            ['#0891b2', portLabels.seaMode, r.seaMode],
          ];
          for (const [c, lbl, v] of items) {
            lines.push(
              `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#e2e8f0">${dot(c)}${lbl}:</span><strong style="color:#ffffff">${fmtK(v)} (${pct(v)})</strong></div>`
            );
          }
        }
        return lines.join('');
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
      name: isZh ? '訪港旅客' : 'Visitors',
      nameLocation: 'end',
      nameGap: 10,
      nameTextStyle: {
        align: 'left',
        color: '#475569',
        fontSize: 11,
        fontWeight: 600,
        padding: [0, 0, 0, -6],
      },
      splitNumber: isCompact ? 4 : 5,
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        formatter: (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}M` : `${v}k`),
      },
    },
    series: seriesList,
  };
}

interface TourismPortsCardProps {
  data: TourismPortsData;
  timeframe: Timeframe;
  onOpenDetail: () => void;
}

export function TourismPortsCard({ data, timeframe, onOpenDetail }: TourismPortsCardProps) {
  const { isZh, t, localizeOrigin, localizeSourceName } = useI18n();
  const [view, setView] = useState<PortView>('port');
  const [isCompact, setIsCompact] = useState(false);

  const [expanded, setExpanded] = useState(false);
  const [modalView, setModalView] = useState<PortView>('port');
  const [modalTimeframe, setModalTimeframe] = useState<Timeframe>('5Y');
  const [modalCompact, setModalCompact] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const modalChartRef = useRef<echarts.ECharts | null>(null);

  const visibleRows = useMemo(() => filterPortRows(data.rows, timeframe), [data.rows, timeframe]);
  const modalRows = useMemo(
    () => filterPortRows(data.rows, modalTimeframe),
    [data.rows, modalTimeframe]
  );

  const latest = data.rows[data.rows.length - 1];
  const latestTotal = latest?.total ?? 0;

  const handleOpenExpand = () => {
    setModalView(view);
    setModalTimeframe(timeframe);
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
    chartRef.current.setOption(
      buildTourismPortsOption({ rows: visibleRows, view, isCompact, enableDataZoom: false, isZh }),
      true
    );
  }, [visibleRows, view, isCompact, isZh]);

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
    modalChartRef.current.setOption(
      buildTourismPortsOption({
        rows: modalRows,
        view: modalView,
        isCompact: modalCompact,
        enableDataZoom: true,
        isZh,
      }),
      true
    );
  }, [expanded, modalRows, modalView, modalCompact, isZh]);

  const handleDownloadCsv = () => {
    downloadCsv(
      [
        'Month',
        'Total (k)',
        'Airport (k)',
        'Lo Wu (k)',
        'Lok Ma Chau Spur (k)',
        'West Kowloon HSR (k)',
        'Shenzhen Bay & HZMB (k)',
        'Seaports & Cruise (k)',
        'Other Land (k)',
        'Air Mode (k)',
        'Land Mode (k)',
        'Sea Mode (k)',
      ],
      modalRows.map((r) => [
        r.date,
        r.total,
        r.airport,
        r.loWu,
        r.lokMaChauSpur,
        r.westKowloonHsr,
        r.shenzhenBayHzmb,
        r.seaportsCruise,
        r.otherLand,
        r.airMode,
        r.landMode,
        r.seaMode,
      ]),
      'HK Visitor Arrivals by Port'
    );
  };

  if (!latest) return null;

  const pctShare = (v: number) => (latestTotal > 0 ? `${((v / latestTotal) * 100).toFixed(1)}%` : '0%');

  const topPortList = [
    { name: isZh ? '羅湖' : 'Lo Wu', val: latest.loWu },
    { name: isZh ? '機場' : 'Airport', val: latest.airport },
    { name: isZh ? '落馬洲支線' : 'Lok Ma Chau Spur', val: latest.lokMaChauSpur },
    { name: isZh ? '高鐵西九龍站' : 'West Kowloon HSR', val: latest.westKowloonHsr },
    { name: isZh ? '深圳灣及大橋' : 'SZ Bay & HZMB', val: latest.shenzhenBayHzmb },
    { name: isZh ? '海路及郵輪' : 'Seaports & Cruise', val: latest.seaportsCruise },
  ].sort((a, b) => b.val - a.val);
  const topPort = topPortList[0];

  return (
    <>
      <article className="group flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-slate-300/80 hover:shadow-md sm:p-5 lg:col-span-2">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenDetail}
                className="group/title inline-flex items-center gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-teal-700 sm:text-lg"
              >
                <span>{isZh ? '按管制站／口岸劃分訪港旅客人次' : 'Visitor Arrivals by Port & Control Point'}</span>
                <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-teal-600" />
              </button>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {isZh
                ? '每月經香港國際機場、羅湖、落馬洲支線、高鐵西九龍站、港珠澳大橋及海路郵輪抵港旅客（內地及其他訪客）'
                : 'Monthly inbound visitor arrivals (Mainland + Other Visitors) across Airport, Lo Wu, Lok Ma Chau Spur, West Kowloon HSR, HZMB & Seaports'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(
                [
                  { id: 'port', label: isZh ? '按主要口岸' : 'By Major Port' },
                  { id: 'mode', label: isZh ? '按運輸方式' : 'By Mode' },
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
              {t('latestLabel')} ({latest.date})
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-slate-900">
              {fmtK(latestTotal)}
            </div>
            <div className="text-[10px] text-slate-400">{isZh ? '全港所有管制站' : 'All control points'}</div>
          </div>
          <div className="rounded-xl bg-sky-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-sky-700">{isZh ? '機場（航空）' : 'Airport (Air)'}</div>
            <div className="mt-0.5 font-display text-base font-extrabold text-sky-900">
              {fmtK(latest.airport)}
            </div>
            <div className="text-[10px] text-sky-700/80">
              {isZh ? `佔總人次 ${pctShare(latest.airport)}` : `${pctShare(latest.airport)} of arrivals`}
            </div>
          </div>
          <div className="rounded-xl bg-orange-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-orange-700">{isZh ? '最繁忙口岸' : 'Busiest Port'}</div>
            <div className="mt-0.5 font-display text-base font-extrabold text-orange-900">
              {topPort.name}
            </div>
            <div className="text-[10px] text-orange-700/80">
              {fmtK(topPort.val)} ({pctShare(topPort.val)})
            </div>
          </div>
          <div className="rounded-xl bg-cyan-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-cyan-700">{isZh ? '海路及郵輪碼頭' : 'Seaports & Cruise'}</div>
            <div className="mt-0.5 font-display text-base font-extrabold text-cyan-900">
              {fmtK(latest.seaportsCruise)}
            </div>
            <div className="text-[10px] text-cyan-700/80">
              {isZh ? `佔總人次 ${pctShare(latest.seaportsCruise)}` : `${pctShare(latest.seaportsCruise)} of arrivals`}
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
          <span className="font-medium text-emerald-600">
            {t('latestLabel')}: {latest.date} · {t('freshFresh')}
          </span>
        </div>
      </article>

      <ChartModalShell
        open={expanded}
        title={isZh ? '按管制站／口岸劃分訪港旅客人次' : 'Visitor Arrivals by Port & Control Point'}
        subtitle={
          isZh
            ? '每月經機場、羅湖、落馬洲支線、高鐵西九龍站、深圳灣、港珠澳大橋及海路抵港訪客人次'
            : 'Monthly inbound visitor arrivals across Airport, Lo Wu, Lok Ma Chau Spur, West Kowloon HSR, Shenzhen Bay, HZMB & Seaports'
        }
        onClose={() => setExpanded(false)}
        onOpenMethodology={onOpenDetail}
        onDownloadPng={() => downloadChartPng(modalChartRef.current, 'Visitor Arrivals by Port')}
        onDownloadCsv={handleDownloadCsv}
        headerRight={
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(['1Y', '3Y', '5Y', 'ALL'] as Timeframe[]).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => setModalTimeframe(tf)}
                  className={`rounded-lg px-2 py-1 transition ${
                    modalTimeframe === tf ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  {tf === 'ALL' ? t('rangeAll') : tf}
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(
                [
                  { id: 'port', label: isZh ? '按主要口岸' : 'By Major Port' },
                  { id: 'mode', label: isZh ? '按運輸方式' : 'By Mode' },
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
        <div ref={modalContainerRef} className="h-[58vh] min-h-[380px] w-full sm:h-[64vh]" />
      </ChartModalShell>
    </>
  );
}
