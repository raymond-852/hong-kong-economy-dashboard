import { CheckCircle2, Cloud, ExternalLink, FileSpreadsheet, HardDrive, RefreshCw, Terminal, X } from 'lucide-react';
import type { DashboardPayload } from '../types';
import { getSourceLinksForSeries } from '../data/sourceLinks';
import { formatUtcTimestamp, getFreshnessMeta } from '../utils/format';

interface DataPipelineModalProps {
  open: boolean;
  data: DashboardPayload;
  onClose: () => void;
}

export function DataPipelineModal({ open, data, onClose }: DataPipelineModalProps) {
  if (!open) return null;

  const { meta, localConnectors, series } = data;
  const activeLocal = localConnectors.filter((c) => c.active).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Data Pipeline Status"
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
                <Cloud className="h-3 w-3" /> Hybrid Cloud + Local ETL
              </span>
              <span className="text-xs text-slate-500">Hong Kong Open Data Feeds</span>
            </div>
            <h2 className="mt-1.5 font-display text-lg font-extrabold text-slate-900 sm:text-xl">
              Data Pipeline & Feed Freshness
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close pipeline modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 4 Summary Cards */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
            <div className="text-[11px] font-medium text-slate-500">Last Refreshed</div>
            <div className="mt-1 text-xs font-bold text-slate-900">
              {formatUtcTimestamp(meta.generatedAt)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
            <div className="text-[11px] font-medium text-slate-500">ETL Mode</div>
            <div className="mt-1 text-sm font-extrabold uppercase text-blue-700">
              {meta.etlMode}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
            <div className="text-[11px] font-medium text-slate-500">Total Series</div>
            <div className="mt-1 text-sm font-extrabold text-slate-900">
              {meta.totalSeries} indicators
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
            <div className="text-[11px] font-medium text-slate-500">Local Drops Active</div>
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
              Latest New Data Updates ({meta.newDataUpdates.length})
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {meta.newDataUpdates.slice(0, 12).map((u) => (
                <span
                  key={u.id}
                  className="inline-flex items-center rounded-lg bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-900 ring-1 ring-emerald-200"
                >
                  {u.title} → <strong className="ml-1">{u.latestDate}</strong>
                </span>
              ))}
              {meta.newDataUpdates.length > 12 && (
                <span className="text-[11px] font-semibold text-emerald-700">
                  +{meta.newDataUpdates.length - 12} more
                </span>
              )}
            </div>
          </div>
        )}

        {/* Hybrid Automation Guidance Panel */}
        <div className="mt-4 rounded-xl border border-blue-200/80 bg-blue-50/60 p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-900">
            <RefreshCw className="h-4 w-4 text-blue-600" />
            Automated GitHub Actions & Local Refresh Guidance
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-blue-950">
            GitHub Actions automatically runs <code className="rounded bg-white/80 px-1 py-0.5 font-mono">etl/run_etl.py --mode cloud</code> weekly and on monthly Hong Kong statistical release windows (C&amp;SD, HKMA, RVD, ImmD, Tourism Commission, BIS, HKEX — zero API keys required). If a portal blocks cloud runners or you drop a manual CSV into <code className="rounded bg-white/80 px-1 py-0.5 font-mono">data/local_drop/</code>, run:
          </p>
          <div className="mt-2.5 flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100">
            <Terminal className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <code>./scripts/run_local_etl.sh --push</code>
          </div>
        </div>

        {/* Optional Local ETL Connectors */}
        <div className="mt-5">
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
            <HardDrive className="h-4 w-4 text-slate-500" />
            Optional Local ETL CSV Drop Connectors
          </h3>
          <div className="mt-2.5 space-y-2">
            {localConnectors.map((conn) => (
              <div
                key={conn.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900">{conn.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Drop file:{' '}
                    <code className="rounded bg-white px-1.5 py-0.5 font-mono text-slate-700 ring-1 ring-slate-200">
                      data/local_drop/{conn.filename}
                    </code>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={conn.portalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"
                  >
                    Portal <ExternalLink className="h-3 w-3" />
                  </a>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      conn.active
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200'
                    }`}
                  >
                    {conn.active ? `Active (${conn.latestDate})` : 'Template Ready'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* All Tracked Series Freshness Table */}
        <div className="mt-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            All Tracked Series ({series.length})
          </h3>
          <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200/80">
            <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Indicator</th>
                  <th className="px-3 py-2.5">Origin</th>
                  <th className="px-3 py-2.5">Latest</th>
                  <th className="px-3 py-2.5">Source</th>
                  <th className="px-3 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {series.map((s) => {
                  const fm = getFreshnessMeta(s.freshness);
                  const links = getSourceLinksForSeries(s);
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
