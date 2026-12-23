import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    ({ title, description, variant = 'success', duration = 3600 }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, variant }]);
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={pushToast}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 z-[var(--z-toast)] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none font-mono"
      >
        {toasts.map((t) => {
          const Icon =
            t.variant === 'error'
              ? AlertCircle
              : t.variant === 'info'
              ? Info
              : CheckCircle2;
          const iconColor =
            t.variant === 'error'
              ? 'text-[#E86D69]'
              : t.variant === 'info'
              ? 'text-[#5BB2C9]'
              : 'text-[#12B67F]';

          return (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto rounded-[8px] border border-[#2C2C2C] bg-[#171717] text-[#F5F5F5] px-3.5 py-3 shadow-[var(--shadow-popover)] flex items-start gap-2.5 animate-modal-enter"
            >
              <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold leading-snug">{t.title}</div>
                {t.description && (
                  <div className="text-[11px] text-[#8A8A8A] mt-0.5 leading-relaxed">
                    {t.description}
                  </div>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => removeToast(t.id)}
                className="p-0.5 rounded text-[#666666] hover:text-[#F5F5F5] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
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
  return ctx || (() => {});
}
