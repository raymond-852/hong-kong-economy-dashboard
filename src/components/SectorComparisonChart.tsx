import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Info, Maximize2 } from 'lucide-react';
import type { Scorecard, SeriesItem } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { getStatusStyles } from '../utils/format';
import { computeSectorScoreBreakdown } from '../utils/scoring';
import { ChartModalShell } from './ChartModalShell';

function buildComparisonOption(
  sorted: Scorecard[],
  series: SeriesItem[],
  isCompact: boolean,
  isZh: boolean,
  localizeStatus: (s: 'Expanding' | 'Stable' | 'Contracting') => string
): echarts.EChartsOption {
  return {
    animationDuration: 350,
    grid: {
      top: 16,
      right: isCompact ? 34 : 56,
      bottom: 28,
      left: isCompact ? 102 : 175,
    },
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      confine: true,
      backgroundColor: 'rgba(15, 23, 42, 0.94)',
      borderWidth: 0,
      textStyle: { color: '#f8fafc', fontSize: 12 },
      formatter: (params: unknown) => {
        const arr = Array.isArray(params) ? params : [params];
        const first = arr[0] as { dataIndex?: number } | undefined;
        if (!first || first.dataIndex === undefined) return '';
        const sc = sorted[first.dataIndex];
        if (!sc) return '';
        const bd = computeSectorScoreBreakdown(sc.industryId, series);
        const topContrib = [...bd.scoredItems]
          .sort((a, b) => Math.abs(b.weightedContribution) - Math.abs(a.weightedContribution))
          .slice(0, 3);
        const contribHtml = topContrib
          .map((c) => {
            const sign = c.clampedValue >= 0 ? '+' : '';
            const shortTitle =
              c.series.title.length > 30 ? `${c.series.title.slice(0, 28)}…` : c.series.title;
            return `<div style="display:flex;justify-content:space-between;gap:12px;font-size:11px;color:#e2e8f0"><span>${shortTitle}</span><span style="font-family:monospace;color:#ffffff">${sign}${c.clampedValue.toFixed(1)} × ${c.weight.toFixed(1)}</span></div>`;
          })
          .join('');
        const scoreLbl = isZh ? '綜合評分' : 'Composite Score';
        const hintLbl = isZh
          ? '點擊 ⓘ 查看完整公式及權重 · 點擊條柱進入板塊'
          : 'Click ⓘ for full formula &amp; weights · Click bar to open tab';
        return [
          `<div style="font-weight:700;margin-bottom:4px;color:#ffffff">${sc.name}</div>`,
          `<div style="color:#e2e8f0">${scoreLbl}: <strong style="color:#ffffff">${sc.prospectScore >= 0 ? '+' : ''}${sc.prospectScore.toFixed(1)}</strong> (${localizeStatus(sc.status)}) · Σw = ${bd.totalWeight.toFixed(1)}</div>`,
          contribHtml
            ? `<div style="margin-top:5px;padding-top:5px;border-top:1px solid rgba(148,163,184,0.25)">${contribHtml}</div>`
            : '',
          `<div style="margin-top:4px;color:#94a3b8;font-size:10.5px">${hintLbl}</div>`,
        ].join('');
      },
    },
    xAxis: {
      type: 'value',
      name: isZh ? '動能評分' : 'Momentum Score',
      nameLocation: 'middle',
      nameGap: 18,
      nameTextStyle: { color: '#64748b', fontSize: 11 },
      splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
      axisLabel: {
        color: '#64748b',
        fontSize: 11,
        formatter: (v: number) => `${v > 0 ? '+' : ''}${v}`,
      },
    },
    yAxis: {
      type: 'category',
      data: sorted.map((s) => (isCompact ? s.shortName : s.name)),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: '#cbd5e1' } },
      axisLabel: { color: '#334155', fontWeight: 600, fontSize: isCompact ? 11 : 12 },
    },
    series: [
      {
        name: isZh ? '綜合動能' : 'Composite Momentum',
        type: 'bar',
        barMaxWidth: 24,
        cursor: 'pointer',
        data: sorted.map((s) => ({
          value: s.prospectScore,
          itemStyle: {
            color: getStatusStyles(s.status).bar,
            borderRadius: s.prospectScore >= 0 ? [0, 5, 5, 0] : [5, 0, 0, 5],
          },
        })),
        label: {
          show: true,
          position: 'right',
          fontSize: 11,
          fontWeight: 700,
          color: '#334155',
          formatter: (p: unknown) => {
            const v = (p as { value?: number }).value ?? 0;
            return `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;
          },
        },
      },
    ],
  };
}

interface SectorComparisonChartProps {
  scorecards: Scorecard[];
  series: SeriesItem[];
  onSelectIndustry: (industryId: string) => void;
  onOpenMethodology: () => void;
}

export function SectorComparisonChart({
  scorecards,
  series,
  onSelectIndustry,
  onOpenMethodology,
}: SectorComparisonChartProps) {
  const { isZh, t, localizeStatus } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const modalContainerRef = useRef<HTMLDivElement | null>(null);
  const modalChartRef = useRef<echarts.ECharts | null>(null);
  const [isCompact, setIsCompact] = useState(false);
  const [modalCompact, setModalCompact] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const sorted = useMemo(
    () => [...scorecards].sort((a, b) => a.prospectScore - b.prospectScore),
    [scorecards]
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = echarts.init(el);
    chartRef.current = chart;

    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 600;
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
    const chart = chartRef.current;
    if (!chart) return;
    chart.setOption(buildComparisonOption(sorted, series, isCompact, isZh, localizeStatus), true);
    chart.off('click');
    chart.on('click', (params: { dataIndex?: number }) => {
      if (params.dataIndex !== undefined && sorted[params.dataIndex]) {
        onSelectIndustry(sorted[params.dataIndex].industryId);
      }
    });
  }, [sorted, series, isCompact, isZh, localizeStatus, onSelectIndustry]);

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
    const chart = modalChartRef.current;
    if (!expanded || !chart) return;
    chart.setOption(buildComparisonOption(sorted, series, modalCompact, isZh, localizeStatus), true);
    chart.off('click');
    chart.on('click', (params: { dataIndex?: number }) => {
      if (params.dataIndex !== undefined && sorted[params.dataIndex]) {
        setExpanded(false);
        onSelectIndustry(sorted[params.dataIndex].industryId);
      }
    });
  }, [expanded, sorted, series, modalCompact, isZh, localizeStatus, onSelectIndustry]);

  const handleDownloadCsv = () => {
    const headers = ['sector', 'status', 'composite_score', 'primary_kpi', 'takeaway'];
    const rows = [...sorted]
      .reverse()
      .map((s) => [
        s.name,
        localizeStatus(s.status),
        s.prospectScore,
        s.primaryKpi ? `${s.primaryKpi.label}: ${s.primaryKpi.value} ${s.primaryKpi.unit}` : '',
        s.takeaway,
      ]);
    downloadCsv(headers, rows, 'cross-sector-momentum');
  };

  return (
    <>
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <button
              type="button"
              onClick={onOpenMethodology}
              className="group/title inline-flex items-center gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-blue-700 sm:text-lg"
            >
              <span>{t('comparisonTitle')}</span>
              <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-blue-600" />
            </button>
            <p className="mt-0.5 text-xs text-slate-500">{t('comparisonSubtitle')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> {t('expandingLegend')}
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-700">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> {t('stableLegend')}
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-700">
              <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> {t('contractingLegend')}
            </span>
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-500 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
              aria-label={t('enlargeChart')}
              title={t('enlargeChart')}
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div ref={containerRef} className="mt-4 h-[340px] w-full sm:h-[380px]" />
      </section>

      <ChartModalShell
        open={expanded}
        title={t('comparisonTitle')}
        subtitle={t('comparisonSubtitle')}
        onClose={() => setExpanded(false)}
        onOpenMethodology={onOpenMethodology}
        onDownloadPng={() => downloadChartPng(modalChartRef.current, 'cross-sector-momentum')}
        onDownloadCsv={handleDownloadCsv}
      >
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 text-emerald-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> {t('expandingLegend')}
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />{' '}
            {isZh ? '平穩（−2.0 至 +2.0）' : 'Stable (-2.0 to +2.0)'}
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> {t('contractingLegend')}
          </span>
        </div>

        <div ref={modalContainerRef} className="mt-4 h-[52vh] min-h-[380px] w-full sm:h-[60vh]" />
      </ChartModalShell>
    </>
  );
}
