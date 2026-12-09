import React, { useEffect, useId, useState } from 'react';
import { Check, Info, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { useI18n } from '../i18n';

export interface ParameterInfoContent {
  badge: string;
  title: string;
  meaning: string;
  configure: string;
  scale?: string;
}

interface InfoButtonProps {
  info: ParameterInfoContent;
  size?: 'sm' | 'md';
  tone?: 'default' | 'subtle';
  className?: string;
}

export const InfoButton: React.FC<InfoButtonProps> = ({
  info,
  size = 'sm',
  tone = 'default',
  className = '',
}) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    if (!open) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const iconSize = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';
  const btnPadding = size === 'md' ? 'p-1.5 min-h-[34px] min-w-[34px]' : 'p-1 min-h-[28px] min-w-[28px]';
  const colorClasses =
    tone === 'subtle'
      ? 'text-slate-400 hover:text-blue-600 hover:bg-blue-50/80'
      : 'text-slate-500 hover:text-blue-700 hover:bg-blue-50';

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        className={`inline-flex items-center justify-center rounded-full transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/40 ${btnPadding} ${colorClasses} ${className}`}
        aria-label={`${t.info.openInfoPrefix} ${info.title}`}
        title={info.title}
      >
        <Info className={iconSize} />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={descId}
          onClick={(e) => {
            e.stopPropagation();
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            className="w-full max-w-md max-h-[85dvh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 pt-4 pb-3 border-b border-slate-100 flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-start gap-3 min-w-0">
                <span className="h-9 w-9 rounded-xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                  <Info className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <span className="inline-block text-[11px] font-semibold uppercase tracking-wide text-blue-700">
                    {info.badge}
                  </span>
                  <h2
                    id={titleId}
                    className="text-base font-bold text-slate-900 leading-snug break-words"
                  >
                    {info.title}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-2 -mr-2 text-slate-400 hover:text-slate-700 rounded-lg min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
                aria-label={t.info.gotIt}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div id={descId} className="p-5 overflow-y-auto overscroll-contain space-y-4">
              <div className="space-y-1.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>{t.info.meaningLabel}</span>
                </p>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {info.meaning}
                </p>
              </div>

              {info.scale && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 space-y-1">
                  <p className="text-[11px] font-semibold text-slate-700">
                    {t.info.scaleLabel}
                  </p>
                  <p className="font-mono text-[11px] sm:text-xs text-slate-700 leading-relaxed">
                    {info.scale}
                  </p>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 space-y-1.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{t.info.configureLabel}</span>
                </p>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {info.configure}
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 pt-3 pb-safe-footer border-t border-slate-100 bg-white flex items-center justify-end shrink-0">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-slate-800 active:scale-[0.98] transition-all min-h-[40px]"
              >
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{t.info.gotIt}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
