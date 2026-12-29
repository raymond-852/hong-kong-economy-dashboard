import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Info, Maximize2 } from 'lucide-react';
import type { FnbEstablishmentsData, FnbSubClassItem } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { FNB_SUBCLASS_ZH } from '../i18n/domainZh';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

type FnbView = 'ranked' | 'trend';

const TREND_PALETTE = [
  '#0284c7',
  '#e11d48',
  '#059669',
  '#d97706',
  '#7c3aed',
  '#0891b2',
  '#db2777',
  '#65a30d',
  '#ea580c',
  '#4f46e5',
];

function getSubLabel(item: FnbSubClassItem, isZh: boolean): string {
  return isZh ? FNB_SUBCLASS_ZH[item.code] ?? item.shortName : item.shortName;
}

function buildFnbRankedOption(params: {
  data: FnbEstablishmentsData;
  isCompact: boolean;
  isModal: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { data, isCompact, isModal, isZh } = params;
  // Reverse so #1 largest sub-class renders at the top of horizontal bar chart
  const ordered = [...data.subClasses].reverse();
  const labels = ordered.map((s) => {
    const lbl = getSubLabel(s, isZh);
    return isCompact && lbl.length > (isZh ? 12 : 24) ? `${lbl.slice(0, isZh ? 11 : 22)}…` : lbl;
  });
  const latestYear = data.latestYear;

  return {
    animationDuration: 320,
    grid: {
      top: 36,
      right: isCompact ? 18 : 34,
      bottom: 24,
      left: isCompact ? 148 : isModal ? 260 : 225,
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
        const item = ordered[first.dataIndex];
        if (!item) return '';
        const v2019 = item.byYear['2019'];
        const yoyStr =
          item.yoyPct !== null ? `${item.yoyPct >= 0 ? '+' : ''}${item.yoyPct.toFixed(1)}%` : '—';
        const vs19Str =
          item.vs2019Pct !== null
            ? `${item.vs2019Pct >= 0 ? '+' : ''}${item.vs2019Pct.toFixed(1)}%`
            : '—';
        const dot = (c: string) =>
          `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${c};border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>`;
        const lbl = getSubLabel(item, isZh);
        return [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">HSIC ${item.code} · ${lbl}</div>`,
          `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#dc2626')}${latestYear} ${isZh ? '活躍機構數目' : 'Establishments'}:</span><strong style="color:#ffffff">${item.latest.toLocaleString()}</strong></div>`,
          v2019 !== undefined
            ? `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot('#94a3b8')}${isZh ? '2019 疫前水平' : '2019 Pre-COVID'}:</span><strong style="color:#ffffff">${v2019.toLocaleString()}</strong></div>`
            : '',
          `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.2);display:flex;justify-content:space-between;gap:16px;font-size:11px"><span style="color:#cbd5e1">${isZh ? '按年／對比 2019' : 'YoY / vs. 2019'}:</span><strong style="color:#ffffff">${yoyStr} / ${vs19Str}</strong></div>`,
        ].join('');
      },
    },
    xAxis: {
      type: 'value',
      splitNumber: isCompact ? 3 : 5,
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: { color: '#64748b', fontSize: isCompact ? 10 : 11 },
    },
    yAxis: {
      type: 'category',
      data: labels,
      axisLine: { lineStyle: { color: '#e2e8f0' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#334155',
        fontSize: isCompact ? 9.5 : 11,
        fontWeight: 500,
      },
    },
    series: [
      {
        name: isZh ? `${latestYear} 活躍數目` : `${latestYear} Active`,
        type: 'bar',
        barMaxWidth: 11,
        itemStyle: { color: '#dc2626', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((s) => s.latest),
      },
      {
        name: isZh ? '2019 疫前水平' : '2019 Pre-COVID',
        type: 'bar',
        barMaxWidth: 9,
        itemStyle: { color: '#cbd5e1', borderRadius: [0, 3, 3, 0] },
        data: ordered.map((s) => s.byYear['2019'] ?? null),
      },
    ],
  };
}

function buildFnbTrendOption(params: {
  data: FnbEstablishmentsData;
  selectedCodes: string[];
  isCompact: boolean;
  enableDataZoom: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { data, selectedCodes, isCompact, enableDataZoom, isZh } = params;
  const years = data.years;
  const chosen: FnbSubClassItem[] = selectedCodes
    .map((code) => data.subClasses.find((s) => s.code === code))
    .filter((s): s is FnbSubClassItem => Boolean(s));

  const seriesList: echarts.SeriesOption[] = chosen.map((item, idx) => {
    const color = TREND_PALETTE[idx % TREND_PALETTE.length];
    return {
      name: getSubLabel(item, isZh),
      type: 'line',
      smooth: 0.2,
      symbol: 'circle',
      symbolSize: 5,
      lineStyle: { width: 2.25, color },
      itemStyle: { color },
      data: years.map((yr) => item.byYear[yr] ?? null),
    };
  });

  return {
    animationDuration: 320,
    grid: {
      top: 44,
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
            fillerColor: 'rgba(220, 38, 38, 0.14)',
            handleStyle: { color: '#dc2626', borderColor: '#dc2626' },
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
        const tot = data.totalByYear[yr];
        const lines = [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${yr} · ${isZh ? '全部 20 個子類別總數' : 'All 20 Sub-Classes Total'}: ${tot ? tot.toLocaleString() : '—'}</div>`,
        ];
        for (const p of arr) {
          if (p.value === null || p.value === undefined) continue;
          const dot = `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${p.color ?? '#fff'};border:1px solid rgba(255,255,255,0.5);margin-right:6px"></span>`;
          lines.push(
            `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#e2e8f0">${dot}${p.seriesName}:</span><strong style="color:#ffffff">${Number(p.value).toLocaleString()}</strong></div>`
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
      name: isZh ? '機構數目' : 'Establishments',
      nameLocation: 'end',
      nameGap: 10,
      nameTextStyle: {
        align: 'left',
        color: '#475569',
        fontSize: 11,
        fontWeight: 600,
        padding: [0, 0, 0, -6],
      },
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: { color: '#64748b', fontSize: isCompact ? 10 : 11 },
    },
    series: seriesList,
  };
}

interface FnbEstablishmentsCardProps {
  data: FnbEstablishmentsData;
  onOpenDetail: () => void;
}

export function FnbEstablishmentsCard({ data, onOpenDetail }: FnbEstablishmentsCardProps) {
  const { isZh, t, localizeOrigin, localizeSourceName } = useI18n();
  const defaultTop6 = useMemo(() => data.subClasses.slice(0, 6).map((s) => s.code), [data.subClasses]);

  const [view, setView] = useState<FnbView>('ranked');
  const [selectedCodes, setSelectedCodes] = useState<string[]>(defaultTop6);
  const [isCompact, setIsCompact] = useState(false);

  const [expanded, setExpanded] = useState(false);
  const [modalView, setModalView] = useState<FnbView>('ranked');
  const [modalCodes, setModalCodes] = useState<string[]>(defaultTop6);
  const [modalCompact, setModalCompact] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const modalChartRef = useRef<echarts.ECharts | null>(null);

  const toggleCode = (code: string, isModalTarget: boolean) => {
    const setter = isModalTarget ? setModalCodes : setSelectedCodes;
    setter((prev) => {
      if (prev.includes(code)) {
        return prev.length > 1 ? prev.filter((c) => c !== code) : prev;
      }
      return [...prev, code];
    });
  };

  const handleOpenExpand = () => {
    setModalView(view);
    setModalCodes(selectedCodes);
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
    const opt =
      view === 'ranked'
        ? buildFnbRankedOption({ data, isCompact, isModal: false, isZh })
        : buildFnbTrendOption({ data, selectedCodes, isCompact, enableDataZoom: false, isZh });
    chartRef.current.setOption(opt, true);
    chartRef.current.resize();
  }, [data, view, selectedCodes, isCompact, isZh]);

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
    const opt =
      modalView === 'ranked'
        ? buildFnbRankedOption({ data, isCompact: modalCompact, isModal: true, isZh })
        : buildFnbTrendOption({
            data,
            selectedCodes: modalCodes,
            isCompact: modalCompact,
            enableDataZoom: true,
            isZh,
          });
    modalChartRef.current.setOption(opt, true);
    modalChartRef.current.resize();
  }, [expanded, data, modalView, modalCodes, modalCompact, isZh]);

  const handleDownloadCsv = () => {
    downloadCsv(
      ['HSIC Code', 'Sub-Class Name', ...data.years, 'YoY %', 'vs 2019 %'],
      data.subClasses.map((s) => [
        s.code,
        s.name,
        ...data.years.map((yr) => s.byYear[yr] ?? null),
        s.yoyPct,
        s.vs2019Pct,
      ]),
      'HK F&B Establishments All Sub-Classes'
    );
  };

  const prevYr = String(Number(data.latestYear) - 1);
  const prevTot = data.totalByYear[prevYr];
  const tot2019 = data.totalByYear['2019'];
  const totYoy = prevTot ? ((data.totalLatest - prevTot) / prevTot) * 100 : null;
  const totVs19 = tot2019 ? ((data.totalLatest - tot2019) / tot2019) * 100 : null;

  const topSub = data.subClasses[0];
  const with2019 = data.subClasses.filter((s) => s.vs2019Pct !== null && s.latest >= 100);
  const fastestGainer = [...with2019].sort((a, b) => (b.vs2019Pct ?? 0) - (a.vs2019Pct ?? 0))[0];
  const steepestDrop = [...with2019].sort((a, b) => (a.vs2019Pct ?? 0) - (b.vs2019Pct ?? 0))[0];

  return (
    <>
      <article className="group flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs transition hover:border-slate-300/80 hover:shadow-md sm:p-5 lg:col-span-2">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <button
              type="button"
              onClick={onOpenDetail}
              className="group/title inline-flex items-center gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-rose-700 sm:text-lg"
            >
              <span>
                {isZh
                  ? `全港餐飲業機構數目 — 全部 ${data.subClasses.length} 個行業細類`
                  : `F&B Establishments by All ${data.subClasses.length} Industry Sub-Classes`}
              </span>
              <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-rose-600" />
            </button>
            <p className="mt-0.5 text-xs text-slate-500">
              {isZh
                ? `政府統計處表 215-16010（HSIC 56）完整餐廳、咖啡店、外賣、飲品店及酒吧數目分類（${data.years[0]}–${data.latestYear}）`
                : `Complete HSIC 56 restaurant, café, takeaway, beverage & bar breakdown from C&SD Table 215-16010 (${data.years[0]}–${data.latestYear})`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
              {(
                [
                  {
                    id: 'ranked',
                    label: isZh ? `全部 ${data.subClasses.length} 項排名` : `All ${data.subClasses.length} Ranked`,
                  },
                  {
                    id: 'trend',
                    label: isZh
                      ? `歷年走勢 (${data.years[0]}–${data.latestYear})`
                      : `Trend (${data.years[0]}–${data.latestYear})`,
                  },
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
              className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 shadow-2xs transition hover:border-rose-300 hover:bg-rose-50/70 hover:text-rose-700"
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
              {isZh ? `餐飲機構總數 (${data.latestYear})` : `Total F&B (${data.latestYear})`}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-slate-900">
              {data.totalLatest.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-500">
              {totYoy !== null ? `${t('yoy')} ${totYoy >= 0 ? '+' : ''}${totYoy.toFixed(1)}%` : ''}
              {totVs19 !== null
                ? ` · ${isZh ? '較 2019' : "vs '19"} ${totVs19 >= 0 ? '+' : ''}${totVs19.toFixed(1)}%`
                : ''}
            </div>
          </div>
          {topSub && (
            <div className="rounded-xl bg-rose-50/70 px-3 py-2">
              <div className="text-[11px] font-medium text-rose-700">
                {isZh ? '最多店舖類別' : '#1 Sub-Class'}
              </div>
              <div className="mt-0.5 truncate font-display text-sm font-extrabold text-rose-900">
                {getSubLabel(topSub, isZh)}
              </div>
              <div className="text-[10px] text-rose-700/80">
                {topSub.latest.toLocaleString()} ({((topSub.latest / data.totalLatest) * 100).toFixed(1)}%)
              </div>
            </div>
          )}
          {fastestGainer && (
            <div className="rounded-xl bg-emerald-50/70 px-3 py-2">
              <div className="text-[11px] font-medium text-emerald-700">
                {isZh ? '較 2019 增長最快' : 'Top Growth vs. 2019'}
              </div>
              <div className="mt-0.5 truncate font-display text-sm font-extrabold text-emerald-900">
                {getSubLabel(fastestGainer, isZh)}
              </div>
              <div className="text-[10px] text-emerald-700/80">
                +{fastestGainer.vs2019Pct?.toFixed(1)}% ({fastestGainer.latest.toLocaleString()})
              </div>
            </div>
          )}
          {steepestDrop && (
            <div className="rounded-xl bg-amber-50/70 px-3 py-2">
              <div className="text-[11px] font-medium text-amber-800">
                {isZh ? '較 2019 跌幅最大' : 'Softest vs. 2019'}
              </div>
              <div className="mt-0.5 truncate font-display text-sm font-extrabold text-amber-950">
                {getSubLabel(steepestDrop, isZh)}
              </div>
              <div className="text-[10px] text-amber-800/80">
                {steepestDrop.vs2019Pct !== null && steepestDrop.vs2019Pct >= 0 ? '+' : ''}
                {steepestDrop.vs2019Pct?.toFixed(1)}% ({steepestDrop.latest.toLocaleString()})
              </div>
            </div>
          )}
        </div>

        {/* Sub-Class Filter Pills in Trend Mode */}
        {view === 'trend' && (
          <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <span>
                {isZh
                  ? `選擇繪製細類（已選 ${selectedCodes.length} 項）`
                  : `Select Sub-Classes to Plot (${selectedCodes.length} active)`}
              </span>
              <button
                type="button"
                onClick={() => setSelectedCodes(defaultTop6)}
                className="font-semibold normal-case text-rose-600 hover:underline"
              >
                {t('resetTop6')}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {data.subClasses.map((s) => {
                const active = selectedCodes.includes(s.code);
                return (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => toggleCode(s.code, false)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-rose-600 text-white shadow-2xs'
                        : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {getSubLabel(s, isZh)} ({s.latest.toLocaleString()})
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Chart */}
        <div
          ref={containerRef}
          onClick={handleOpenExpand}
          className={`mt-3 w-full cursor-zoom-in ${
            view === 'ranked' ? 'h-[470px] sm:h-[510px]' : 'h-[310px] sm:h-[340px]'
          }`}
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
            {isZh
              ? `最新：${data.latestYear} · 年度結構數據`
              : `Latest: ${data.latestYear} · Annual Structural`}
          </span>
        </div>
      </article>

      <ChartModalShell
        open={expanded}
        title={
          isZh
            ? `全港餐飲業機構數目 — 全部 ${data.subClasses.length} 個行業細類`
            : `F&B Establishments by All ${data.subClasses.length} Industry Sub-Classes`
        }
        subtitle={
          isZh
            ? `HSIC 56 餐廳、咖啡店、快餐、飲品及酒吧機構數目（${data.years[0]}–${data.latestYear}）`
            : `Complete HSIC 56 restaurant, café, fast-food & bar establishment counts (${data.years[0]}–${data.latestYear})`
        }
        onClose={() => setExpanded(false)}
        onOpenMethodology={onOpenDetail}
        onDownloadPng={() => downloadChartPng(modalChartRef.current, 'HK F&B Establishments Sub-Classes')}
        onDownloadCsv={handleDownloadCsv}
        headerRight={
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-semibold">
            {(
              [
                {
                  id: 'ranked',
                  label: isZh ? `全部 ${data.subClasses.length} 項排名` : `All ${data.subClasses.length} Ranked`,
                },
                {
                  id: 'trend',
                  label: isZh
                    ? `歷年走勢 (${data.years[0]}–${data.latestYear})`
                    : `Trend (${data.years[0]}–${data.latestYear})`,
                },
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
        {modalView === 'trend' && (
          <div className="mb-3 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <span>
                {isZh
                  ? `切換行業細類（已選 ${modalCodes.length} 項）`
                  : `Toggle Sub-Classes (${modalCodes.length} active)`}
              </span>
              <button
                type="button"
                onClick={() => setModalCodes(defaultTop6)}
                className="font-semibold normal-case text-rose-600 hover:underline"
              >
                {t('resetTop6')}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {data.subClasses.map((s) => {
                const active = modalCodes.includes(s.code);
                return (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => toggleCode(s.code, true)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-rose-600 text-white shadow-2xs'
                        : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {getSubLabel(s, isZh)}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <div
          ref={modalContainerRef}
          className={modalView === 'ranked' ? 'h-[620px] w-full' : 'h-[54vh] min-h-[360px] w-full'}
        />
      </ChartModalShell>
    </>
  );
}
