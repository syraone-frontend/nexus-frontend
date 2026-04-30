import { useTranslation } from 'react-i18next';

export default function LoadingSpinner({ text }) {
  const { t } = useTranslation('common');
  const label = text ?? t('loadingSpinner.loading');
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex flex-col items-center justify-center py-20"
    >
      <div aria-hidden="true" className="w-8 h-8 border-2 border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin mb-4" />
      <p className="text-sm text-[var(--text-faint)]">{label}</p>
    </div>
  );
}
