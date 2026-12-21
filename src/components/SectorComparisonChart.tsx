import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Info } from 'lucide-react';
import type { Scorecard } from '../types';
import { getStatusStyles } from '../utils/format';

interface SectorComparisonChartProps {
  scorecards: Scorecard[];
  onSelectIndustry: (industryId: string) => void;
  onOpenMethodology: () => void;
}

export function SectorComparisonChart({
  scorecards,
  onSelectIndustry,
  onOpenMethodology,
}: SectorComparisonChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);
  const [isCompact, setIsCompact] = useState(false);

  const sorted = [...scorecards].sort((a, b) => a.prospectScore - b.prospectScore);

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

    const option: echarts.EChartsOption = {
      animationDuration: 350,
      grid: {
        top: 16,
        right: isCompact ? 34 : 52,
        bottom: 28,
        left: isCompact ? 102 : 165,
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
          return [
            `<div style="font-weight:700;margin-bottom:4px">${sc.name}</div>`,
            `<div>Composite Score: <strong>${sc.prospectScore >= 0 ? '+' : ''}${sc.prospectScore.toFixed(1)}</strong> (${sc.status})</div>`,
            `<div style="margin-top:4px;color:#cbd5e1;font-size:11px;max-width:260px;white-space:normal">${sc.takeaway}</div>`,
          ].join('');
        },
      },
      xAxis: {
        type: 'value',
        name: 'Momentum Score',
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
          name: 'Composite Momentum',
          type: 'bar',
          barMaxWidth: 22,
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

    chart.setOption(option, true);

    chart.off('click');
    chart.on('click', (params: { dataIndex?: number }) => {
      if (params.dataIndex !== undefined && sorted[params.dataIndex]) {
        onSelectIndustry(sorted[params.dataIndex].industryId);
      }
    });
  }, [sorted, isCompact, onSelectIndustry]);

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <button
            type="button"
            onClick={onOpenMethodology}
            className="group/title inline-flex items-center gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-blue-700 sm:text-lg"
          >
            <span>Cross-Sector Business Prospect Momentum</span>
            <Info className="h-4 w-4 text-slate-400 transition group-hover/title:text-blue-600" />
          </button>
          <p className="mt-0.5 text-xs text-slate-500">
            Weighted directional YoY composite score clamped to [-25, +25] per indicator · Click any bar to explore sector
          </p>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1.5 text-emerald-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Expanding (≥+2.0)
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Stable
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-700">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" /> Contracting (≤-2.0)
          </span>
        </div>
      </div>

      <div ref={containerRef} className="mt-4 h-[340px] w-full sm:h-[380px]" />
    </section>
  );
}
