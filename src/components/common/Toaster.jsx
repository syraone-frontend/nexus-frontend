import { useTranslation } from 'react-i18next';
import useToastStore from '@/store/toastStore';

const TYPE_STYLES = {
  // Syra §9.9 toast: ink surface, cream text; the icon disc carries the tone.
  success: { bar: 'bg-sy-pine text-sy-on-pine', icon: '✓' },
  error:   { bar: 'bg-[color-mix(in_srgb,var(--sy-tomato)_86%,var(--sy-brand-square))] text-sy-on-tomato', icon: '!' },
  warning: { bar: 'bg-sy-butter text-sy-on-butter', icon: '⚠' },
  info:    { bar: 'bg-[color-mix(in_srgb,var(--sy-on-ink)_18%,transparent)] text-sy-on-ink', icon: 'i' },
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
            className="pointer-events-auto flex items-start gap-3 rounded-[22px] bg-sy-ink text-sy-on-ink ps-3 pe-4 py-3 shadow-[var(--sy-shadow-pop)] animate-in slide-in-from-bottom-4 zoom-in-96 fade-in"
            style={{ animationDuration: '220ms' }}
          >
            <span
              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${s.bar} text-[13px] font-bold`}
              aria-hidden="true"
            >
              {s.icon}
            </span>
            <div className="flex-1 min-w-0 self-center text-[13.5px]">
              {toast.title && (
                <div className="font-semibold mb-0.5">{toast.title}</div>
              )}
              <div className="font-medium opacity-[.78] break-words">{toast.message}</div>
            </div>
            <button
              onClick={() => dismiss(toast.id)}
              aria-label={t('toaster.dismiss')}
              className="shrink-0 self-center text-lg leading-none opacity-65 hover:opacity-100 transition-opacity"
            >
              ×
            </button>
          </div>
        );
      })}
    </div>
  );
}
