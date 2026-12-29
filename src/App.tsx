import { useEffect, useMemo, useState } from 'react';
import { Activity, Database, Flag, History, Info, LayoutGrid } from 'lucide-react';
import type {
  DashboardPayload,
  FdhFilterMode,
  IndicatorDetail,
  NumberedPolicyEvent,
  PolicyEventsPayload,
  Timeframe,
  ViewMode,
} from './types';
import {
  FNB_ESTABLISHMENTS_DETAIL,
  getIndicatorDetail,
  POPULATION_FDH_DETAIL,
  POPULATION_PROJECTION_DETAIL,
  POPULATION_PYRAMID_DETAIL,
  TOURISM_PORTS_DETAIL,
  VITAL_BIRTHS_DETAIL,
  VITAL_MARRIAGES_DETAIL,
  WAGE_GENDER_AGE_DETAIL,
  WAGE_HOUSEHOLD_DETAIL,
  WAGE_INDUSTRY_COMPARE_DETAIL,
  WAGE_OCCUPATION_DETAIL,
  WORKFORCE_EXCL_FDH_DETAIL,
} from './data/indicatorDetails';
import { formatEventDateLabel, getEventsForIndustry } from './utils/events';
import { getStatusStyles } from './utils/format';
import { ChartDetailModal } from './components/ChartDetailModal';
import { DataPipelineModal } from './components/DataPipelineModal';
import { EventDetailModal } from './components/EventDetailModal';
import { FnbEstablishmentsCard } from './components/FnbEstablishmentsCard';
import { IndustryIcon } from './components/IndustryIcon';
import { PopulationFdhCard } from './components/PopulationFdhCard';
import { PopulationProjectionCard } from './components/PopulationProjectionCard';
import { PopulationPyramidCard } from './components/PopulationPyramidCard';
import { ScoreBreakdownModal, type ScoreModalTarget } from './components/ScoreBreakdownModal';
import { ScorecardGrid } from './components/ScorecardGrid';
import { SectorComparisonChart } from './components/SectorComparisonChart';
import { SeriesChartCard } from './components/SeriesChartCard';
import { TourismPortsCard } from './components/TourismPortsCard';
import { UpdateLogView } from './components/UpdateLogView';
import { VitalStatsCards } from './components/VitalStatsCards';
import { WageGenderAgeCard } from './components/WageGenderAgeCard';
import { WageHouseholdCard } from './components/WageHouseholdCard';
import { WageIndustryCompareCard } from './components/WageIndustryCompareCard';
import { WageOccupationCard } from './components/WageOccupationCard';
import { WorkforceExclFdhCard } from './components/WorkforceExclFdhCard';

const TIMEFRAMES: Timeframe[] = ['1Y', '3Y', '5Y', 'ALL'];

