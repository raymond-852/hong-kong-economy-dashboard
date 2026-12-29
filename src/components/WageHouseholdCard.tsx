import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Info, Maximize2 } from 'lucide-react';
import type { FdhFilterMode, HouseholdIncomeRow, Timeframe, WageFdhSplit } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

function filterQuarterly(rows: HouseholdIncomeRow[], tf: Timeframe): HouseholdIncomeRow[] {
  if (tf === 'ALL' || rows.length === 0) return rows;
  const count = tf === '1Y' ? 4 : tf === '3Y' ? 12 : 20;
  return rows.slice(-count);
}

function fmtHkd(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  return `HK$${Math.round(v).toLocaleString()}`;
}

function buildHouseholdOption(params: {
  rows: HouseholdIncomeRow[];
  fdhMode: FdhFilterMode;
  isCompact: boolean;
  enableDataZoom: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { rows, fdhMode, isCompact, enableDataZoom, isZh } = params;
  const dates = rows.map((r) => r.date);
  const fdhTag = fdhMode === 'excl' ? (isZh ? '不包括外傭' : 'Excl. FDH') : isZh ? '包括外傭' : 'Incl. FDH';
  const lblAll = isZh ? '所有住戶' : 'All Households';
  const lbl5 = isZh ? '5 人及以上' : '5+ Persons';
  const lbl4 = isZh ? '4 人住戶' : '4 Persons';
  const lbl3 = isZh ? '3 人住戶' : '3 Persons';
  const lbl2 = isZh ? '2 人住戶' : '2 Persons';
  const lbl1 = isZh ? '1 人住戶' : '1 Person';

  return {
    animationDuration: 320,
    grid: {
      top: 46,
      right: isCompact ? 12 : 20,
      bottom: enableDataZoom ? 64 : 28,
      left: isCompact ? 50 : 60,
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
            fillerColor: 'rgba(22, 163, 74, 0.14)',
            handleStyle: { color: '#16a34a', borderColor: '#16a34a' },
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
        const items: [string, string, number | null][] = [
          ['#0f172a', `${lblAll} (${fdhTag})`, r.all],
          ['#7c3aed', lbl5, r.size5Plus],
          ['#16a34a', lbl4, r.size4],
          ['#0284c7', lbl3, r.size3],
          ['#f59e0b', lbl2, r.size2],
          ['#e11d48', lbl1, r.size1],
        ];
        return [
          `<div style="font-weight:700;margin-bottom:5px;color:#e2e8f0">${r.date} · ${isZh ? '住戶每月入息中位數' : 'Median Monthly Household Income'}</div>`,
          ...items.map(
            ([c, lbl, v]) =>
              `<div style="display:flex;justify-content:space-between;gap:16px"><span style="color:#e2e8f0">${dot(c)}${lbl}:</span><strong style="color:#ffffff">${fmtHkd(v)}</strong></div>`
          ),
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
    yAxis: {
      type: 'value',
      name: isZh ? '港元／月' : 'HK$ / Month',
      nameLocation: 'end',
      nameGap: 10,
      nameTextStyle: { align: 'left', color: '#475569', fontSize: 11, fontWeight: 600 },
      splitNumber: isCompact ? 4 : 5,
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        formatter: (v: number) => `${(v / 1000).toFixed(0)}k`,
      },
    },
    series: [
      {
        name: lblAll,
        type: 'line',
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 3, color: '#0f172a' },
        itemStyle: { color: '#0f172a' },
        data: rows.map((r) => r.all),
      },
      {
        name: lbl5,
        type: 'line',
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 2, color: '#7c3aed', type: 'dashed' },
        itemStyle: { color: '#7c3aed' },
        data: rows.map((r) => r.size5Plus),
      },
      {
        name: lbl4,
        type: 'line',
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 2.25, color: '#16a34a' },
        itemStyle: { color: '#16a34a' },
        data: rows.map((r) => r.size4),
      },
      {
        name: lbl3,
        type: 'line',
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 2, color: '#0284c7' },
        itemStyle: { color: '#0284c7' },
        data: rows.map((r) => r.size3),
      },
      {
        name: lbl2,
        type: 'line',
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 2, color: '#f59e0b' },
        itemStyle: { color: '#f59e0b' },
        data: rows.map((r) => r.size2),
      },
      {
        name: lbl1,
        type: 'line',
        smooth: 0.2,
        symbol: 'none',
        lineStyle: { width: 2, color: '#e11d48' },
        itemStyle: { color: '#e11d48' },
        data: rows.map((r) => r.size1),
      },
    ],
  };
}

interface WageHouseholdCardProps {
  data: WageFdhSplit<HouseholdIncomeRow[]>;
  fdhMode: FdhFilterMode;
  timeframe: Timeframe;
  onOpenDetail: () => void;
}

