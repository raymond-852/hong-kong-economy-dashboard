import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Info } from 'lucide-react';
import type { NumberedPolicyEvent, VitalStatsData } from '../types';
import { resolvePeriodRange } from '../utils/events';

interface VitalStatsCardsProps {
  data: VitalStatsData;
  events: NumberedPolicyEvent[];
  showEvents: boolean;
  onOpenBirthsDetail: () => void;
  onOpenMarriagesDetail: () => void;
}

export function VitalStatsCards({
  data,
  events,
  showEvents,
  onOpenBirthsDetail,
  onOpenMarriagesDetail,
}: VitalStatsCardsProps) {
  const [bdView, setBdView] = useState<'sex' | 'net'>('sex');
  const bdRef = useRef<HTMLDivElement | null>(null);
  const mdRef = useRef<HTMLDivElement | null>(null);
  const bdChart = useRef<echarts.ECharts | null>(null);
  const mdChart = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (bdRef.current) bdChart.current = echarts.init(bdRef.current);
    if (mdRef.current) mdChart.current = echarts.init(mdRef.current);

    const ro = new ResizeObserver(() => {
      bdChart.current?.resize();
      mdChart.current?.resize();
    });
    if (bdRef.current) ro.observe(bdRef.current);
    if (mdRef.current) ro.observe(mdRef.current);

    return () => {
      ro.disconnect();
      bdChart.current?.dispose();
      mdChart.current?.dispose();
    };
  }, []);

  // Births & Deaths Chart
  useEffect(() => {
    const chart = bdChart.current;
    if (!chart || data.birthsDeaths.length === 0) return;

    const years = data.birthsDeaths.map((r) => r.year);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const markAreas: any[] = [];
    if (showEvents) {
      for (const ev of events) {
        if (ev.kind === 'period') {
          const rng = resolvePeriodRange(ev, years, 'annual');
          if (rng) {
            markAreas.push([
              { name: ev.shortLabel, xAxis: rng[0], itemStyle: { color: `${ev.color}14` }, label: { color: ev.color, fontSize: 10, fontWeight: 600 } },
              { xAxis: rng[1] },
            ]);
          }
        }
      }
    }

    const option: echarts.EChartsOption =
      bdView === 'sex'
        ? {
            animationDuration: 350,
            grid: { top: 38, right: 18, bottom: 26, left: 50 },
            legend: { top: 0, itemWidth: 11, itemHeight: 8, textStyle: { fontSize: 10.5, color: '#475569' } },
            tooltip: {
              trigger: 'axis',
              confine: true,
              backgroundColor: 'rgba(15, 23, 42, 0.94)',
              borderWidth: 0,
              textStyle: { color: '#f8fafc', fontSize: 11.5 },
            },
            xAxis: { type: 'category', data: years, axisLine: { lineStyle: { color: '#e2e8f0' } }, axisTick: { show: false }, axisLabel: { color: '#64748b', fontSize: 10.5 } },
            yAxis: {
              type: 'value',
              name: 'Persons',
              nameTextStyle: { align: 'left', color: '#475569', fontSize: 10.5, fontWeight: 600 },
              splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
              axisLabel: { color: '#64748b', fontSize: 10.5, formatter: (v: number) => `${(v / 1000).toFixed(0)}k` },
            },
            series: [
              {
                name: 'Male Births',
                type: 'bar',
                barMaxWidth: 12,
                itemStyle: { color: '#2563eb', borderRadius: [3, 3, 0, 0] },
                data: data.birthsDeaths.map((r) => r.birthsMale),
                markArea: markAreas.length ? { silent: true, data: markAreas } : undefined,
              },
              {
                name: 'Female Births',
                type: 'bar',
                barMaxWidth: 12,
                itemStyle: { color: '#ec4899', borderRadius: [3, 3, 0, 0] },
                data: data.birthsDeaths.map((r) => r.birthsFemale),
              },
              {
                name: 'Male Deaths',
                type: 'line',
                smooth: 0.2,
                symbolSize: 5,
                lineStyle: { color: '#334155', width: 2 },
                itemStyle: { color: '#334155' },
                data: data.birthsDeaths.map((r) => r.deathsMale),
              },
              {
                name: 'Female Deaths',
                type: 'line',
                smooth: 0.2,
                symbolSize: 5,
                lineStyle: { color: '#94a3b8', width: 2, type: 'dashed' },
                itemStyle: { color: '#94a3b8' },
                data: data.birthsDeaths.map((r) => r.deathsFemale),
              },
            ],
          }
        : {
            animationDuration: 350,
            grid: { top: 38, right: 48, bottom: 26, left: 50 },
            legend: { top: 0, itemWidth: 11, itemHeight: 8, textStyle: { fontSize: 10.5, color: '#475569' } },
            tooltip: {
              trigger: 'axis',
              confine: true,
              backgroundColor: 'rgba(15, 23, 42, 0.94)',
              borderWidth: 0,
              textStyle: { color: '#f8fafc', fontSize: 11.5 },
            },
            xAxis: { type: 'category', data: years, axisLine: { lineStyle: { color: '#e2e8f0' } }, axisTick: { show: false }, axisLabel: { color: '#64748b', fontSize: 10.5 } },
            yAxis: [
              {
                type: 'value',
                name: 'Persons',
                nameTextStyle: { align: 'left', color: '#475569', fontSize: 10.5, fontWeight: 600 },
                splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
                axisLabel: { color: '#64748b', fontSize: 10.5, formatter: (v: number) => `${(v / 1000).toFixed(0)}k` },
              },
              {
                type: 'value',
                name: 'Net',
                nameTextStyle: { color: '#475569', fontSize: 10.5, fontWeight: 600 },
                splitLine: { show: false },
                axisLabel: { color: '#64748b', fontSize: 10.5, formatter: (v: number) => `${(v / 1000).toFixed(0)}k` },
              },
            ],
            series: [
              {
                name: 'Total Births',
                type: 'bar',
                barMaxWidth: 14,
                itemStyle: { color: '#0f766e', borderRadius: [3, 3, 0, 0] },
                data: data.birthsDeaths.map((r) => r.birthsTotal),
                markArea: markAreas.length ? { silent: true, data: markAreas } : undefined,
              },
              {
                name: 'Total Deaths',
                type: 'bar',
                barMaxWidth: 14,
                itemStyle: { color: '#64748b', borderRadius: [3, 3, 0, 0] },
                data: data.birthsDeaths.map((r) => r.deathsTotal),
              },
              {
                name: 'Natural Balance',
                type: 'line',
                yAxisIndex: 1,
                smooth: 0.2,
                lineStyle: { color: '#e11d48', width: 2.5 },
                itemStyle: { color: '#e11d48' },
                data: data.birthsDeaths.map((r) => r.naturalBalance),
                markLine: { silent: true, symbol: ['none', 'none'], data: [{ yAxis: 0, lineStyle: { color: '#94a3b8', type: 'dotted' } }] },
              },
            ],
          };

    chart.setOption(option, true);
  }, [data.birthsDeaths, bdView, events, showEvents]);

  // Marriages vs Divorces Chart
  useEffect(() => {
    const chart = mdChart.current;
    if (!chart || data.marriagesDivorces.length === 0) return;

    const years = data.marriagesDivorces.map((r) => r.year);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const markAreas: any[] = [];
    if (showEvents) {
      for (const ev of events) {
        if (ev.kind === 'period') {
          const rng = resolvePeriodRange(ev, years, 'annual');
          if (rng) {
            markAreas.push([
              { name: ev.shortLabel, xAxis: rng[0], itemStyle: { color: `${ev.color}14` }, label: { color: ev.color, fontSize: 10, fontWeight: 600 } },
              { xAxis: rng[1] },
            ]);
          }
        }
      }
    }

    const option: echarts.EChartsOption = {
      animationDuration: 350,
      grid: { top: 38, right: 44, bottom: 26, left: 50 },
      legend: { top: 0, itemWidth: 11, itemHeight: 8, textStyle: { fontSize: 10.5, color: '#475569' } },
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: 'rgba(15, 23, 42, 0.94)',
        borderWidth: 0,
        textStyle: { color: '#f8fafc', fontSize: 11.5 },
      },
      xAxis: { type: 'category', data: years, axisLine: { lineStyle: { color: '#e2e8f0' } }, axisTick: { show: false }, axisLabel: { color: '#64748b', fontSize: 10.5 } },
      yAxis: [
        {
          type: 'value',
          name: 'Cases',
          nameTextStyle: { align: 'left', color: '#475569', fontSize: 10.5, fontWeight: 600 },
          splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
          axisLabel: { color: '#64748b', fontSize: 10.5, formatter: (v: number) => `${(v / 1000).toFixed(0)}k` },
        },
        {
          type: 'value',
          name: 'Ratio %',
          nameTextStyle: { color: '#d97706', fontSize: 10.5, fontWeight: 600 },
          splitLine: { show: false },
          axisLabel: { color: '#d97706', fontSize: 10.5, formatter: (v: number) => `${v}%` },
        },
      ],
      series: [
        {
          name: 'Marriages',
          type: 'bar',
          barMaxWidth: 14,
          itemStyle: { color: '#0f766e', borderRadius: [3, 3, 0, 0] },
          data: data.marriagesDivorces.map((r) => r.marriages),
          markArea: markAreas.length ? { silent: true, data: markAreas } : undefined,
        },
        {
          name: 'Divorces',
          type: 'bar',
          barMaxWidth: 14,
          itemStyle: { color: '#e11d48', borderRadius: [3, 3, 0, 0] },
          data: data.marriagesDivorces.map((r) => r.divorces),
        },
        {
          name: 'Divorce / Marriage %',
          type: 'line',
          yAxisIndex: 1,
          smooth: 0.2,
          lineStyle: { color: '#d97706', width: 2.25 },
          itemStyle: { color: '#d97706' },
          data: data.marriagesDivorces.map((r) => r.divorceToMarriagePct),
        },
      ],
    };

    chart.setOption(option, true);
  }, [data.marriagesDivorces, events, showEvents]);

  const latestBD = data.birthsDeaths[data.birthsDeaths.length - 1];
  const latestMD = data.marriagesDivorces[data.marriagesDivorces.length - 1];

  return (
    <>
      {/* Card 1: Registered Births & Deaths */}
      {latestBD && (
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <button
                  type="button"
                  onClick={onOpenBirthsDetail}
                  className="group/title inline-flex items-center gap-1.5 text-left font-display text-sm font-bold text-slate-900 hover:text-teal-700 sm:text-[15px]"
                >
                  <span>Registered Births &amp; Deaths by Sex</span>
                  <Info className="h-3.5 w-3.5 text-slate-400 group-hover/title:text-teal-600" />
                </button>
                <p className="mt-0.5 text-xs text-slate-500">
                  Annual Hong Kong live births, deaths &amp; natural population balance
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setBdView('sex')}
                  className={`rounded-lg px-2 py-1 ${bdView === 'sex' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                >
                  By Sex
                </button>
                <button
                  type="button"
                  onClick={() => setBdView('net')}
                  className={`rounded-lg px-2 py-1 ${bdView === 'net' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                >
                  Total &amp; Net
                </button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-teal-50/70 px-2 py-2">
                <div className="text-[10px] font-semibold text-teal-700">Births ({latestBD.year})</div>
                <div className="font-display text-sm font-extrabold text-teal-950">
                  {latestBD.birthsTotal.toLocaleString('en-US')}
                </div>
              </div>
              <div className="rounded-xl bg-slate-100/80 px-2 py-2">
                <div className="text-[10px] font-semibold text-slate-600">Deaths ({latestBD.year})</div>
                <div className="font-display text-sm font-extrabold text-slate-900">
                  {latestBD.deathsTotal.toLocaleString('en-US')}
                </div>
              </div>
              <div className="rounded-xl bg-rose-50/70 px-2 py-2">
                <div className="text-[10px] font-semibold text-rose-700">Natural Balance</div>
                <div className={`font-display text-sm font-extrabold ${latestBD.naturalBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {latestBD.naturalBalance >= 0 ? '+' : ''}
                  {latestBD.naturalBalance.toLocaleString('en-US')}
                </div>
              </div>
            </div>

            <div ref={bdRef} className="mt-3 h-[240px] w-full sm:h-[260px]" />
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-slate-400" />
              <strong className="text-slate-600">{data.origin}</strong> • C&amp;SD Table 115-01011
            </span>
            <span className="font-mono text-slate-600">Latest: {latestBD.year}</span>
          </div>
        </article>
      )}

      {/* Card 2: Marriages vs Divorces */}
      {latestMD && (
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
          <div>
            <button
              type="button"
              onClick={onOpenMarriagesDetail}
              className="group/title inline-flex items-center gap-1.5 text-left font-display text-sm font-bold text-slate-900 hover:text-teal-700 sm:text-[15px]"
            >
              <span>Registered Marriages vs. Divorces</span>
              <Info className="h-3.5 w-3.5 text-slate-400 group-hover/title:text-teal-600" />
            </button>
            <p className="mt-0.5 text-xs text-slate-500">
              Household formation barometer &amp; divorce-to-marriage ratio (%)
            </p>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-teal-50/70 px-2 py-2">
                <div className="text-[10px] font-semibold text-teal-700">Marriages ({latestMD.year})</div>
                <div className="font-display text-sm font-extrabold text-teal-950">
                  {latestMD.marriages.toLocaleString('en-US')}
                </div>
              </div>
              <div className="rounded-xl bg-rose-50/70 px-2 py-2">
                <div className="text-[10px] font-semibold text-rose-700">Divorces ({latestMD.year})</div>
                <div className="font-display text-sm font-extrabold text-rose-950">
                  {latestMD.divorces.toLocaleString('en-US')}
                </div>
              </div>
              <div className="rounded-xl bg-amber-50/80 px-2 py-2">
                <div className="text-[10px] font-semibold text-amber-800">Divorce Ratio</div>
                <div className="font-display text-sm font-extrabold text-amber-950">
                  {latestMD.divorceToMarriagePct.toFixed(1)}%
                </div>
              </div>
            </div>

            <div ref={mdRef} className="mt-3 h-[240px] w-full sm:h-[260px]" />
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Database className="h-3.5 w-3.5 text-slate-400" />
              <strong className="text-slate-600">{data.origin}</strong> • C&amp;SD Tables 115-01011 &amp; 115-92001
            </span>
            <span className="font-mono text-slate-600">Latest: {latestMD.year}</span>
          </div>
        </article>
      )}
    </>
  );
}
