import { useEffect } from 'react';
import { CheckCircle2, Cloud, ExternalLink, FileSpreadsheet, HardDrive, RefreshCw, Terminal, X } from 'lucide-react';
import type { DashboardPayload } from '../types';
import { getSourceLinksForSeries } from '../data/sourceLinks';
import { useI18n } from '../i18n/I18nContext';
import { SERIES_ZH } from '../i18n/seriesZh';
import { formatUtcTimestamp, getFreshnessMeta } from '../utils/format';

const CONNECTOR_TITLE_ZH: Record<string, string> = {
  'IA Long-Term New Office Premiums (Quarterly CSV Drop)': '保監局長期業務新造保費（每季本地 CSV 接口）',
  'RVD Private Domestic Price Index (Local CSV Override)': '差估署私人住宅售價指數（本地 CSV 覆蓋接口）',
  'HKTB Hotel Occupancy Rate (Local CSV Override)': '旅發局酒店入住率（本地 CSV 覆蓋接口）',
};

interface DataPipelineModalProps {
  open: boolean;
  data: DashboardPayload;
  onClose: () => void;
}

export function DataPipelineModal({ open, data, onClose }: DataPipelineModalProps) {
  const { lang, isZh, t, localizeSourceLinks } = useI18n();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const { meta, localConnectors, series } = data;
  const activeLocal = localConnectors.filter((c) => c.active).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('pipelineTitle')}
    >
      <div
        className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                <Cloud className="h-3 w-3" /> {t('pipelineBadge')}
              </span>
              <span className="text-xs text-slate-500">{t('pipelineSub')}</span>
            </div>
            <h2 className="mt-1.5 font-display text-lg font-extrabold text-slate-900 sm:text-xl">
              {t('pipelineTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label={t('close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 4 Summary Cards */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
            <div className="text-[11px] font-medium text-slate-500">{t('lastRefreshed')}</div>
            <div className="mt-1 text-xs font-bold text-slate-900">
              {formatUtcTimestamp(meta.generatedAt, lang)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
            <div className="text-[11px] font-medium text-slate-500">{t('etlMode')}</div>
            <div className="mt-1 text-sm font-extrabold uppercase text-blue-700">
              {meta.etlMode}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
            <div className="text-[11px] font-medium text-slate-500">{t('totalSeries')}</div>
            <div className="mt-1 text-sm font-extrabold text-slate-900">
              {t('indicatorsCount', { count: meta.totalSeries })}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
            <div className="text-[11px] font-medium text-slate-500">{t('localDropsActive')}</div>
            <div className="mt-1 text-sm font-extrabold text-slate-900">
              {activeLocal} / {localConnectors.length}
            </div>
          </div>
        </div>

        {/* Latest New Data Updates Banner */}
        {meta.newDataUpdates.length > 0 && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              {t('latestNewUpdates', { count: meta.newDataUpdates.length })}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {meta.newDataUpdates.slice(0, 12).map((u) => (
                <span
                  key={u.id}
                  className="inline-flex items-center rounded-lg bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-900 ring-1 ring-emerald-200"
                >
                  {isZh ? SERIES_ZH[u.id]?.title ?? u.title : u.title} →{' '}
                  <strong className="ml-1">{u.latestDate}</strong>
                </span>
              ))}
              {meta.newDataUpdates.length > 12 && (
                <span className="text-[11px] font-semibold text-emerald-700">
                  +{meta.newDataUpdates.length - 12} {isZh ? '項更多' : 'more'}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Hybrid Automation Guidance Panel */}
        <div className="mt-4 rounded-xl border border-blue-200/80 bg-blue-50/60 p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-900">
            <RefreshCw className="h-4 w-4 text-blue-600" />
            {t('automationHeading')}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-blue-950">{t('automationDesc')}</p>
          <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100">
            <Terminal className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <code>./scripts/run_local_etl.sh --push</code>
          </div>
        </div>

        {/* Optional Local ETL Connectors */}
        <div className="mt-5">
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
            <HardDrive className="h-4 w-4 text-slate-500" />
            {t('optionalConnectorsHeading')}
          </h3>
          <div className="mt-2.5 space-y-2">
            {localConnectors.map((conn) => {
              const portalUrl = isZh
                ? conn.portalUrl
                    .replace('censtatd.gov.hk/en/', 'censtatd.gov.hk/tc/')
                    .replace('rvd.gov.hk/en/', 'rvd.gov.hk/tc/')
                    .replace('ia.org.hk/en/', 'ia.org.hk/tc/')
                    .replace('data.gov.hk/en-data/', 'data.gov.hk/tc-data/')
                : conn.portalUrl;
              return (
              <div
                key={conn.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    {isZh ? CONNECTOR_TITLE_ZH[conn.title] ?? conn.title : conn.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {isZh ? '放入檔案：' : 'Drop file: '}
                    <code className="rounded bg-white px-1.5 py-0.5 font-mono text-slate-700 ring-1 ring-slate-200">
                      data/local_drop/{conn.filename}
                    </code>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={portalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
                  >
                    {t('portalBtn')} <ExternalLink className="h-3 w-3" />
                  </a>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      conn.active
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                    }`}
                  >
                    {conn.active
                      ? isZh
                        ? `已啟用（${conn.latestDate}）`
                        : `Active (${conn.latestDate})`
                      : t('templateReady')}
                  </span>
                </div>
              </div>
              );
            })}
          </div>
        </div>

        {/* All Tracked Series Freshness Table */}
        <div className="mt-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            {t('allTrackedSeries', { count: series.length })}
          </h3>
          <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200/80">
            <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">{t('colIndicator')}</th>
                  <th className="px-3 py-2.5">{t('dataOriginLabel')}</th>
                  <th className="px-3 py-2.5">{t('latestLabel')}</th>
                  <th className="px-3 py-2.5">{t('sourceLabel')}</th>
                  <th className="px-3 py-2.5 text-right">{t('colStatus')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {series.map((s) => {
                  const fm = getFreshnessMeta(s.freshness, lang);
                  const links = localizeSourceLinks(getSourceLinksForSeries(s));
                  const primaryFile = links.find((l) => l.format === 'excel' || l.format === 'csv');
                  const primaryPage = links.find((l) => l.format === 'page');
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 font-medium text-slate-900">{s.title}</td>
                      <td className="px-3 py-2 text-slate-500">{s.origin}</td>
                      <td className="px-3 py-2 font-mono text-slate-700">{s.latestDate ?? '—'}</td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5">
                          {primaryFile && (
                            <a
                              href={primaryFile.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={primaryFile.label}
                              aria-label={primaryFile.label}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200 transition hover:bg-emerald-100"
                            >
                              <FileSpreadsheet className="h-3.5 w-3.5" />
                            </a>
                          )}
                          {primaryPage && (
                            <a
                              href={primaryPage.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={primaryPage.label}
                              aria-label={primaryPage.label}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-slate-100 text-slate-600 transition hover:bg-slate-200 hover:text-slate-900"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${fm.pill}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${fm.dot}`} />
                          {fm.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