export function WageHouseholdCard({
  data,
  fdhMode,
  timeframe,
  onOpenDetail,
}: WageHouseholdCardProps) {
  const { isZh, t } = useI18n();
  const [isCompact, setIsCompact] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [modalFdh, setModalFdh] = useState<FdhFilterMode>(fdhMode);
  const [modalTf, setModalTf] = useState<Timeframe>(timeframe);
  const [modalCompact, setModalCompact] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const modalChartRef = useRef<echarts.ECharts | null>(null);

  const activeAllRows = fdhMode === 'excl' ? data.exclFdh : data.inclFdh;
  const visibleRows = useMemo(
    () => filterQuarterly(activeAllRows, timeframe),
    [activeAllRows, timeframe]
  );

  const modalAllRows = modalFdh === 'excl' ? data.exclFdh : data.inclFdh;
  const modalRows = useMemo(() => filterQuarterly(modalAllRows, modalTf), [modalAllRows, modalTf]);

  const latest = activeAllRows[activeAllRows.length - 1];
  const prevYr = activeAllRows[activeAllRows.length - 5];
  const yoyPct =
    latest && prevYr && prevYr.all > 0 ? ((latest.all - prevYr.all) / prevYr.all) * 100 : null;

  const handleOpenExpand = () => {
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
    chartRef.current.setOption(
      buildHouseholdOption({ rows: visibleRows, fdhMode, isCompact, enableDataZoom: false, isZh }),
      true
    );
  }, [visibleRows, fdhMode, isCompact, isZh]);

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
      buildHouseholdOption({
        rows: modalRows,
        fdhMode: modalFdh,
        isCompact: modalCompact,
        enableDataZoom: true,
        isZh,
      }),
      true
    );
  }, [expanded, modalRows, modalFdh, modalCompact, isZh]);

  const handleDownloadCsv = () => {
    downloadCsv(
      ['Quarter', 'All Households (HK$)', '1-Person', '2-Person', '3-Person', '4-Person', '5+ Persons'],
      modalRows.map((r) => [r.date, r.all, r.size1, r.size2, r.size3, r.size4, r.size5Plus]),
      `HK Household Income ${modalFdh === 'excl' ? 'Excl FDH' : 'Incl FDH'}`
    );
  };

  if (!latest) return null;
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
                className="group/title inline-flex items-center gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-emerald-700 sm:text-lg"
              >
                <span>
                  {isZh
                    ? '家庭財富與消費力：按住戶人數劃分入息中位數'
                    : 'Household Wealth & Spending Capacity: Income by Household Size'}
                </span>
                <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-emerald-600" />
              </button>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200/80">
                {fdhLabel}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {isZh
                ? '按季追蹤不同家庭人數的住戶每月入息中位數（港元）——量度本地零售、餐飲及置業承擔能力的關鍵指標'
                : 'Quarterly median monthly domestic household income (HK$) across household sizes — key driver of retail, F&B & housing affordability'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenExpand}
            className="self-start rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-500 shadow-2xs transition hover:border-emerald-300 hover:bg-emerald-50/70 hover:text-emerald-700"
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
              {isZh ? `所有住戶 (${latest.date})` : `All Households (${latest.date})`}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-slate-900">
              {fmtHkd(latest.all)}
            </div>
            <div className="text-[10px] font-semibold text-emerald-600">
              {yoyPct !== null ? `${t('yoy')} ${yoyPct >= 0 ? '+' : ''}${yoyPct.toFixed(1)}%` : fdhLabel}
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-emerald-700">
              {isZh ? '4 人核心家庭' : '4-Person Family'}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-emerald-900">
              {fmtHkd(latest.size4)}
            </div>
            <div className="text-[10px] text-emerald-700/80">
              {isZh ? '主力家庭消費階層' : 'Core family spending tier'}
            </div>
          </div>
          <div className="rounded-xl bg-sky-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-sky-700">
              {isZh ? '2 人住戶' : '2-Person Household'}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-sky-900">
              {fmtHkd(latest.size2)}
            </div>
            <div className="text-[10px] text-sky-700/80">{isZh ? '夫婦／退休家庭' : 'Couples / retirees'}</div>
          </div>
          <div className="rounded-xl bg-rose-50/70 px-3 py-2">
            <div className="text-[11px] font-medium text-rose-700">
              {isZh ? '1 人住戶' : '1-Person Household'}
            </div>
            <div className="mt-0.5 font-display text-base font-extrabold text-rose-900">
              {fmtHkd(latest.size1)}
            </div>
            <div className="text-[10px] text-rose-700/80">
              {isZh ? '獨居上班族及長者' : 'Solo earners & seniors'}
            </div>
          </div>
        </div>

        <div
          ref={containerRef}
          onClick={handleOpenExpand}
          className="mt-3 h-[280px] w-full cursor-zoom-in sm:h-[310px]"
          title={t('clickToEnlarge')}
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Database className="h-3 w-3 text-slate-400" />
            <span>{isZh ? '政府統計處 API' : 'C&SD API'}</span>
            <span>·</span>
            <span className="text-slate-500">
              {isZh
                ? `綜合住戶統計調查（表 ${fdhMode === 'excl' ? '130-06606A' : '130-06606'}）`
                : `General Household Survey (${fdhMode === 'excl' ? 'Table 130-06606A' : 'Table 130-06606'})`}
            </span>
          </span>
          <span className="font-medium text-emerald-600">
            {t('latestLabel')}: {latest.date} · {t('freshFresh')}
          </span>
        </div>
      </article>

      <ChartModalShell
        open={expanded}
        title={
          isZh
            ? '家庭財富與消費力：按住戶人數劃分入息中位數'
            : 'Household Wealth & Spending Capacity: Income by Household Size'
        }
        subtitle={
          isZh
            ? '按住戶人數劃分每季家庭住戶每月入息中位數（港元）'
            : 'Quarterly median monthly domestic household income (HK$) across household sizes'
        }
        onClose={() => setExpanded(false)}
        onOpenMethodology={onOpenDetail}
        onDownloadPng={() => downloadChartPng(modalChartRef.current, 'HK Household Income by Size')}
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
          </div>
        }
      >
        <div ref={modalContainerRef} className="h-[58vh] min-h-[380px] w-full sm:h-[64vh]" />
      </ChartModalShell>
    </>
  );
}
