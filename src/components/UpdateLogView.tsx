import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Cloud,
  ExternalLink,
  HardDrive,
  History,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { DashboardPayload, UpdateLogEntry, UpdateLogItem } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { SERIES_ZH } from '../i18n/seriesZh';
import {
  formatDelta,
  formatUtcTimestamp,
  formatValue,
  getDeltaColorClass,
  getStatusStyles,
} from '../utils/format';

interface UpdateLogViewProps {
  data: DashboardPayload;
  onJumpToSeries: (industryId: string, seriesId: string) => void;
}

const GITHUB_LOG_ISSUES_URL =
  'https://github.com/raymond-852/hong-kong-economy-dashboard/issues';

export function UpdateLogView({ data, onJumpToSeries }: UpdateLogViewProps) {
  const { lang, isZh, t, localizeStatus, localizeUnit, localizeOrigin } = useI18n();
  const [selectedSector, setSelectedSector] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const industryMap = useMemo(() => {
    const map = new Map<string, { shortName: string; name: string; accent: string }>();
    data.industries.forEach((ind) =>
      map.set(ind.id, { shortName: ind.shortName, name: ind.name, accent: ind.accent })
    );
    return map;
  }, [data.industries]);

  const seriesById = useMemo(() => {
    const map = new Map<string, DashboardPayload['series'][number]>();
    data.series.forEach((s) => map.set(s.id, s));
    return map;
  }, [data.series]);

  // Use persisted rolling updateLog, falling back gracefully to meta.newDataUpdates if not yet populated
  const entries: UpdateLogEntry[] = useMemo(() => {
    if (data.updateLog && data.updateLog.length > 0) {
      return data.updateLog;
    }
    if (data.meta.newDataUpdates.length > 0) {
      const fallbackItems: UpdateLogItem[] = data.meta.newDataUpdates.map((u) => {
        const s = seriesById.get(u.id);
        return {
          id: u.id,
          title: u.title,
          industry: s?.industry ?? 'macro',
          previousDate: u.previousDate,
          latestDate: u.latestDate,
          latestValue: s?.latestValue ?? null,
          unit: s?.unit ?? '',
          latestYoy: s?.latestYoy ?? null,
          isRate: s?.isRate ?? false,
          origin: s?.origin ?? 'Official Feed',
        };
      });
      return [
        {
          generatedAt: data.meta.generatedAt,
          etlMode: data.meta.etlMode,
          overallStatus: data.meta.overallStatus,
          overallScore: data.meta.overallScore,
          updatesCount: fallbackItems.length,
          updates: fallbackItems,
        },
      ];
    }
    return [];
  }, [data, seriesById]);

  // Count total updates per sector across all logged refreshes
  const sectorCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) {
      for (const item of entry.updates) {
        counts.set(item.industry, (counts.get(item.industry) ?? 0) + 1);
      }
    }
    return counts;
  }, [entries]);

  const activeSectors = useMemo(
    () => data.industries.filter((ind) => (sectorCounts.get(ind.id) ?? 0) > 0),
    [data.industries, sectorCounts]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredEntries = useMemo(() => {
    return entries
      .map((entry) => {
        const matchedUpdates = entry.updates.filter((item) => {
          if (selectedSector !== 'all' && item.industry !== selectedSector) return false;
          if (!normalizedQuery) return true;
          const ind = industryMap.get(item.industry);
          const zhTitle = SERIES_ZH[item.id]?.title ?? '';
          const haystack = [
            item.title,
            zhTitle,
            item.id,
            item.latestDate,
            item.previousDate ?? '',
            item.origin,
            localizeOrigin(item.origin),
            ind?.shortName ?? '',
            ind?.name ?? '',
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(normalizedQuery);
        });
        return { ...entry, updates: matchedUpdates };
      })
      .filter((entry) => entry.updates.length > 0);
  }, [entries, selectedSector, normalizedQuery, industryMap, localizeOrigin]);

  const totalLoggedUpdates = useMemo(
    () => entries.reduce((sum, e) => sum + e.updates.length, 0),
    [entries]
  );

  const latestEntry = entries[0] ?? null;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-xs sm:h-12 sm:w-12">
              <History className="h-5 w-5 sm:h-6 sm:w-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-extrabold text-slate-900 sm:text-2xl">
                  {t('updateLogTitle')}
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                  <Sparkles className="h-3 w-3" />
                  {t('refreshesLogged', { count: entries.length })}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">{t('updateLogDesc')}</p>
            </div>
          </div>

          <a
            href={GITHUB_LOG_ISSUES_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-white hover:text-slate-900"
          >
            <Bell className="h-3.5 w-3.5 text-emerald-600" />
            <span>{t('githubUpdateLogBtn')}</span>
            <ExternalLink className="h-3 w-3 text-slate-400" />
          </a>
        </div>

        {/* 4 Summary Tiles */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-50 px-3 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">{t('latestDataRefresh')}</div>
            <div className="mt-0.5 text-xs font-extrabold text-slate-900 sm:text-sm">
              {formatUtcTimestamp(latestEntry?.generatedAt ?? data.meta.generatedAt, lang)}
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50/70 px-3 py-2.5">
            <div className="text-[11px] font-medium text-emerald-700">{t('latestNewReleases')}</div>
            <div className="mt-0.5 font-display text-base font-extrabold text-emerald-900">
              {t('indicatorsCount', { count: latestEntry ? latestEntry.updatesCount : 0 })}
            </div>
          </div>
          <div className="rounded-xl bg-blue-50/70 px-3 py-2.5">
            <div className="text-[11px] font-medium text-blue-700">{t('totalLoggedUpdates')}</div>
            <div className="mt-0.5 font-display text-base font-extrabold text-blue-900">
              {t('printsCount', { count: totalLoggedUpdates })}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5">
            <div className="text-[11px] font-medium text-slate-500">{t('autoCheckSchedule')}</div>
            <div className="mt-0.5 text-xs font-bold text-slate-800">{t('scheduleText')}</div>
          </div>
        </div>

        {/* Search & Sector Filter Bar */}
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-8 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label={t('close')}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedSector('all')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                selectedSector === 'all'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
              }`}
            >
              {t('allSectorsFilter', { count: totalLoggedUpdates })}
            </button>
            {activeSectors.map((ind) => {
              const active = selectedSector === ind.id;
              return (
                <button
                  key={ind.id}
                  type="button"
                  onClick={() => setSelectedSector(ind.id)}
                  style={active ? { backgroundColor: ind.accent } : undefined}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? 'text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                  }`}
                >
                  {ind.shortName} ({sectorCounts.get(ind.id)})
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Chronological Release Cards */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center shadow-xs">
          <History className="mx-auto h-8 w-8 text-slate-300" />
          <h3 className="mt-2 font-display text-base font-bold text-slate-800">
            {entries.length === 0 ? t('noUpdatesYet') : t('noMatchingUpdates')}
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {entries.length === 0
              ? isZh
                ? '下次自動數據更新時，最新發布的官方指標將會自動記錄於此。'
                : 'New official releases will appear here automatically on the next scheduled ETL refresh.'
              : isZh
                ? '請嘗試清除搜尋條件或選擇「全部板塊」。'
                : 'Try clearing the search query or selecting "All Sectors".'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEntries.map((entry, idx) => {
            const stStyles = getStatusStyles(entry.overallStatus);
            const scoreStr = `${entry.overallScore >= 0 ? '+' : ''}${entry.overallScore.toFixed(1)}`;
            const isLatest = idx === 0 && selectedSector === 'all' && !normalizedQuery;

            return (
              <article
                key={`${entry.generatedAt}-${idx}`}
                className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs"
              >
                {/* Release Card Header */}
                <div className="flex flex-col justify-between gap-2.5 border-b border-slate-100 bg-slate-50/70 px-4 py-3 sm:flex-row sm:items-center sm:px-5">
                  <div className="flex flex-wrap items-center gap-2">
                    {isLatest && (
                      <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                        {t('latestBadge')}
                      </span>
                    )}
                    <span className="font-display text-sm font-extrabold text-slate-900">
                      {formatUtcTimestamp(entry.generatedAt, lang)}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-600 ring-1 ring-slate-200">
                      {entry.etlMode === 'cloud' ? (
                        <Cloud className="h-3 w-3 text-blue-600" />
                      ) : (
                        <HardDrive className="h-3 w-3 text-amber-600" />
                      )}
                      {entry.etlMode}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${stStyles.pill}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${stStyles.dot}`} />
                      {t('overallLabel')}: {localizeStatus(entry.overallStatus)} ({scoreStr})
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200">
                      {t('updatesBadge', { count: entry.updates.length })}
                    </span>
                  </div>
                </div>

                {/* Responsive Updates Table */}
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                    <thead className="bg-white text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-2.5 sm:px-5">{t('colSector')}</th>
                        <th className="px-3 py-2.5">{t('colIndicator')}</th>
                        <th className="px-3 py-2.5">{t('colPeriodUpdate')}</th>
                        <th className="px-3 py-2.5 text-right">{t('colLatestValue')}</th>
                        <th className="px-3 py-2.5 text-right">{t('yoy')}</th>
                        <th className="px-4 py-2.5 text-right sm:px-5">{t('colChart')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {entry.updates.map((item) => {
                        const ind = industryMap.get(item.industry);
                        const liveSeries = seriesById.get(item.id);
                        const displayTitle = isZh ? SERIES_ZH[item.id]?.title ?? item.title : item.title;
                        const displayOrigin = localizeOrigin(item.origin);
                        const displayUnit = localizeUnit(item.unit);
                        const shortUnit =
                          displayUnit === '%' ? '' : displayUnit.split(' (')[0].split('（')[0];
                        const valText =
                          item.latestValue !== null
                            ? `${formatValue(item.latestValue, displayUnit)} ${shortUnit}`.trim()
                            : '—';
                        const yoyText = formatDelta(item.latestYoy, item.isRate, lang);
                        const yoyColor = getDeltaColorClass(
                          item.latestYoy,
                          liveSeries?.polarity ?? 'higher_better'
                        );

                        return (
                          <tr
                            key={`${entry.generatedAt}-${item.id}`}
                            onClick={() => onJumpToSeries(item.industry, item.id)}
                            className="group cursor-pointer transition hover:bg-blue-50/50"
                          >
                            <td className="whitespace-nowrap px-4 py-2.5 sm:px-5">
                              <span
                                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-0.5 text-[11px] font-bold text-white"
                                style={{ backgroundColor: ind?.accent ?? '#475569' }}
                              >
                                {ind?.shortName ?? item.industry}
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-slate-900 group-hover:text-blue-700">
                                {displayTitle}
                              </div>
                              <div className="text-[10px] text-slate-400">{displayOrigin}</div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[11px]">
                              <span className="text-slate-400">
                                {item.previousDate ?? (isZh ? '新增' : 'New')}
                              </span>
                              <span className="mx-1.5 text-slate-300">→</span>
                              <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-700 ring-1 ring-emerald-200/70">
                                {item.latestDate}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                              {valText}
                            </td>
                            <td
                              className={`whitespace-nowrap px-3 py-2.5 text-right font-mono font-semibold ${yoyColor}`}
                            >
                              {yoyText}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right sm:px-5">
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 opacity-80 transition group-hover:opacity-100">
                                <span>{t('view')}</span>
                                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
