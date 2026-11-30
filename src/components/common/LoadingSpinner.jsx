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
      <div aria-hidden="true" className="w-8 h-8 border-[2.5px] border-sy-well border-t-sy-text rounded-full animate-spin mb-4" />
      <p className="text-[13px] text-sy-muted">{label}</p>
    </div>
  );
}
