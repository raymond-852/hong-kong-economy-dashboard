import { useEffect, useMemo } from 'react';
import { ArrowRight, Calculator, Info, Scale, X } from 'lucide-react';
import type { DashboardPayload, Scorecard } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { WEIGHT_TIERS_ZH, WEIGHT_TIER_SHORT_ZH } from '../i18n/domainZh';
import { formatDelta, getStatusStyles } from '../utils/format';
import { computeSectorScoreBreakdown, WEIGHT_TIERS } from '../utils/scoring';
import { IndustryIcon } from './IndustryIcon';

export type ScoreModalTarget =
  | { kind: 'overall' }
  | { kind: 'sector'; scorecard: Scorecard }
  | null;

interface ScoreBreakdownModalProps {
  target: ScoreModalTarget;
  data: DashboardPayload;
  onClose: () => void;
  onSelectSectorTarget: (scorecard: Scorecard) => void;
  onSelectIndustry: (industryId: string) => void;
  onJumpToSeries: (industryId: string, seriesId: string) => void;
}

export function ScoreBreakdownModal({
  target,
  data,
  onClose,
  onSelectSectorTarget,
  onSelectIndustry,
  onJumpToSeries,
}: ScoreBreakdownModalProps) {
  const { lang, isZh, t, localizeStatus } = useI18n();

  useEffect(() => {
    if (!target) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [target, onClose]);

  const sectorBreakdown = useMemo(() => {
    if (!target || target.kind !== 'sector') return null;
    return computeSectorScoreBreakdown(target.scorecard.industryId, data.series);
  }, [target, data.series]);

  const rankedScorecards = useMemo(
    () => [...data.scorecards].sort((a, b) => b.prospectScore - a.prospectScore),
    [data.scorecards]
  );

  if (!target) return null;

  const isSector = target.kind === 'sector';
  const sc = isSector ? target.scorecard : null;
  const stStyles = isSector
    ? getStatusStyles(sc!.status)
    : getStatusStyles(data.meta.overallStatus);
  const statusLabel = isSector
    ? localizeStatus(sc!.status)
    : localizeStatus(data.meta.overallStatus);
  const scoreStr = isSector
    ? `${sc!.prospectScore >= 0 ? '+' : ''}${sc!.prospectScore.toFixed(1)}`
    : `${data.meta.overallScore >= 0 ? '+' : ''}${data.meta.overallScore.toFixed(1)}`;

  const fmtSigned = (v: number, digits = 2) => `${v >= 0 ? '+' : ''}${v.toFixed(digits)}`;
  const rubricTiers = isZh ? WEIGHT_TIERS_ZH : WEIGHT_TIERS;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={isSector ? `${sc!.name} — ${t('scoreBreakdownSuffix')}` : t('overallBreakdownTitle')}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" />

        {/* Sticky Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="flex items-start gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
              style={{ backgroundColor: isSector ? sc!.accent : '#1e293b' }}
            >
              {isSector ? (
                <IndustryIcon name={sc!.icon} className="h-5 w-5" />
              ) : (
                <Calculator className="h-5 w-5" />
              )}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-extrabold text-slate-900 sm:text-lg">
                  {isSector
                    ? `${sc!.name} — ${t('scoreBreakdownSuffix')}`
                    : t('overallBreakdownTitle')}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${stStyles.pill}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${stStyles.dot}`} />
                  {statusLabel} ({scoreStr})
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {isSector
                  ? t('sectorBreakdownDesc')
                  : t('overallBreakdownDesc', { count: data.scorecards.length })}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800"
            aria-label={t('close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
          {isSector && sectorBreakdown ? (
            <div className="space-y-5">
              {/* Live Formula Box */}
              <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-4">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-800">
                  <Calculator className="h-3.5 w-3.5" />
                  <span>{t('exactLiveFormula')}</span>
                </div>
                <div className="mt-2 font-mono text-xs text-slate-700">
                  {isZh ? '評分' : 'Score'} = Σ (clamp(p<sub>i</sub> × YoY<sub>i</sub>, −25, +25) × w<sub>i</sub>) ÷ Σ w<sub>i</sub>
                </div>
                {sectorBreakdown.scoredItems.length > 0 && (
                  <div className="mt-2.5 rounded-lg bg-white/90 p-3 font-mono text-[11px] leading-relaxed text-slate-800 ring-1 ring-blue-100">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="font-bold text-slate-500">= [</span>
                      {sectorBreakdown.scoredItems.map((it, idx) => (
                        <span key={it.series.id} className="inline-flex items-center gap-0.5">
                          {idx > 0 && <span className="mx-0.5 font-bold text-slate-400">+</span>}
                          <span className="rounded bg-slate-100 px-1.5 py-0.5">
                            ({fmtSigned(it.clampedValue, 2)} × {it.weight.toFixed(1)})
                          </span>
                        </span>
                      ))}
                      <span className="font-bold text-slate-500">]</span>
                    </div>
                    <div className="mt-1.5 text-slate-600">
                      ÷ ({sectorBreakdown.scoredItems.map((it) => it.weight.toFixed(1)).join(' + ')})
                      {' = '}
                      <strong className="text-slate-900">
                        {fmtSigned(sectorBreakdown.weightedSum, 2)} ÷ {sectorBreakdown.totalWeight.toFixed(1)}
                      </strong>
                      {' = '}
                      <strong className="rounded bg-blue-600 px-1.5 py-0.5 text-white">
                        {scoreStr}
                      </strong>
                    </div>
                  </div>
                )}
              </div>

              {/* Component Table */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t('scoredIndicatorsHeading', { count: sectorBreakdown.scoredItems.length })}
                </h3>
                <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200/80">
                  <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                    <thead className="bg-slate-50 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">{t('colIndicator')}</th>
                        <th className="px-2.5 py-2.5">{t('colPeriod')}</th>
                        <th className="px-2.5 py-2.5 text-right">{t('colRawYoy')}</th>
                        <th className="px-2.5 py-2.5 text-center">{t('colPolarity')}</th>
                        <th className="px-2.5 py-2.5 text-right">{t('colClamped')}</th>
                        <th className="px-2.5 py-2.5 text-right">{t('colWeight')}</th>
                        <th className="px-3 py-2.5 text-right">{t('colContrib')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {sectorBreakdown.scoredItems.map((it) => (
                        <tr
                          key={it.series.id}
                          onClick={() => {
                            onClose();
                            onJumpToSeries(it.series.industry, it.series.id);
                          }}
                          className="group cursor-pointer transition hover:bg-blue-50/50"
                        >
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-slate-900 group-hover:text-blue-700">
                              {it.series.title}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {isZh ? WEIGHT_TIER_SHORT_ZH[it.weightTier] ?? it.weightTier : it.weightTier}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 font-mono text-[11px] text-slate-500">
                            {it.latestDate}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 text-right font-mono font-semibold text-slate-800">
                            {formatDelta(it.rawYoy, it.series.isRate, lang)}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 text-center">
                            <span
                              className={`inline-flex rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                it.polaritySign === 1
                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
                                  : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80'
                              }`}
                              title={
                                it.polaritySign === 1
                                  ? isZh
                                    ? '按年上升屬正面（+1）'
                                    : 'Higher YoY is positive (+1)'
                                  : isZh
                                    ? '按年下降屬正面（−1）'
                                    : 'Lower YoY is positive (-1)'
                              }
                            >
                              {it.polaritySign === 1 ? '+1' : '−1'}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 text-right font-mono font-semibold text-slate-800">
                            <span>{fmtSigned(it.clampedValue, 2)}</span>
                            {it.wasClamped && (
                              <span className="ml-1 rounded bg-indigo-50 px-1 py-0.5 text-[9.5px] font-bold text-indigo-700">
                                {t('capBadge')}
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-2.5 py-2.5 text-right font-mono font-bold text-slate-700">
                            {it.weight.toFixed(1)}
                          </td>
                          <td
                            className={`whitespace-nowrap px-3 py-2.5 text-right font-mono font-bold ${
                              it.weightedContribution >= 0 ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {fmtSigned(it.weightedContribution, 2)}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-slate-50/90 font-bold text-slate-900">
                        <td colSpan={5} className="px-3 py-2 text-right text-[11px] uppercase tracking-wider text-slate-500">
                          {t('totalsLabel', { score: scoreStr })}
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono">
                          {sectorBreakdown.totalWeight.toFixed(1)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          {fmtSigned(sectorBreakdown.weightedSum, 2)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Excluded Neutral Indicators */}
              {sectorBreakdown.neutralItems.length > 0 && (
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <Info className="h-3.5 w-3.5 text-slate-400" />
                    <span>{t('excludedNeutralHeading')}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {sectorBreakdown.neutralItems.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onJumpToSeries(s.industry, s.id);
                        }}
                        className="rounded-lg bg-white px-2 py-1 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200 transition hover:text-blue-700 hover:ring-blue-300"
                      >
                        {s.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Overall 13-Sector Average Breakdown */
            <div className="space-y-5">
              <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-4">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-800">
                  <Calculator className="h-3.5 w-3.5" />
                  <span>{t('overallFormulaHeading', { count: data.scorecards.length })}</span>
                </div>
                <div className="mt-2 rounded-lg bg-white/90 p-3 font-mono text-[11px] leading-relaxed text-slate-800 ring-1 ring-blue-100">
                  <div>
                    {isZh ? '整體評分' : 'Overall'} = (
                    {rankedScorecards
                      .map((s) => `${s.prospectScore >= 0 ? '+' : ''}${s.prospectScore.toFixed(1)}`)
                      .join(' + ')}
                    ) ÷ {rankedScorecards.length} ={' '}
                    <strong className="rounded bg-blue-600 px-1.5 py-0.5 text-white">{scoreStr}</strong>
                  </div>
                  <div className="mt-1 text-[10.5px] text-slate-500">
                    {isZh ? '各板塊評分' : 'Each sector score'} = Σ (clamp(p<sub>i</sub> × YoY<sub>i</sub>, −25, +25) × w<sub>i</sub>) ÷ Σ w<sub>i</sub>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t('allSectorsHeading', { count: rankedScorecards.length })}
                </h3>
                <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200/80">
                  <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                    <thead className="bg-slate-50 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">{t('colSector')}</th>
                        <th className="px-3 py-2.5">{t('colStatus')}</th>
                        <th className="px-3 py-2.5 text-right">{t('colScore')}</th>
                        <th className="px-3 py-2.5 text-right">{t('colBreakdown')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {rankedScorecards.map((s) => {
                        const rowSt = getStatusStyles(s.status);
                        return (
                          <tr
                            key={s.industryId}
                            onClick={() => onSelectSectorTarget(s)}
                            className="group cursor-pointer transition hover:bg-blue-50/50"
                          >
                            <td className="px-3 py-2.5 font-semibold text-slate-900 group-hover:text-blue-700">
                              <span className="inline-flex items-center gap-2">
                                <span
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg text-white"
                                  style={{ backgroundColor: s.accent }}
                                >
                                  <IndustryIcon name={s.icon} className="h-3.5 w-3.5" />
                                </span>
                                {s.name}
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${rowSt.pill}`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${rowSt.dot}`} />
                                {localizeStatus(s.status)}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                              {s.prospectScore >= 0 ? '+' : ''}
                              {s.prospectScore.toFixed(1)}
                            </td>
                            <td className="px-3 py-2.5 text-right text-[11px] font-semibold text-blue-600">
                              {t('inspect')}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 5-Tier Weighting Rubric & Thresholds (Shown in both modes) */}
          <div className="mt-5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
              <Scale className="h-3.5 w-3.5 text-slate-500" />
              <span>{t('howWeightsWork')}</span>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {rubricTiers.map((tier) => (
                <div key={tier.range} className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200/70">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{tier.label}</span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-slate-700">
                      w = {tier.range}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{tier.desc}</p>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-2.5 text-[11px] font-semibold text-slate-600">
              <span>{t('statusThresholdsLabel')}</span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700 ring-1 ring-emerald-200/70">
                {t('expandingLegend')}
              </span>
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800 ring-1 ring-amber-200/70">
                {isZh ? '−2.0 至 +2.0 平穩' : '−2.0 to +2.0 Stable'}
              </span>
              <span className="rounded-full bg-rose-50 px-2 py-0.5 text-rose-700 ring-1 ring-rose-200/70">
                {t('contractingLegend')}
              </span>
            </div>
          </div>
        </div>

        {/* Sticky Footer */}
        {isSector && sc && (
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3 sm:px-6">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              {t('close')}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectIndustry(sc.industryId);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700"
            >
              <span>{t('exploreTabBtn', { name: sc.shortName })}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
