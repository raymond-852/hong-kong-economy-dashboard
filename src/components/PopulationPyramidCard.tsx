import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Info, Maximize2 } from 'lucide-react';
import type { PopulationPyramidData, PyramidYearSnapshot } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

type PyramidUnit = 'millions' | 'percent';
type FdhFilter = 'incl' | 'excl';

function buildPyramidOption(params: {
  snapshot: PyramidYearSnapshot;
  selectedYear: string;
  baselineSnapshot?: PyramidYearSnapshot;
  baselineYear: string;
  compareBaseline: boolean;
  unit: PyramidUnit;
  isCompact: boolean;
  fixedBoundM: number;
  fixedBoundPct: number;
  isZh: boolean;
}): echarts.EChartsOption {
  const {
    snapshot,
    selectedYear,
    baselineSnapshot,
    baselineYear,
    compareBaseline,
    unit,
    isCompact,
    fixedBoundM,
    fixedBoundPct,
    isZh,
  } = params;

  const maleLbl = isZh ? '男性' : 'Male';
  const femaleLbl = isZh ? '女性' : 'Female';
  const ageLabels = snapshot.brackets.map((b) => b.ageGroup);
  const maleVals = snapshot.brackets.map((b) => (unit === 'millions' ? -b.maleM : -b.malePct));
  const femaleVals = snapshot.brackets.map((b) => (unit === 'millions' ? b.femaleM : b.femalePct));

  const showCompare = Boolean(compareBaseline && baselineSnapshot && selectedYear !== baselineYear);
  const baseMaleVals = showCompare
    ? baselineSnapshot!.brackets.map((b) => (unit === 'millions' ? -b.maleM : -b.malePct))
    : [];
  const baseFemaleVals = showCompare
    ? baselineSnapshot!.brackets.map((b) => (unit === 'millions' ? b.femaleM : b.femalePct))
    : [];

  const axisBound = unit === 'millions' ? fixedBoundM : fixedBoundPct;
  const axisInterval =
    unit === 'millions'
      ? isCompact
        ? Number((axisBound / 2).toFixed(2))
        : Number((axisBound / 4).toFixed(2))
      : isCompact
        ? Math.max(2, Math.ceil(axisBound / 2))
        : Math.max(1, Math.round(axisBound / 3));

  const seriesList: echarts.SeriesOption[] = [
    {
      name: `${maleLbl} (${selectedYear})`,
      type: 'bar',
      stack: 'current',
      barMaxWidth: isCompact ? 12 : 18,
      itemStyle: { color: '#2563eb', borderRadius: [4, 0, 0, 4] },
      data: maleVals,
    },
    {
      name: `${femaleLbl} (${selectedYear})`,
      type: 'bar',
      stack: 'current',
      barMaxWidth: isCompact ? 12 : 18,
      itemStyle: { color: '#e11d48', borderRadius: [0, 4, 4, 0] },
      data: femaleVals,
    },
  ];

  if (showCompare) {
    seriesList.push(
      {
        name: `${maleLbl} (${baselineYear})`,
        type: 'line',
        symbol: 'none',
        smooth: 0.25,
        lineStyle: { color: '#93c5fd', width: 1.75, type: 'dashed' },
        data: baseMaleVals,
        z: 5,
      },
      {
        name: `${femaleLbl} (${baselineYear})`,
        type: 'line',
        symbol: 'none',
        smooth: 0.25,
        lineStyle: { color: '#fda4af', width: 1.75, type: 'dashed' },
        data: baseFemaleVals,
        z: 5,
      }
    );
  }

  return {
    animationDuration: 350,
    grid: {
      top: 28,
      right: isCompact ? 12 : 28,
      bottom: 28,
      left: isCompact ? 12 : 28,
      containLabel: true,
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
      borderWidth: 0,
      textStyle: { color: '#f8fafc', fontSize: isCompact ? 11 : 12 },
      formatter: (tipParams: unknown) => {
        const arr = Array.isArray(tipParams) ? tipParams : [tipParams];
        const first = arr[0] as { dataIndex?: number } | undefined;
        if (!first || first.dataIndex === undefined) return '';
        const b = snapshot.brackets[first.dataIndex];
        if (!b) return '';
        const totK = Math.round((b.maleM + b.femaleM) * 1000).toLocaleString('en-US');
        const totPct = (b.malePct + b.femalePct).toFixed(1);
        const baseB = showCompare ? baselineSnapshot!.brackets[first.dataIndex] : null;
        const compareLine = baseB
          ? `<div style="margin-top:4px;padding-top:4px;border-top:1px solid rgba(148,163,184,0.25);color:#cbd5e1;font-size:11px">${baselineYear}: ${isZh ? '男' : 'M'} ${(baseB.maleM * 1000).toFixed(0)}k (${baseB.malePct}%) · ${isZh ? '女' : 'F'} ${(baseB.femaleM * 1000).toFixed(0)}k (${baseB.femalePct}%)</div>`
          : '';
        return [
          `<div style="font-weight:700;margin-bottom:4px">${isZh ? `${b.ageGroup} 歲（${selectedYear}年）` : `Age ${b.ageGroup} (${selectedYear})`}</div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#60a5fa">${maleLbl}:</span><strong>${(b.maleM * 1000).toFixed(1)}k (${b.malePct}%)</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px"><span style="color:#fb7185">${femaleLbl}:</span><strong>${(b.femaleM * 1000).toFixed(1)}k (${b.femalePct}%)</strong></div>`,
          `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px"><span>${isZh ? '組別合計' : 'Group Total'}:</span><strong>${totK} (${totPct}%)</strong></div>`,
          compareLine,
        ].join('');
      },
    },
    xAxis: {
      type: 'value',
      min: -axisBound,
      max: axisBound,
      interval: axisInterval,
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: isCompact ? 10 : 11,
        formatter: (v: number) => {
          const abs = Math.abs(v);
          if (unit === 'millions') {
            return abs === 0 ? '0' : `${abs.toFixed(2)}M`;
          }
          return `${Number(abs.toFixed(1))}%`;
        },
      },
    },
    yAxis: {
      type: 'category',
      data: ageLabels,
      axisTick: { show: false },
      axisLine: { lineStyle: { color: '#cbd5e1' } },
      axisLabel: {
        color: '#334155',
        fontWeight: 600,
        fontSize: isCompact ? 10 : 11,
      },
    },
    series: seriesList,
  };
}

