import { useTranslation } from 'react-i18next';
import useToastStore from '@/store/toastStore';

const TYPE_STYLES = {
  success: { bar: 'bg-emerald-400', text: 'text-emerald-300', border: 'border-emerald-400/30', bg: 'bg-emerald-400/5', icon: '✓' },
  error:   { bar: 'bg-rose-400',    text: 'text-rose-300',    border: 'border-rose-400/30',    bg: 'bg-rose-400/5',    icon: '!' },
  warning: { bar: 'bg-amber-400',   text: 'text-amber-300',   border: 'border-amber-400/30',   bg: 'bg-amber-400/5',   icon: '⚠' },
  info:    { bar: 'bg-cyan-400',    text: 'text-cyan-300',    border: 'border-cyan-400/30',    bg: 'bg-cyan-400/5',    icon: 'i' },
};

export default function Toaster() {
  const { t } = useTranslation('common');
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none w-[360px] max-w-[calc(100vw-2rem)]">
      {toasts.map((toast) => {
        const s = TYPE_STYLES[toast.type] || TYPE_STYLES.info;
        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-lg border ${s.border} ${s.bg} backdrop-blur-md px-4 py-3 shadow-lg animate-in slide-in-from-right-4 fade-in`}
            style={{ animationDuration: '220ms' }}
          >
            <span
              className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${s.bar} text-[13px] font-bold text-[var(--surface-base)]`}
              aria-hidden="true"
            >
              {s.icon}
            </span>
            <div className={`flex-1 min-w-0 text-sm ${s.text}`}>
              {toast.title && (
                <div className="font-semibold text-[var(--text-primary)] mb-0.5">{toast.title}</div>
              )}
              <div className="text-[var(--text-secondary)] break-words">{toast.message}</div>
            </div>
            <button
              onClick={() => dismiss(toast.id)}
              aria-label={t('toaster.dismiss')}
              className="shrink-0 text-[var(--text-faint)] hover:text-[var(--text-primary)] text-lg leading-none transition-colors"
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
