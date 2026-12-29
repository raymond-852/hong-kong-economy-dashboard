import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts';
import { Database, Flag, Info, Maximize2 } from 'lucide-react';
import type { NumberedPolicyEvent, VitalBirthDeathRow, VitalMarriageDivorceRow, VitalStatsData } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { formatEventDateLabel, resolvePeriodRange } from '../utils/events';
import { downloadChartPng, downloadCsv } from '../utils/export';
import { ChartModalShell } from './ChartModalShell';

function buildBirthsDeathsOption(params: {
  rows: VitalBirthDeathRow[];
  bdView: 'sex' | 'net';
  events: NumberedPolicyEvent[];
  showEvents: boolean;
  enableDataZoom: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { rows, bdView, events, showEvents, enableDataZoom, isZh } = params;
  const years = rows.map((r) => r.year);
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

  const dataZoom = enableDataZoom
    ? [
        { type: 'inside' as const, xAxisIndex: 0 },
        {
          type: 'slider' as const,
          xAxisIndex: 0,
          bottom: 6,
          height: 22,
          borderColor: '#e2e8f0',
          backgroundColor: '#f8fafc',
          fillerColor: 'rgba(15, 118, 110, 0.14)',
          handleStyle: { color: '#0f766e', borderColor: '#0f766e' },
        },
      ]
    : undefined;

  if (bdView === 'sex') {
    return {
      animationDuration: 350,
      grid: { top: 38, right: 20, bottom: enableDataZoom ? 62 : 26, left: 52 },
      legend: { top: 0, itemWidth: 11, itemHeight: 8, textStyle: { fontSize: 10.5, color: '#475569' } },
      dataZoom,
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
        name: isZh ? '人數' : 'Persons',
        nameTextStyle: { align: 'left', color: '#475569', fontSize: 10.5, fontWeight: 600 },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: { color: '#64748b', fontSize: 10.5, formatter: (v: number) => `${(v / 1000).toFixed(0)}k` },
      },
      series: [
        {
          name: isZh ? '男嬰出生' : 'Male Births',
          type: 'bar',
          barMaxWidth: enableDataZoom ? 22 : 12,
          itemStyle: { color: '#2563eb', borderRadius: [3, 3, 0, 0] },
          data: rows.map((r) => r.birthsMale),
          markArea: markAreas.length ? { silent: true, data: markAreas } : undefined,
        },
        {
          name: isZh ? '女嬰出生' : 'Female Births',
          type: 'bar',
          barMaxWidth: enableDataZoom ? 22 : 12,
          itemStyle: { color: '#ec4899', borderRadius: [3, 3, 0, 0] },
          data: rows.map((r) => r.birthsFemale),
        },
        {
          name: isZh ? '男性死亡' : 'Male Deaths',
          type: 'line',
          smooth: 0.2,
          symbolSize: 5,
          lineStyle: { color: '#334155', width: 2.25 },
          itemStyle: { color: '#334155' },
          data: rows.map((r) => r.deathsMale),
        },
        {
          name: isZh ? '女性死亡' : 'Female Deaths',
          type: 'line',
          smooth: 0.2,
          symbolSize: 5,
          lineStyle: { color: '#f59e0b', width: 2.25, type: 'dashed' },
          itemStyle: { color: '#f59e0b' },
          data: rows.map((r) => r.deathsFemale),
        },
      ],
    };
  }

  return {
    animationDuration: 350,
    grid: { top: 38, right: 50, bottom: enableDataZoom ? 62 : 26, left: 52 },
    legend: { top: 0, itemWidth: 11, itemHeight: 8, textStyle: { fontSize: 10.5, color: '#475569' } },
    dataZoom,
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
        name: isZh ? '人數' : 'Persons',
        nameTextStyle: { align: 'left', color: '#475569', fontSize: 10.5, fontWeight: 600 },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: { color: '#64748b', fontSize: 10.5, formatter: (v: number) => `${(v / 1000).toFixed(0)}k` },
      },
      {
        type: 'value',
        name: isZh ? '淨變動' : 'Net',
        nameTextStyle: { color: '#475569', fontSize: 10.5, fontWeight: 600 },
        splitLine: { show: false },
        axisLabel: { color: '#64748b', fontSize: 10.5, formatter: (v: number) => `${(v / 1000).toFixed(0)}k` },
      },
    ],
    series: [
      {
        name: isZh ? '總出生人數' : 'Total Births',
        type: 'bar',
        barMaxWidth: enableDataZoom ? 24 : 14,
        itemStyle: { color: '#0f766e', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => r.birthsTotal),
        markArea: markAreas.length ? { silent: true, data: markAreas } : undefined,
      },
      {
        name: isZh ? '總死亡人數' : 'Total Deaths',
        type: 'bar',
        barMaxWidth: enableDataZoom ? 24 : 14,
        itemStyle: { color: '#64748b', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => r.deathsTotal),
      },
      {
        name: isZh ? '人口自然增長' : 'Natural Balance',
        type: 'line',
        yAxisIndex: 1,
        smooth: 0.2,
        lineStyle: { color: '#e11d48', width: 2.5 },
        itemStyle: { color: '#e11d48' },
        data: rows.map((r) => r.naturalBalance),
        markLine: { silent: true, symbol: ['none', 'none'], data: [{ yAxis: 0, lineStyle: { color: '#94a3b8', type: 'dotted' } }] },
      },
    ],
  };
}