interface PopulationPyramidCardProps {
  data: PopulationPyramidData;
  onOpenDetail: () => void;
}

export function PopulationPyramidCard({ data, onOpenDetail }: PopulationPyramidCardProps) {
  const { isZh, t, localizeOrigin, localizeSourceName } = useI18n();
  const baselineYear = data.years[0];
  const hasExclFdh = Boolean(data.byYearExclFdh && Object.keys(data.byYearExclFdh).length > 0);

  const [selectedYear, setSelectedYear] = useState<string>(data.latestYear);
  const [unit, setUnit] = useState<PyramidUnit>('millions');
  const [fdhMode, setFdhMode] = useState<FdhFilter>('incl');
  const [compareBaseline, setCompareBaseline] = useState<boolean>(true);
  const [isCompact, setIsCompact] = useState(false);

  // Enlarged pop-up independent state
  const [expanded, setExpanded] = useState(false);
  const [modalYear, setModalYear] = useState<string>(data.latestYear);
  const [modalUnit, setModalUnit] = useState<PyramidUnit>('millions');
  const [modalFdhMode, setModalFdhMode] = useState<FdhFilter>('incl');
  const [modalCompare, setModalCompare] = useState<boolean>(true);
  const [modalCompact, setModalCompact] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const modalChartRef = useRef<echarts.ECharts | null>(null);

  const activeMap = fdhMode === 'excl' && data.byYearExclFdh ? data.byYearExclFdh : data.byYear;
  const modalActiveMap =
    modalFdhMode === 'excl' && data.byYearExclFdh ? data.byYearExclFdh : data.byYear;

  // Compute global fixed X-axis bounds across ALL years and BOTH Incl. FDH & Excl. FDH
  // so toggling Incl./Excl. FDH or switching years never shifts the X-axis scale or ticks.
  const { fixedBoundM, fixedBoundPct } = useMemo(() => {
    let maxM = 0.1;
    let maxPct = 2;
    const allMaps = [data.byYear, ...(data.byYearExclFdh ? [data.byYearExclFdh] : [])];
    for (const mp of allMaps) {
      for (const snap of Object.values(mp)) {
        for (const b of snap.brackets) {
          if (b.maleM > maxM) maxM = b.maleM;
          if (b.femaleM > maxM) maxM = b.femaleM;
          if (b.malePct > maxPct) maxPct = b.malePct;
          if (b.femalePct > maxPct) maxPct = b.femalePct;
        }
      }
    }
    return {
      fixedBoundM: Math.ceil(maxM * 1.05 * 10) / 10, // e.g., 0.3708M -> 0.40M (ticks: 0.10M steps)
      fixedBoundPct: Math.ceil((maxPct * 1.05) / 2) * 2, // e.g., 5.50% -> 6% (ticks: 2% steps)
    };
  }, [data.byYear, data.byYearExclFdh]);

  const snapshot = activeMap[selectedYear] ?? activeMap[data.latestYear];
  const baselineSnapshot = activeMap[baselineYear];

  const modalSnapshot = modalActiveMap[modalYear] ?? modalActiveMap[data.latestYear];
  const modalBaselineSnapshot = modalActiveMap[baselineYear];

  const handleOpenExpand = () => {
    setModalYear(selectedYear);
    setModalUnit(unit);
    setModalFdhMode(fdhMode);
    setModalCompare(compareBaseline);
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
    if (!chartRef.current || !snapshot) return;
    chartRef.current.setOption(
      buildPyramidOption({
        snapshot,
        selectedYear,
        baselineSnapshot,
        baselineYear,
        compareBaseline,
        unit,
        isCompact,
        fixedBoundM,
        fixedBoundPct,
        isZh,
      }),
      true
    );
  }, [
    snapshot,
    baselineSnapshot,
    selectedYear,
    baselineYear,
    compareBaseline,
    unit,
    isCompact,
    fixedBoundM,
    fixedBoundPct,
    isZh,
  ]);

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
    if (!expanded || !modalChartRef.current || !modalSnapshot) return;
    modalChartRef.current.setOption(
      buildPyramidOption({
        snapshot: modalSnapshot,
        selectedYear: modalYear,
        baselineSnapshot: modalBaselineSnapshot,
        baselineYear,
        compareBaseline: modalCompare,
        unit: modalUnit,
        isCompact: modalCompact,
        fixedBoundM,
        fixedBoundPct,
        isZh,
      }),
      true
    );
  }, [
    expanded,
    modalSnapshot,
    modalBaselineSnapshot,
    modalYear,
    baselineYear,
    modalCompare,
    modalUnit,
    modalCompact,
    fixedBoundM,
    fixedBoundPct,
    isZh,
  ]);

  const handleDownloadCsv = () => {
    if (!modalSnapshot) return;
    const tag = modalFdhMode === 'excl' ? 'excl_fdh' : 'incl_fdh';
    const headers = [
      'age_group',
      `male_millions_${modalYear}_${tag}`,
      `female_millions_${modalYear}_${tag}`,
      `male_pct_${modalYear}_${tag}`,
      `female_pct_${modalYear}_${tag}`,
    ];
    const rows = modalSnapshot.brackets.map((b) => [
      b.ageGroup,
      b.maleM,
      b.femaleM,
      b.malePct,
      b.femalePct,
    ]);
    downloadCsv(headers, rows, `hong-kong-population-pyramid-${modalYear}-${tag}`);
  };

  if (!snapshot) return null;

  const activeSourceLabel = localizeSourceName(
    fdhMode === 'excl' && data.exclFdhSourceName ? data.exclFdhSourceName : data.sourceName
  );

  const renderKpiStrip = (snap: PyramidYearSnapshot, yr: string) => (
    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      <div className="rounded-xl bg-blue-50/70 px-3 py-2.5 ring-1 ring-inset ring-blue-100">
        <div className="text-[11px] font-semibold text-blue-700">
          {isZh ? `男性 (${yr})` : `Male (${yr})`}
        </div>
        <div className="mt-0.5 font-display text-base font-extrabold text-blue-950">
          {snap.maleTotalM.toFixed(2)}M
        </div>
        <div className="text-[11px] font-medium text-blue-700">
          {isZh ? `佔總人口 ${snap.maleSharePct}%` : `${snap.maleSharePct}% of total`}
        </div>
      </div>

      <div className="rounded-xl bg-rose-50/70 px-3 py-2.5 ring-1 ring-inset ring-rose-100">
        <div className="text-[11px] font-semibold text-rose-700">
          {isZh ? `女性 (${yr})` : `Female (${yr})`}
        </div>
        <div className="mt-0.5 font-display text-base font-extrabold text-rose-950">
          {snap.femaleTotalM.toFixed(2)}M
        </div>
        <div className="text-[11px] font-medium text-rose-700">
          {isZh ? `佔總人口 ${snap.femaleSharePct}%` : `${snap.femaleSharePct}% of total`}
        </div>
      </div>

      <div className="rounded-xl bg-slate-50 px-3 py-2.5 ring-1 ring-inset ring-slate-200/80">
        <div className="text-[11px] font-semibold text-slate-600">
          {isZh ? '青少年 (0–14歲)' : 'Youth (0–14)'}
        </div>
        <div className="mt-0.5 font-display text-base font-extrabold text-slate-900">
          {snap.youthPct}%
        </div>
        <div className="text-[11px] text-slate-500">{isZh ? '未來勞動力' : 'Future workforce'}</div>
      </div>

      <div className="rounded-xl bg-teal-50/70 px-3 py-2.5 ring-1 ring-inset ring-teal-200/70">
        <div className="text-[11px] font-semibold text-teal-700">
          {isZh ? '適齡工作人口 (15–64歲)' : 'Working-Age (15–64)'}
        </div>
        <div className="mt-0.5 font-display text-base font-extrabold text-teal-950">
          {snap.workingAgePct}%
        </div>
        <div className="text-[11px] text-teal-700">{isZh ? '核心勞動人口' : 'Core labour pool'}</div>
      </div>

      <div className="col-span-2 rounded-xl bg-amber-50/80 px-3 py-2.5 ring-1 ring-inset ring-amber-200/80 sm:col-span-1">
        <div className="text-[11px] font-semibold text-amber-800">
          {isZh ? '長者 (65歲及以上)' : 'Seniors (65+)'}
        </div>
        <div className="mt-0.5 font-display text-base font-extrabold text-amber-950">
          {snap.seniorPct}%
        </div>
        <div className="text-[11px] text-amber-800">{isZh ? '銀髮經濟佔比' : 'Silver economy share'}</div>
      </div>
    </div>
  );

  return (
    <>
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6 lg:col-span-2">
        {/* Header Row */}
        <div className="flex flex-col justify-between gap-3 xl:flex-row xl:items-center">
          <div>
            <button
              type="button"
              onClick={onOpenDetail}
              className="group/title inline-flex items-center gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-teal-700 sm:text-lg"
            >
              <span>
                {isZh
                  ? `香港人口金字塔（${selectedYear} 年中）`
                  : `Hong Kong Population Pyramid (${selectedYear} Mid-Year)`}
              </span>
              <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-teal-600" />
            </button>
            <p className="mt-0.5 text-xs text-slate-500">
              {isZh ? (
                <>
                  按 5 歲年齡組及性別劃分（總人口：<strong>{snapshot.totalM.toFixed(2)} 百萬</strong>，
                  <strong>{fdhMode === 'excl' ? '不包括外籍家庭傭工' : '包括外籍家庭傭工'}</strong>）· 與 {baselineYear} 年基準對比
                </>
              ) : (
                <>
                  5-year age &amp; sex structure (Total: <strong>{snapshot.totalM.toFixed(2)}M</strong>,{' '}
                  <strong>{fdhMode === 'excl' ? 'Excl. Foreign Domestic Helpers' : 'Incl. Foreign Domestic Helpers'}</strong>) · Compare against {baselineYear} baseline
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Incl. FDH | Excl. FDH Filter */}
            {hasExclFdh && (
              <div
                className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold"
                role="group"
                aria-label={t('fdhFilterLabel')}
              >
                <button
                  type="button"
                  onClick={() => setFdhMode('incl')}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    fdhMode === 'incl' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t('inclFdh')}
                </button>
                <button
                  type="button"
                  onClick={() => setFdhMode('excl')}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    fdhMode === 'excl' ? 'bg-white text-teal-800 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t('exclFdh')}
                </button>
              </div>
            )}

            <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setUnit('millions')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  unit === 'millions' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isZh ? '百萬人' : 'Millions'}
              </button>
              <button
                type="button"
                onClick={() => setUnit('percent')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  unit === 'percent' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {isZh ? '佔比 %' : '% Share'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCompareBaseline((v) => !v)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                compareBaseline
                  ? 'border-teal-200 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {isZh
                ? `疊加 ${baselineYear} 年：${compareBaseline ? '開' : '關'}`
                : `Overlay ${baselineYear}: ${compareBaseline ? 'ON' : 'OFF'}`}
            </button>

            <button
              type="button"
              onClick={handleOpenExpand}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-500 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
              aria-label={t('enlargeChart')}
              title={t('enlargeChart')}
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Year Selector Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {isZh ? '年份快照：' : 'Snapshot Year:'}
          </span>
          {data.years.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => setSelectedYear(yr)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                selectedYear === yr
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
              }`}
            >
              {yr}
            </button>
          ))}
        </div>

        {renderKpiStrip(snapshot, selectedYear)}

        <div ref={containerRef} className="mt-4 h-[360px] w-full sm:h-[420px]" />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-semibold text-slate-600">{localizeOrigin(data.origin)}</span>
            <span className="text-slate-300">•</span>
            <span>{activeSourceLabel}</span>
          </div>
          <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            {isZh
              ? `年度結構數據 · 最新：${data.latestYear}`
              : `Annual Structural · Latest: ${data.latestYear}`}
          </span>
        </div>
      </section>

      {/* Enlarged Pop-up Modal */}
      <ChartModalShell
        open={expanded}
        title={
          isZh
            ? `香港人口金字塔（${modalYear} 年中）`
            : `Hong Kong Population Pyramid (${modalYear} Mid-Year)`
        }
        subtitle={
          isZh
            ? `5 歲年齡及性別分佈（總人口：${modalSnapshot?.totalM.toFixed(2) ?? '—'}M · ${
                modalFdhMode === 'excl' ? '不包括外籍家庭傭工' : '包括外籍家庭傭工'
              }）· 對比 ${baselineYear} 年基準`
            : `5-year age & sex structure (Total: ${modalSnapshot?.totalM.toFixed(2) ?? '—'}M · ${
                modalFdhMode === 'excl' ? 'Excl. Foreign Domestic Helpers' : 'Incl. Foreign Domestic Helpers'
              }) · Baseline comparison against ${baselineYear}`
        }
        onClose={() => setExpanded(false)}
        onOpenMethodology={onOpenDetail}
        onDownloadPng={() =>
          downloadChartPng(
            modalChartRef.current,
            `population-pyramid-${modalYear}-${modalFdhMode === 'excl' ? 'excl-fdh' : 'incl-fdh'}`
          )
        }
        onDownloadCsv={handleDownloadCsv}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50/90 p-3 ring-1 ring-inset ring-slate-200/70">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {isZh ? '年份：' : 'Year:'}
            </span>
            {data.years.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setModalYear(yr)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  modalYear === yr ? 'bg-teal-600 text-white shadow-2xs' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasExclFdh && (
              <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setModalFdhMode('incl')}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    modalFdhMode === 'incl' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  {t('inclFdh')}
                </button>
                <button
                  type="button"
                  onClick={() => setModalFdhMode('excl')}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    modalFdhMode === 'excl' ? 'bg-white text-teal-800 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  {t('exclFdh')}
                </button>
              </div>
            )}

            <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setModalUnit('millions')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  modalUnit === 'millions' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                {isZh ? '百萬人' : 'Millions'}
              </button>
              <button
                type="button"
                onClick={() => setModalUnit('percent')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  modalUnit === 'percent' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                {isZh ? '佔比 %' : '% Share'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setModalCompare((v) => !v)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                modalCompare
                  ? 'border-teal-200 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {isZh
                ? `疊加 ${baselineYear} 年：${modalCompare ? '開' : '關'}`
                : `Overlay ${baselineYear}: ${modalCompare ? 'ON' : 'OFF'}`}
            </button>
          </div>
        </div>

        {modalSnapshot && renderKpiStrip(modalSnapshot, modalYear)}

        <div ref={modalContainerRef} className="mt-4 h-[48vh] min-h-[380px] w-full sm:h-[56vh]" />
      </ChartModalShell>
    </>
  );
}
