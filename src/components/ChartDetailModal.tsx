import { AlertTriangle, BookOpen, Calculator, Database, ExternalLink, FileSpreadsheet, Lightbulb, X } from 'lucide-react';
import type { IndicatorDetail } from '../types';
import { useI18n } from '../i18n/I18nContext';

interface ChartDetailModalProps {
  detail: IndicatorDetail | null;
  onClose: () => void;
}

export function ChartDetailModal({ detail, onClose }: ChartDetailModalProps) {
  const { isZh, t, localizeDetail } = useI18n();
  if (!detail) return null;

  const d = localizeDetail(detail);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={d.title}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
              {t('methodologyBadge')}
            </span>
            <h2 className="mt-1.5 font-display text-lg font-extrabold text-slate-900 sm:text-xl">
              {d.title}
            </h2>
            {d.subtitle && (
              <p className="mt-0.5 text-xs text-slate-500">{d.subtitle}</p>
            )}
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

        <div className="mt-4 space-y-4">
          <section className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
              <BookOpen className="h-4 w-4 text-blue-600" />
              {t('whatItMeasures')}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {d.whatItMeasures}
            </p>
          </section>

          <section className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
              <Calculator className="h-4 w-4 text-indigo-600" />
              {t('howCalculated')}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {d.calculationMethod}
            </p>
            {d.formula && (
              <pre className="mt-2.5 overflow-x-auto rounded-lg bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100">
                {d.formula}
              </pre>
            )}
          </section>

          <section className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3.5">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <Lightbulb className="h-4 w-4 text-emerald-600" />
              {t('businessImplication')}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-emerald-950">
              {d.businessImplication}
            </p>
            {d.keyThreshold && (
              <div className="mt-2.5 inline-flex items-center rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
                {t('keyThreshold')}: {d.keyThreshold}
              </div>
            )}
          </section>

          {d.specialNote && (
            <section className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                {isZh ? '數據特別說明' : 'Special Data Note'}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-amber-950">
                {d.specialNote}
              </p>
            </section>
          )}

          <section className="rounded-xl border border-slate-200/80 bg-white p-3.5">
            <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
              <Database className="h-4 w-4 text-slate-500" />
              {t('officialSourceRef')}
            </h3>
            <dl className="mt-2.5 grid grid-cols-1 gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-slate-400">{t('sourceLabel')}</dt>
                <dd className="font-semibold text-slate-800">{d.sourceName}</dd>
              </div>
              <div>
                <dt className="text-slate-400">{t('seriesCodeLabel')}</dt>
                <dd className="font-mono font-semibold text-slate-800">{d.seriesCode}</dd>
              </div>
              <div>
                <dt className="text-slate-400">
                  {t('frequencyLabel')} · {t('dataOriginLabel')}
                </dt>
                <dd className="font-semibold text-slate-800">
                  {d.frequency} · {d.origin}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">{t('scoringRoleLabel')}</dt>
                <dd className="font-semibold text-slate-800">{d.scoringRole}</dd>
              </div>
            </dl>

            {d.sourceLinks && d.sourceLinks.length > 0 && (
              <div className="mt-3.5 border-t border-slate-100 pt-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {t('directOfficialLinks')}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {d.sourceLinks.map((lnk) => {
                    const isSpreadsheet = lnk.format === 'excel' || lnk.format === 'csv';
                    return (
                      <a
                        key={`${lnk.format}-${lnk.url}`}
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                          lnk.format === 'excel'
                            ? 'bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200 hover:bg-emerald-100'
                            : lnk.format === 'csv'
                              ? 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-200 hover:bg-teal-100'
                              : 'bg-slate-50 text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        {isSpreadsheet ? (
                          <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        )}
                        <span>{lnk.label}</span>
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
