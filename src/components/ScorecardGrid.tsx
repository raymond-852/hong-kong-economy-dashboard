import { ArrowRight, Info } from 'lucide-react';
import type { Scorecard } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { formatDelta, formatValue, getStatusStyles } from '../utils/format';
import { IndustryIcon } from './IndustryIcon';
import { Sparkline } from './Sparkline';

interface ScorecardGridProps {
  scorecards: Scorecard[];
  onSelectIndustry: (industryId: string) => void;
  onOpenScoreBreakdown: (scorecard: Scorecard) => void;
}

export function ScorecardGrid({
  scorecards,
  onSelectIndustry,
  onOpenScoreBreakdown,
}: ScorecardGridProps) {
  const { lang, t, localizeStatus } = useI18n();

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {scorecards.map((sc) => {
        const st = getStatusStyles(sc.status);
        const kpi = sc.primaryKpi;
        const scoreStr = `${sc.prospectScore >= 0 ? '+' : ''}${sc.prospectScore.toFixed(1)}`;
        const statusLabel = localizeStatus(sc.status);

        return (
          <div
            key={sc.industryId}
            role="button"
            tabIndex={0}
            onClick={() => onSelectIndustry(sc.industryId)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectIndustry(sc.industryId);
              }
            }}
            className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 text-left shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md sm:p-5"
          >
            <div>
              {/* Card Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                    style={{ backgroundColor: sc.accent }}
                  >
                    <IndustryIcon name={sc.icon} className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-bold leading-snug text-slate-900 group-hover:text-blue-700">
                      {sc.name}
                    </h3>
                    <span className="text-[11px] font-medium text-slate-400">
                      {t('chartsTracked', { count: sc.seriesCount })}
                    </span>
                  </div>
                </div>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${st.pill}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} />
                  {statusLabel}
                </span>
              </div>

              {/* Primary KPI + Sparkline */}
              {kpi && (
                <div className="mt-4 rounded-xl bg-slate-50/90 p-3">
                  <div className="truncate text-[11px] font-medium text-slate-500">
                    {kpi.label}
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2">
                    <div className="font-display text-lg font-extrabold tracking-tight text-slate-900">
                      {formatValue(kpi.value, kpi.unit)}
                      {kpi.unit !== '%' && (
                        <span className="ml-1 text-[11px] font-semibold text-slate-500">
                          {kpi.unit.split(' (')[0].split('（')[0]}
                        </span>
                      )}
                    </div>
                    <div className="text-right text-[11px]">
                      <span
                        className={`font-bold ${
                          (kpi.yoy ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {formatDelta(kpi.yoy, kpi.isRate, lang)} {t('yoy')}
                      </span>
                      <div className="text-[10px] text-slate-400">{kpi.date}</div>
                    </div>
                  </div>
                  <div className="mt-2">
                    <Sparkline data={sc.sparkline} color={sc.accent} />
                  </div>
                </div>
              )}

              {/* Takeaway */}
              <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">
                {sc.takeaway}
              </p>
            </div>

            {/* Footer */}
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenScoreBreakdown(sc);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100/90 px-2 py-1 font-mono font-bold text-slate-700 transition hover:bg-blue-50 hover:text-blue-700"
                title={`${sc.name} — ${t('scoreBreakdownSuffix')}`}
                aria-label={`${sc.name} — ${t('scoreBreakdownSuffix')}`}
              >
                <span>
                  {t('scoreLabel')}: {scoreStr}
                </span>
                <Info className="h-3.5 w-3.5 text-slate-400" />
              </button>
              <span className="inline-flex items-center gap-1 font-semibold text-blue-600 transition group-hover:translate-x-0.5">
                {t('exploreSector', { name: sc.shortName })}
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