export default function App() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [eventsPayload, setEventsPayload] = useState<PolicyEventsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<string>('overview');
  const [timeframe, setTimeframe] = useState<Timeframe>('5Y');
  const [viewMode, setViewMode] = useState<ViewMode>('value');
  const [showEvents, setShowEvents] = useState<boolean>(true);
  const [wageFdhMode, setWageFdhMode] = useState<FdhFilterMode>('excl');

  const [pipelineOpen, setPipelineOpen] = useState<boolean>(false);
  const [activeDetail, setActiveDetail] = useState<IndicatorDetail | null>(null);
  const [activeEvent, setActiveEvent] = useState<NumberedPolicyEvent | null>(null);
  const [scoreModalTarget, setScoreModalTarget] = useState<ScoreModalTarget>(null);
  const [highlightedSeriesId, setHighlightedSeriesId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('./data/dashboard.json').then((r) => {
        if (!r.ok) throw new Error(`Failed to load dashboard.json (${r.status})`);
        return r.json() as Promise<DashboardPayload>;
      }),
      fetch('./data/events.json').then((r) => {
        if (!r.ok) throw new Error(`Failed to load events.json (${r.status})`);
        return r.json() as Promise<PolicyEventsPayload>;
      }),
    ])
      .then(([dash, ev]) => {
        if (!cancelled) {
          setData(dash);
          setEventsPayload(ev);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const scorecardByIndustry = useMemo(() => {
    const map = new Map<string, DashboardPayload['scorecards'][number]>();
    data?.scorecards.forEach((sc) => map.set(sc.industryId, sc));
    return map;
  }, [data]);

  const activeIndustry = useMemo(
    () => data?.industries.find((ind) => ind.id === activeTab) ?? null,
    [data, activeTab]
  );

  const activeScorecard = activeIndustry ? scorecardByIndustry.get(activeIndustry.id) ?? null : null;

  const activeSeries = useMemo(
    () => (data && activeIndustry ? data.series.filter((s) => s.industry === activeIndustry.id) : []),
    [data, activeIndustry]
  );

  const activeEvents = useMemo(
    () => (eventsPayload && activeIndustry ? getEventsForIndustry(eventsPayload.events, activeIndustry.id) : []),
    [eventsPayload, activeIndustry]
  );

  const handleSelectTab = (tabId: string) => {
    setActiveTab(tabId);
    setHighlightedSeriesId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleJumpToSeries = (industryId: string, seriesId: string) => {
    setActiveTab(industryId);
    setHighlightedSeriesId(seriesId);
    window.setTimeout(() => {
      const el = document.getElementById(`series-card-${seriesId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
    window.setTimeout(() => {
      setHighlightedSeriesId((curr) => (curr === seriesId ? null : curr));
    }, 2600);
  };

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs">
          <h1 className="font-display text-lg font-extrabold text-rose-700">Unable to load dashboard data</h1>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
          <span className="h-3 w-3 animate-ping rounded-full bg-blue-600" />
          <span className="text-sm font-semibold text-slate-700">Loading Hong Kong Economy Pulse…</span>
        </div>
      </div>
    );
  }

  const overallStyles = getStatusStyles(data.meta.overallStatus);
  const overallScoreStr = `${data.meta.overallScore >= 0 ? '+' : ''}${data.meta.overallScore.toFixed(1)}`;
  const latestUpdateCount =
    data.updateLog && data.updateLog.length > 0
      ? data.updateLog[0].updatesCount
      : data.meta.newDataUpdates.length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Sticky Header & Dynamic Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-3.5 sm:px-6 lg:px-8">
          {/* Top Brand Row */}
          <div className="flex items-center justify-between gap-3 py-3">
            <button
              type="button"
              onClick={() => handleSelectTab('overview')}
              className="flex items-center gap-3 text-left"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-xs sm:h-10 sm:w-10">
                <Activity className="h-5 w-5" />
              </span>
              <div>
                <h1 className="font-display text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                  Hong Kong Economy Pulse
                </h1>
                <p className="hidden text-xs text-slate-500 sm:block">
                  Corporate Business Prospects across {data.meta.totalIndustries} Major Sectors
                </p>
              </div>
            </button>

            <div className="flex items-center gap-2.5">
              <span
                className={`hidden items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold md:inline-flex ${overallStyles.pill}`}
              >
                <span className={`h-2 w-2 rounded-full ${overallStyles.dot}`} />
                Overall: {data.meta.overallStatus} ({overallScoreStr})
              </span>

              <button
                type="button"
                onClick={() => setPipelineOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
              >
                <Database className="h-3.5 w-3.5 text-blue-600" />
                <span>Data Pipeline</span>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                  {data.meta.totalSeries}
                </span>
              </button>
            </div>
          </div>

          {/* Navigation Tab Bar: touch-scrollable on mobile/tablet, wrapping cleanly on desktop */}
          <nav
            aria-label="Economy Sectors"
            className="no-scrollbar -mx-3.5 flex items-center gap-1.5 overflow-x-auto px-3.5 pb-3 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0"
          >
            <button
              type="button"
              onClick={() => handleSelectTab('overview')}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'overview'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Overview</span>
            </button>

            {data.industries.map((ind) => {
              const isActive = activeTab === ind.id;
              const sc = scorecardByIndustry.get(ind.id);
              const dotClass = sc ? getStatusStyles(sc.status).dot : 'bg-slate-400';

              return (
                <button
                  key={ind.id}
                  type="button"
                  onClick={() => handleSelectTab(ind.id)}
                  style={isActive ? { backgroundColor: ind.accent } : undefined}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    isActive
                      ? 'text-white shadow-xs'
                      : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  <IndustryIcon name={ind.icon} className="h-3.5 w-3.5" />
                  <span>{ind.shortName}</span>
                  {!isActive && <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => handleSelectTab('update_log')}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'update_log'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>Update Log</span>
              {latestUpdateCount > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold ${
                    activeTab === 'update_log'
                      ? 'bg-white/20 text-white'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {latestUpdateCount}
                </span>
              )}
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-7 lg:px-8">
        {activeTab === 'overview' ? (
          <div className="space-y-6">
            {/* Executive Summary Hero Banner */}
            <section className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 p-5 text-white shadow-sm sm:p-7">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                <div className="max-w-2xl">
                  <button
                    type="button"
                    onClick={() => setScoreModalTarget({ kind: 'overall' })}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-blue-100 ring-1 ring-inset ring-white/15 transition hover:bg-white/20"
                    title="View Overall Outlook score formula & weights"
                  >
                    <span className={`h-2 w-2 rounded-full ${overallStyles.dot}`} />
                    <span>
                      Hong Kong Corporate Outlook: {data.meta.overallStatus} ({overallScoreStr})
                    </span>
                    <Info className="h-3.5 w-3.5 text-blue-200/80" />
                  </button>
                  <h2 className="mt-3 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                    Hong Kong Economy &amp; Industry Prospects
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
                    Tracking {data.meta.totalSeries} official &amp; market indicators across Macro, Global Economy Impact, Banking &amp; Markets, Insurance, Trade &amp; Logistics, IT/AI Hardware, Property, Retail, Tourism, Food &amp; Beverage, Personal Debt, Population, and Wages &amp; Income — powered directly by C&amp;SD, HKMA, RVD, ImmD, BIS, US Treasury, IMF, and HKEX feeds.
                  </p>
                </div>

                {/* 3 Translucent Status Count Tiles */}
                <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:w-[340px]">
                  <div className="rounded-xl bg-emerald-500/15 p-3 text-center ring-1 ring-inset ring-emerald-400/25">
                    <div className="font-display text-2xl font-extrabold text-emerald-300">
                      {data.meta.statusCounts.expanding}
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold text-emerald-100">Expanding</div>
                  </div>
                  <div className="rounded-xl bg-amber-500/15 p-3 text-center ring-1 ring-inset ring-amber-400/25">
                    <div className="font-display text-2xl font-extrabold text-amber-300">
                      {data.meta.statusCounts.stable}
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold text-amber-100">Stable</div>
                  </div>
                  <div className="rounded-xl bg-rose-500/15 p-3 text-center ring-1 ring-inset ring-rose-400/25">
                    <div className="font-display text-2xl font-extrabold text-rose-300">
                      {data.meta.statusCounts.contracting}
                    </div>
                    <div className="mt-0.5 text-[11px] font-semibold text-rose-100">Contracting</div>
                  </div>
                </div>
              </div>
            </section>

            {/* Sector Scorecard Grid */}
            <ScorecardGrid
              scorecards={data.scorecards}
              onSelectIndustry={handleSelectTab}
              onOpenScoreBreakdown={(sc) => setScoreModalTarget({ kind: 'sector', scorecard: sc })}
            />

            {/* Cross-Sector Momentum Bar Chart */}
            <SectorComparisonChart
              scorecards={data.scorecards}
              series={data.series}
              onSelectIndustry={handleSelectTab}
              onOpenMethodology={() => setScoreModalTarget({ kind: 'overall' })}
            />
          </div>
        ) : activeTab === 'update_log' ? (
          <UpdateLogView data={data} onJumpToSeries={handleJumpToSeries} />
        ) : activeIndustry ? (
          <div className="space-y-5">
            {/* Sector Header Banner & Controls */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                <div className="flex items-start gap-3.5">
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-xs sm:h-12 sm:w-12"
                    style={{ backgroundColor: activeIndustry.accent }}
                  >
                    <IndustryIcon name={activeIndustry.icon} className="h-5 w-5 sm:h-6 sm:w-6" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-xl font-extrabold text-slate-900 sm:text-2xl">
                        {activeIndustry.name}
                      </h2>
                      {activeScorecard && (
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            getStatusStyles(activeScorecard.status).pill
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              getStatusStyles(activeScorecard.status).dot
                            }`}
                          />
                          {activeScorecard.status} (
                          {activeScorecard.prospectScore >= 0 ? '+' : ''}
                          {activeScorecard.prospectScore.toFixed(1)})
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                      {activeIndustry.description}
                    </p>
                  </div>
                </div>

                {activeScorecard && (
                  <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700 ring-1 ring-inset ring-slate-200/70 lg:max-w-sm">
                    <span className="font-bold text-slate-900">Prospect Takeaway: </span>
                    {activeScorecard.takeaway}
                  </div>
                )}
              </div>

              {/* Controls Row */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Range Segmented Control */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Range
                    </span>
                    <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                      {TIMEFRAMES.map((tf) => (
                        <button
                          key={tf}
                          type="button"
                          onClick={() => setTimeframe(tf)}
                          className={`rounded-lg px-2.5 py-1 transition ${
                            timeframe === tf
                              ? 'bg-white text-slate-900 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {tf === 'ALL' ? 'All' : tf}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* View Segmented Control */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      View
                    </span>
                    <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                      {(
                        [
                          { id: 'value', full: 'Actual Level', short: 'Level' },
                          { id: 'yoy', full: 'YoY % Change', short: 'YoY %' },
                          { id: 'pop', full: 'MoM / QoQ %', short: 'MoM/QoQ' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setViewMode(opt.id)}
                          className={`rounded-lg px-2.5 py-1 transition ${
                            viewMode === opt.id
                              ? 'bg-white text-slate-900 shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <span className="hidden sm:inline">{opt.full}</span>
                          <span className="sm:hidden">{opt.short}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  {/* Global FDH Filter on Wages & Income Tab */}
                  {activeIndustry.id === 'wages_income' && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        FDH Filter
                      </span>
                      <div className="inline-flex rounded-xl bg-emerald-50 p-1 text-xs font-semibold ring-1 ring-inset ring-emerald-200/80">
                        {(
                          [
                            { id: 'excl', label: 'Excl. FDH' },
                            { id: 'incl', label: 'Incl. FDH' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setWageFdhMode(opt.id)}
                            className={`rounded-lg px-2.5 py-1 transition ${
                              wageFdhMode === opt.id
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'text-emerald-800 hover:bg-emerald-100/70'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Events Toggle Button */}
                {activeEvents.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowEvents((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      showEvents
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span>Events: {showEvents ? 'ON' : 'OFF'}</span>
                  </button>
                )}
              </div>

              {/* Highlighted Policies & Events Strip */}
              {showEvents && activeEvents.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Flag className="h-3 w-3 text-amber-500" />
                    <span>Highlighted Policies &amp; Events (Tap for Business Impact)</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {activeEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setActiveEvent(ev)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/80 px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-white hover:shadow-2xs"
                      >
                        <span
                          className="inline-flex h-4 min-w-[18px] items-center justify-center rounded-md px-1 text-[10px] font-bold text-white"
                          style={{ backgroundColor: ev.color }}
                        >
                          #{ev.badgeIndex}
                        </span>
                        <span className="text-slate-900">{ev.shortLabel}</span>
                        <span className="text-[10px] font-normal text-slate-400">
                          ({formatEventDateLabel(ev)})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Metric Cards Grid */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {activeIndustry.id === 'tourism' && data.tourismPorts && (
                <TourismPortsCard
                  data={data.tourismPorts}
                  timeframe={timeframe}
                  onOpenDetail={() => setActiveDetail(TOURISM_PORTS_DETAIL)}
                />
              )}

              {activeIndustry.id === 'fnb' && data.fnbEstablishments && (
                <FnbEstablishmentsCard
                  data={data.fnbEstablishments}
                  onOpenDetail={() => setActiveDetail(FNB_ESTABLISHMENTS_DETAIL)}
                />
              )}

              {activeIndustry.id === 'population_labor' && data.populationPyramid && (
                <PopulationPyramidCard
                  data={data.populationPyramid}
                  onOpenDetail={() => setActiveDetail(POPULATION_PYRAMID_DETAIL)}
                />
              )}

              {activeIndustry.id === 'population_labor' && data.populationProjection && (
                <PopulationProjectionCard
                  data={data.populationProjection}
                  onOpenDetail={() => setActiveDetail(POPULATION_PROJECTION_DETAIL)}
                />
              )}

              {activeIndustry.id === 'population_labor' && data.populationFdh && (
                <PopulationFdhCard
                  data={data.populationFdh}
                  onOpenDetail={() => setActiveDetail(POPULATION_FDH_DETAIL)}
                />
              )}

              {activeIndustry.id === 'population_labor' && data.workforceExclFdh && (
                <WorkforceExclFdhCard
                  data={data.workforceExclFdh}
                  onOpenDetail={() => setActiveDetail(WORKFORCE_EXCL_FDH_DETAIL)}
                />
              )}

              {activeIndustry.id === 'population_labor' && data.vitalStats && (
                <VitalStatsCards
                  data={data.vitalStats}
                  events={activeEvents}
                  showEvents={showEvents}
                  onOpenBirthsDetail={() => setActiveDetail(VITAL_BIRTHS_DETAIL)}
                  onOpenMarriagesDetail={() => setActiveDetail(VITAL_MARRIAGES_DETAIL)}
                  onOpenEvent={(ev) => setActiveEvent(ev)}
                />
              )}

              {activeIndustry.id === 'wages_income' && data.wageAnalytics && (
                <>
                  <WageHouseholdCard
                    data={data.wageAnalytics.householdIncome}
                    fdhMode={wageFdhMode}
                    timeframe={timeframe}
                    onOpenDetail={() => setActiveDetail(WAGE_HOUSEHOLD_DETAIL)}
                  />
                  <WageGenderAgeCard
                    genderTrend={data.wageAnalytics.genderTrend}
                    ageEarnings={data.wageAnalytics.ageEarnings}
                    fdhMode={wageFdhMode}
                    timeframe={timeframe}
                    onOpenDetail={() => setActiveDetail(WAGE_GENDER_AGE_DETAIL)}
                  />
                  <WageOccupationCard
                    data={data.wageAnalytics.occupationEarnings}
                    fdhMode={wageFdhMode}
                    onOpenDetail={() => setActiveDetail(WAGE_OCCUPATION_DETAIL)}
                  />
                  <WageIndustryCompareCard
                    industrySpread={data.wageAnalytics.industrySpread}
                    industryMmee={data.wageAnalytics.industryMmee}
                    fdhMode={wageFdhMode}
                    onOpenDetail={() => setActiveDetail(WAGE_INDUSTRY_COMPARE_DETAIL)}
                  />
                </>
              )}

              {activeSeries.map((s) => (
                <SeriesChartCard
                  key={s.id}
                  series={s}
                  accentColor={activeIndustry.accent}
                  timeframe={timeframe}
                  viewMode={viewMode}
                  events={activeEvents}
                  showEvents={showEvents}
                  highlighted={highlightedSeriesId === s.id}
                  onOpenDetail={(item) => setActiveDetail(getIndicatorDetail(item))}
                  onOpenEvent={(ev) => setActiveEvent(ev)}
                />
              ))}
            </div>
          </div>
        ) : null}
      </main>

      {/* Modals */}
      <ChartDetailModal detail={activeDetail} onClose={() => setActiveDetail(null)} />
      <EventDetailModal event={activeEvent} onClose={() => setActiveEvent(null)} />
      <ScoreBreakdownModal
        target={scoreModalTarget}
        data={data}
        onClose={() => setScoreModalTarget(null)}
        onSelectSectorTarget={(sc) => setScoreModalTarget({ kind: 'sector', scorecard: sc })}
        onSelectIndustry={handleSelectTab}
        onJumpToSeries={handleJumpToSeries}
      />
      <DataPipelineModal open={pipelineOpen} data={data} onClose={() => setPipelineOpen(false)} />
    </div>
  );
}
