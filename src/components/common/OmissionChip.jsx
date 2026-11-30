/**
 * OmissionChip.jsx
 * Displays an omission code + explanatory text in a muted info box.
 * Dark mode optimized.
 */

import { useTranslation } from 'react-i18next';

export default function OmissionChip({ code, text }) {
  const { t } = useTranslation('common');
  return (
    <div className="flex items-start gap-2.5 rounded-[14px] bg-sy-well px-3.5 py-2.5">
      <svg
        className="mt-0.5 size-3.5 shrink-0 text-sy-faint"
        viewBox="0 0 16 16"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-2.75a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0V6a.75.75 0 0 1 .75-.75ZM8 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"
        />
      </svg>

      <div className="flex min-w-0 flex-col gap-0.5">
        {code && (
          <span className="text-[11px] font-bold tracking-[.06em] text-sy-muted uppercase [html[lang=ar]_&]:normal-case tabular-nums">
            {code}
          </span>
        )}
        {text && (
          <span className="text-[12.5px] [html[lang=ar]_&]:text-[14px] leading-snug text-sy-muted">{text}</span>
        )}
        {!code && !text && (
          <span className="text-[12.5px] [html[lang=ar]_&]:text-[14px] text-sy-muted italic">
            {t('omission.scoreUnavailable')}
          </span>
        )}
      </div>
    </div>
  );
}