function buildMarriagesOption(params: {
  rows: VitalMarriageDivorceRow[];
  events: NumberedPolicyEvent[];
  showEvents: boolean;
  enableDataZoom: boolean;
  isZh: boolean;
}): echarts.EChartsOption {
  const { rows, events, showEvents, enableDataZoom, isZh } = params;
  const years = rows.map((r) => r.year);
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

  return {
    animationDuration: 350,
    grid: { top: 38, right: 48, bottom: enableDataZoom ? 62 : 26, left: 52 },
    legend: { top: 0, itemWidth: 11, itemHeight: 8, textStyle: { fontSize: 10.5, color: '#475569' } },
    dataZoom: enableDataZoom
      ? [
          { type: 'inside', xAxisIndex: 0 },
          {
            type: 'slider',
            xAxisIndex: 0,
            bottom: 6,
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
      borderWidth: 0,
      textStyle: { color: '#f8fafc', fontSize: 11.5 },
    },
    xAxis: { type: 'category', data: years, axisLine: { lineStyle: { color: '#e2e8f0' } }, axisTick: { show: false }, axisLabel: { color: '#64748b', fontSize: 10.5 } },
    yAxis: [
      {
        type: 'value',
        name: isZh ? '宗數' : 'Cases',
        nameTextStyle: { align: 'left', color: '#475569', fontSize: 10.5, fontWeight: 600 },
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: { color: '#64748b', fontSize: 10.5, formatter: (v: number) => `${(v / 1000).toFixed(0)}k` },
      },
      {
        type: 'value',
        name: isZh ? '比率 %' : 'Ratio %',
        nameTextStyle: { color: '#d97706', fontSize: 10.5, fontWeight: 600 },
        splitLine: { show: false },
        axisLabel: { color: '#d97706', fontSize: 10.5, formatter: (v: number) => `${v}%` },
      },
    ],
    series: [
      {
        name: isZh ? '結婚宗數' : 'Marriages',
        type: 'bar',
        barMaxWidth: enableDataZoom ? 24 : 14,
        itemStyle: { color: '#0f766e', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => r.marriages),
        markArea: markAreas.length ? { silent: true, data: markAreas } : undefined,
      },
      {
        name: isZh ? '離婚宗數' : 'Divorces',
        type: 'bar',
        barMaxWidth: enableDataZoom ? 24 : 14,
        itemStyle: { color: '#e11d48', borderRadius: [3, 3, 0, 0] },
        data: rows.map((r) => r.divorces),
      },
      {
        name: isZh ? '離婚／結婚比率 (%)' : 'Divorce / Marriage %',
        type: 'line',
        yAxisIndex: 1,
        smooth: 0.2,
        lineStyle: { color: '#d97706', width: 2.5 },
        itemStyle: { color: '#d97706' },
        data: rows.map((r) => r.divorceToMarriagePct),
      },
    ],
  };
}

interface VitalStatsCardsProps {
  data: VitalStatsData;
  events: NumberedPolicyEvent[];
  showEvents: boolean;
  onOpenBirthsDetail: () => void;
  onOpenMarriagesDetail: () => void;
  onOpenEvent?: (ev: NumberedPolicyEvent) => void;
}

export function VitalStatsCards({
  data,
  events,
  showEvents,
  onOpenBirthsDetail,
  onOpenMarriagesDetail,
  onOpenEvent,
}: VitalStatsCardsProps) {
  const { lang, isZh, t, localizeOrigin } = useI18n();
  const [bdView, setBdView] = useState<'sex' | 'net'>('sex');
  const [expandedKind, setExpandedKind] = useState<'births' | 'marriages' | null>(null);
  const [modalBdView, setModalBdView] = useState<'sex' | 'net'>('sex');
  const [modalShowEvents, setModalShowEvents] = useState<boolean>(showEvents);

  const bdRef = useRef<HTMLDivElement | null>(null);
  const mdRef = useRef<HTMLDivElement | null>(null);
  const bdChart = useRef<echarts.ECharts | null>(null);
  const mdChart = useRef<echarts.ECharts | null>(null);

  const modalRef = useRef<HTMLDivElement | null>(null);
  const modalChart = useRef<echarts.ECharts | null>(null);

  const openExpand = (kind: 'births' | 'marriages') => {
    setModalBdView(bdView);
    setModalShowEvents(showEvents);
    setExpandedKind(kind);
  };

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

  useEffect(() => {
    if (!bdChart.current || data.birthsDeaths.length === 0) return;
    bdChart.current.setOption(
      buildBirthsDeathsOption({
        rows: data.birthsDeaths,
        bdView,
        events,
        showEvents,
        enableDataZoom: false,
        isZh,
      }),
      true
    );
  }, [data.birthsDeaths, bdView, events, showEvents, isZh]);

  useEffect(() => {
    if (!mdChart.current || data.marriagesDivorces.length === 0) return;
    mdChart.current.setOption(
      buildMarriagesOption({
        rows: data.marriagesDivorces,
        events,
        showEvents,
        enableDataZoom: false,
        isZh,
      }),
      true
    );
  }, [data.marriagesDivorces, events, showEvents, isZh]);

  useEffect(() => {
    if (!expandedKind) return;
    const el = modalRef.current;
    if (!el) return;
    const chart = echarts.init(el);
    modalChart.current = chart;

    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(el);

    return () => {
      ro.disconnect();
      chart.dispose();
      modalChart.current = null;
    };
  }, [expandedKind]);

  useEffect(() => {
    if (!expandedKind || !modalChart.current) return;
    if (expandedKind === 'births') {
      modalChart.current.setOption(
        buildBirthsDeathsOption({
          rows: data.birthsDeaths,
          bdView: modalBdView,
          events,
          showEvents: modalShowEvents,
          enableDataZoom: true,
          isZh,
        }),
        true
      );
    } else {
      modalChart.current.setOption(
        buildMarriagesOption({
          rows: data.marriagesDivorces,
          events,
          showEvents: modalShowEvents,
          enableDataZoom: true,
          isZh,
        }),
        true
      );
    }
  }, [expandedKind, data.birthsDeaths, data.marriagesDivorces, modalBdView, events, modalShowEvents, isZh]);

  const handleDownloadCsv = () => {
    if (expandedKind === 'births') {
      downloadCsv(
        ['year', 'births_male', 'births_female', 'births_total', 'deaths_male', 'deaths_female', 'deaths_total', 'natural_balance'],
        data.birthsDeaths.map((r) => [
          r.year,
          r.birthsMale,
          r.birthsFemale,
          r.birthsTotal,
          r.deathsMale,
          r.deathsFemale,
          r.deathsTotal,
          r.naturalBalance,
        ]),
        'hong-kong-births-deaths'
      );
    } else if (expandedKind === 'marriages') {
      downloadCsv(
        ['year', 'marriages', 'divorces', 'divorce_to_marriage_pct'],
        data.marriagesDivorces.map((r) => [r.year, r.marriages, r.divorces, r.divorceToMarriagePct]),
        'hong-kong-marriages-divorces'
      );
    }
  };

  const latestBD = data.birthsDeaths[data.birthsDeaths.length - 1];
  const latestMD = data.marriagesDivorces[data.marriagesDivorces.length - 1];

  return (
    <>
      {/* Card 1: Registered Births & Deaths */}
      {latestBD && (
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={onOpenBirthsDetail}
                  className="group/title inline-flex items-center gap-1.5 text-left font-display text-sm font-bold text-slate-900 hover:text-teal-700 sm:text-[15px]"
                >
                  <span>{isZh ? '按性別劃分註冊出生與死亡人數' : 'Registered Births & Deaths by Sex'}</span>
                  <Info className="h-3.5 w-3.5 text-slate-400 group-hover/title:text-teal-600" />
                </button>
                <p className="mt-0.5 text-xs text-slate-500">
                  {isZh
                    ? '香港年度活產嬰兒、死亡人數及人口自然增長'
                    : 'Annual Hong Kong live births, deaths & natural population balance'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setBdView('sex')}
                    className={`rounded-lg px-2 py-1 ${bdView === 'sex' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                  >
                    {isZh ? '按性別' : 'By Sex'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBdView('net')}
                    className={`rounded-lg px-2 py-1 ${bdView === 'net' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                  >
                    {isZh ? '總計與淨增長' : 'Total & Net'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => openExpand('births')}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-500 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                  aria-label={t('enlargeChart')}
                  title={t('enlargeChart')}
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-teal-50/70 px-2 py-2">
                <div className="text-[10px] font-semibold text-teal-700">
                  {isZh ? `出生 (${latestBD.year})` : `Births (${latestBD.year})`}
                </div>
                <div className="font-display text-sm font-extrabold text-teal-950">
                  {latestBD.birthsTotal.toLocaleString('en-US')}
                </div>
              </div>
              <div className="rounded-xl bg-slate-100/80 px-2 py-2">
                <div className="text-[10px] font-semibold text-slate-600">
                  {isZh ? `死亡 (${latestBD.year})` : `Deaths (${latestBD.year})`}
                </div>
                <div className="font-display text-sm font-extrabold text-slate-900">
                  {latestBD.deathsTotal.toLocaleString('en-US')}
                </div>
              </div>
              <div className="rounded-xl bg-rose-50/70 px-2 py-2">
                <div className="text-[10px] font-semibold text-rose-700">
                  {isZh ? '人口自然增長' : 'Natural Balance'}
                </div>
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
              <strong className="text-slate-600">{localizeOrigin(data.origin)}</strong> •{' '}
              {isZh ? '政府統計處表 115-01011' : 'C&SD Table 115-01011'}
            </span>
            <span className="font-mono text-slate-600">
              {t('latestLabel')}: {latestBD.year}
            </span>
          </div>
        </article>
      )}

      {/* Card 2: Marriages vs Divorces */}
      {latestMD && (
        <article className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={onOpenMarriagesDetail}
                  className="group/title inline-flex items-center gap-1.5 text-left font-display text-sm font-bold text-slate-900 hover:text-teal-700 sm:text-[15px]"
                >
                  <span>{isZh ? '註冊結婚與離婚宗數' : 'Registered Marriages vs. Divorces'}</span>
                  <Info className="h-3.5 w-3.5 text-slate-400 group-hover/title:text-teal-600" />
                </button>
                <p className="mt-0.5 text-xs text-slate-500">
                  {isZh
                    ? '家庭組成晴雨表及離婚／結婚比率（%）'
                    : 'Household formation barometer & divorce-to-marriage ratio (%)'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openExpand('marriages')}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-500 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
                aria-label={t('enlargeChart')}
                title={t('enlargeChart')}
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-teal-50/70 px-2 py-2">
                <div className="text-[10px] font-semibold text-teal-700">
                  {isZh ? `結婚 (${latestMD.year})` : `Marriages (${latestMD.year})`}
                </div>
                <div className="font-display text-sm font-extrabold text-teal-950">
                  {latestMD.marriages.toLocaleString('en-US')}
                </div>
              </div>
              <div className="rounded-xl bg-rose-50/70 px-2 py-2">
                <div className="text-[10px] font-semibold text-rose-700">
                  {isZh ? `離婚 (${latestMD.year})` : `Divorces (${latestMD.year})`}
                </div>
                <div className="font-display text-sm font-extrabold text-rose-950">
                  {latestMD.divorces.toLocaleString('en-US')}
                </div>
              </div>
              <div className="rounded-xl bg-amber-50/80 px-2 py-2">
                <div className="text-[10px] font-semibold text-amber-800">
                  {isZh ? '離婚比率' : 'Divorce Ratio'}
                </div>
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
              <strong className="text-slate-600">{localizeOrigin(data.origin)}</strong> •{' '}
              {isZh ? '政府統計處表 115-01011 及 115-92001' : 'C&SD Tables 115-01011 & 115-92001'}
            </span>
            <span className="font-mono text-slate-600">
              {t('latestLabel')}: {latestMD.year}
            </span>
          </div>
        </article>
      )}

      {/* Enlarged Vital Stats Modal */}
      <ChartModalShell
        open={expandedKind !== null}
        title={
          expandedKind === 'births'
            ? isZh
              ? '按性別劃分註冊出生與死亡人數'
              : 'Registered Births & Deaths by Sex'
            : isZh
              ? '註冊結婚與離婚宗數'
              : 'Registered Marriages vs. Divorces'
        }
        subtitle={
          expandedKind === 'births'
            ? isZh
              ? '香港年度活產嬰兒、死亡人數及人口自然增長（政府統計處表 115-01011）'
              : 'Annual Hong Kong live births, deaths & natural population balance (C&SD Table 115-01011)'
            : isZh
              ? '年度家庭組成及離婚／結婚比率（政府統計處表 115-01011 及 115-92001）'
              : 'Annual household formation & divorce-to-marriage ratio (C&SD Tables 115-01011 & 115-92001)'
        }
        onClose={() => setExpandedKind(null)}
        onOpenMethodology={expandedKind === 'births' ? onOpenBirthsDetail : onOpenMarriagesDetail}
        onDownloadPng={() =>
          downloadChartPng(
            modalChart.current,
            expandedKind === 'births' ? 'births-deaths' : 'marriages-divorces'
          )
        }
        onDownloadCsv={handleDownloadCsv}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50/90 p-3 ring-1 ring-inset ring-slate-200/70">
          {expandedKind === 'births' ? (
            <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setModalBdView('sex')}
                className={`rounded-lg px-2.5 py-1 ${modalBdView === 'sex' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
              >
                {isZh ? '按性別' : 'By Sex'}
              </button>
              <button
                type="button"
                onClick={() => setModalBdView('net')}
                className={`rounded-lg px-2.5 py-1 ${modalBdView === 'net' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
              >
                {isZh ? '總計與自然增長' : 'Total & Net Balance'}
              </button>
            </div>
          ) : (
            <span className="text-xs font-semibold text-slate-600">
              {isZh ? '年度民事登記數列（2010 年至今）' : 'Annual Civil Registry Series (2010–Latest)'}
            </span>
          )}

          {events.length > 0 && (
            <button
              type="button"
              onClick={() => setModalShowEvents((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                modalShowEvents
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              <span>{modalShowEvents ? t('eventsOn') : t('eventsOff')}</span>
            </button>
          )}
        </div>

        {modalShowEvents && events.length > 0 && onOpenEvent && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {events.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => onOpenEvent(ev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/80 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-white"
              >
                <span
                  className="inline-flex h-4 min-w-[18px] items-center justify-center rounded-md px-1 text-[10px] font-bold text-white"
                  style={{ backgroundColor: ev.color }}
                >
                  #{ev.badgeIndex}
                </span>
                <span className="text-slate-900">{ev.shortLabel}</span>
                <span className="text-[10px] font-normal text-slate-400">
                  ({formatEventDateLabel(ev, lang)})
                </span>
              </button>
            ))}
          </div>
        )}

        <div ref={modalRef} className="mt-3 h-[46vh] min-h-[340px] w-full sm:h-[54vh]" />
      </ChartModalShell>
    </>
  );
}
