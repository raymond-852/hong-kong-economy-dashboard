import { useEffect, useState } from 'react';
import { ExternalLink, Loader2, Shield, X } from 'lucide-react';
import { GOOGLE_FORM_URL } from '../config/feedback';
import { useI18n } from '../i18n/I18nContext';

export function getGoogleFormEmbedUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.includes('embedded=true')) return trimmed;
  return `${trimmed}${trimmed.includes('?') ? '&' : '?'}embedded=true`;
}

export interface FeedbackModalProps {
  open: boolean;
  onClose: () => void;
  logoPath?: string;
}

export function FeedbackModal({
  open,
  onClose,
  logoPath = 'images/feedback-logo.png',
}: FeedbackModalProps) {
  const { isZh, t } = useI18n();
  const [iframeLoaded, setIframeLoaded] = useState(false);

  const formUrl = GOOGLE_FORM_URL.trim();
  const embedUrl = getGoogleFormEmbedUrl(formUrl);
  const logoSrc = `${import.meta.env.BASE_URL}${logoPath.replace(/^\/+/, '')}`;
  const title = t('feedbackTitle');
  const subtitle = t('feedbackSubtitle');

  useEffect(() => {
    if (!open) return;
    setIframeLoaded(false);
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
      aria-label={title}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" />

        {/* Sticky Modal Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <img
              src={logoSrc}
              alt={title}
              className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 bg-white p-1 object-contain shadow-2xs"
            />
            <div className="min-w-0">
              <h2 className="font-display text-base font-extrabold text-slate-900 sm:text-lg">
                {title}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{subtitle}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {formUrl && (
              <a
                href={formUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5 text-emerald-600" />
                <span className="hidden sm:inline">{t('feedbackOpenExternal')}</span>
              </a>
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

        {/* Private Inbox Banner */}
        <div className="flex items-center gap-2 border-b border-emerald-100 bg-emerald-50/70 px-4 py-2 text-[11px] font-medium text-emerald-800 sm:px-6">
          <Shield className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>{t('feedbackPrivacyBanner')}</span>
        </div>

        {/* Scrollable Modal Body */}
        <div className="relative flex-1 overflow-y-auto p-4 sm:p-5">
          {embedUrl ? (
            <div className="relative h-[68vh] min-h-[480px] w-full overflow-hidden rounded-xl border border-slate-200 bg-white">
              {!iframeLoaded && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white text-slate-600">
                  <Loader2 className="h-6 w-6 animate-spin text-emerald-600" />
                  <p className="mt-2 text-xs font-medium">{t('feedbackLoading')}</p>
                </div>
              )}
              <iframe
                src={embedUrl}
                title={title}
                className="h-full w-full border-0"
                onLoad={() => setIframeLoaded(true)}
              >
                {t('feedbackLoading')}
              </iframe>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-12 text-center">
              <img
                src={logoSrc}
                alt={title}
                className="h-14 w-14 rounded-2xl border border-slate-200 bg-white p-1.5 object-contain shadow-2xs"
              />
              <h3 className="mt-4 text-sm font-bold text-slate-900">
                {t('feedbackReadyTitle')}
              </h3>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-600">
                {isZh ? (
                  <>
                    將已發布的 Google 表單填寫連結貼上至{' '}
                    <code className="rounded bg-white px-1.5 py-0.5 font-mono text-emerald-700 ring-1 ring-slate-200">
                      src/config/feedback.ts
                    </code>{' '}
                    內的 <code>GOOGLE_FORM_URL</code>，即可啟用私密意見收集表單。
                  </>
                ) : (
                  <>
                    Paste your published Google Form responder link into{' '}
                    <code className="rounded bg-white px-1.5 py-0.5 font-mono text-emerald-700 ring-1 ring-slate-200">
                      src/config/feedback.ts
                    </code>{' '}
                    (<code>GOOGLE_FORM_URL</code>) to activate the live private inbox.
                  </>
                )}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
