import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastTone = 'success' | 'info' | 'error';

export interface ToastOptions {
  durationMs?: number;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastItem {
  id: string;
  message: string;
  tone: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone, options?: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue>({
  notify: () => {},
});

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, tone: ToastTone = 'success', options?: ToastOptions) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [
        ...prev.slice(-2),
        {
          id,
          message,
          tone,
          actionLabel: options?.actionLabel,
          onAction: options?.onAction,
        },
      ]);
      const timer = window.setTimeout(() => {
        dismiss(id);
      }, options?.durationMs ?? 3200);
      timersRef.current.set(id, timer);
    },
    [dismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}

      {toasts.length > 0 && (
        <div
          className="fixed top-[calc(3.5rem+env(safe-area-inset-top,0px))] md:top-20 left-4 right-4 sm:left-auto sm:right-6 sm:w-[26rem] z-[80] flex flex-col gap-2 pointer-events-none"
          aria-live="polite"
          aria-atomic="false"
        >
          {toasts.map((toast) => {
            const isError = toast.tone === 'error';
            const isInfo = toast.tone === 'info';
            return (
              <div
                key={toast.id}
                role="status"
                className={`pointer-events-auto flex items-center justify-between gap-2.5 rounded-xl border px-4 py-3 shadow-lg backdrop-blur-md transition-all ${
                  isError
                    ? 'border-red-200 bg-red-50/95 text-red-900'
                    : isInfo
                      ? 'border-blue-200 bg-white/95 text-slate-900'
                      : 'border-emerald-200 bg-white/95 text-slate-900'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {isError ? (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  ) : isInfo ? (
                    <Info className="w-4 h-4 text-blue-600 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  <span className="text-xs sm:text-sm font-medium leading-snug break-words">
                    {toast.message}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {toast.actionLabel && toast.onAction && (
                    <button
                      type="button"
                      onClick={() => {
                        const cb = toast.onAction;
                        dismiss(toast.id);
                        cb?.();
                      }}
                      className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap min-h-[32px]"
                    >
                      {toast.actionLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => dismiss(toast.id)}
                    className="p-1.5 -mr-1.5 text-slate-400 hover:text-slate-700 rounded-lg min-h-[36px] min-w-[36px] flex items-center justify-center shrink-0"
                    aria-label="Dismiss notification"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
};

export function useToast() {
  return useContext(ToastContext);
}
