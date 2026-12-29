import { useEffect, type ReactNode } from 'react';
import { Download, FileSpreadsheet, Info, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface ChartModalShellProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  onDownloadPng?: () => void;
  onDownloadCsv?: () => void;
  onOpenMethodology?: () => void;
  headerRight?: ReactNode;
  children: ReactNode;
}

export function ChartModalShell({
  open,
  title,
  subtitle,
  onClose,
  onDownloadPng,
  onDownloadCsv,
  onOpenMethodology,
  headerRight,
  children,
}: ChartModalShellProps) {
  const { isZh, t } = useI18n();

  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 backdrop-blur-xs sm:items-center sm:p-4 lg:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${t('enlargeChart')}: ${title}`}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" />

        {/* Sticky Modal Header */}
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:flex-row sm:items-start sm:px-6 sm:py-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-1.5">
              {onOpenMethodology ? (
                <button
                  type="button"
                  onClick={onOpenMethodology}
                  className="group/title inline-flex items-start gap-1.5 text-left font-display text-base font-extrabold text-slate-900 hover:text-blue-700 sm:text-xl"
                >
                  <span>{title}</span>
                  <Info className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition group-hover/title:text-blue-600" />
                </button>
              ) : (
                <h2 className="font-display text-base font-extrabold text-slate-900 sm:text-xl">
                  {title}
                </h2>
              )}
            </div>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{subtitle}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {headerRight}

            {onDownloadPng && (
              <button
                type="button"
                onClick={onDownloadPng}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                title={isZh ? '下載高解像度 PNG 圖表' : 'Download high-resolution PNG image'}
              >
                <Download className="h-3.5 w-3.5 text-blue-600" />
                <span>{t('downloadPng')}</span>
              </button>
            )}

            {onDownloadCsv && (
              <button
                type="button"
                onClick={onDownloadCsv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                title={isZh ? '下載圖表 CSV 數據' : 'Download chart data as CSV'}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                <span>{t('downloadCsv')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-800"
              aria-label={t('close')}
              title={`${t('close')} (Esc)`}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Modal Body */}
        <div className="overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">{children}</div>
      </div>
    </div>
  );
}
