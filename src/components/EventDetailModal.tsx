import { Calendar, Flag, TrendingUp, X } from 'lucide-react';
import type { NumberedPolicyEvent } from '../types';
import { useI18n } from '../i18n/I18nContext';
import { formatEventDateLabel } from '../utils/events';

interface EventDetailModalProps {
  event: NumberedPolicyEvent | null;
  onClose: () => void;
}

export function EventDetailModal({ event, onClose }: EventDetailModalProps) {
  const { lang, t } = useI18n();
  if (!event) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/50 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={event.title}
    >
      <div
        className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                style={{ backgroundColor: event.color }}
              >
                <Flag className="h-3 w-3" />#{event.badgeIndex} {event.category}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                <Calendar className="h-3 w-3" />
                {formatEventDateLabel(event, lang)}
              </span>
            </div>
            <h2 className="mt-2 font-display text-lg font-extrabold text-slate-900 sm:text-xl">
              {event.title}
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

        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              {t('eventSummary')}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{event.summary}</p>
          </div>

          <div className="rounded-xl border border-blue-200/80 bg-blue-50/70 p-4">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-800">
              <TrendingUp className="h-4 w-4 text-blue-600" />
              {t('eventBusinessImpact')}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-blue-950">{event.businessImpact}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
