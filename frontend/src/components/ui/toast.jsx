import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '../../lib/utils';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(({ title, description, variant = 'info', duration = 3500 }) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
    if (duration > 0) {
      setTimeout(() => removeToast(id), duration);
    }
    return id;
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-full max-w-sm px-4 sm:px-0 pointer-events-none">
        {toasts.map((t) => {
          const isSuccess = t.variant === 'success';
          const isError = t.variant === 'error';
          const Icon = isSuccess ? CheckCircle2 : isError ? AlertCircle : Info;
          return (
            <div
              key={t.id}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-popover backdrop-blur-md transition-all bg-surface/95 text-ink',
                isSuccess
                  ? 'border-emerald-500/35'
                  : isError
                    ? 'border-rose-500/35'
                    : 'border-edge'
              )}
            >
              <Icon
                className={cn(
                  'h-4 w-4 mt-0.5 shrink-0',
                  isSuccess
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : isError
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-accent'
                )}
              />
              <div className="min-w-0 flex-1 text-xs">
                {t.title && <p className="font-semibold text-sm leading-tight text-ink">{t.title}</p>}
                {t.description && <p className="mt-0.5 text-ink-muted leading-relaxed">{t.description}</p>}
              </div>
              <button
                type="button"
                onClick={() => removeToast(t.id)}
                className="text-ink-muted hover:text-ink p-0.5 rounded"
                aria-label="Close notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  return ctx || { toast: () => {} };
}
