/**
 * Disclaimer.jsx
 * Renders the report disclaimer list. Dark mode optimized.
 */

import { useTranslation } from 'react-i18next';

export default function Disclaimer({ items = [] }) {
  const { t } = useTranslation('common');
  if (!items || items.length === 0) return null;

  return (
    <footer
      className="mt-10 border-t border-[var(--divider)] pt-6 pb-4"
      aria-label={t('disclaimer.ariaLabel')}
    >
      <div className="flex items-start gap-3">
        <svg
          className="mt-0.5 size-3.5 shrink-0 text-[var(--text-mute2)]"
          viewBox="0 0 16 16"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M8 1a3.5 3.5 0 0 0-3.5 3.5V6H4a1 1 0 0 0-1 1v7a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-.5V4.5A3.5 3.5 0 0 0 8 1Zm2 5V4.5a2 2 0 1 0-4 0V6h4Zm-2 2.75a.75.75 0 0 1 .75.75v2.5a.75.75 0 0 1-1.5 0V9.5A.75.75 0 0 1 8 8.75Z"
          />
        </svg>

        <div className="flex-1 space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--text-mute2)]">
            {t('disclaimer.heading')}
          </p>
          <ul className="space-y-1.5 list-none">
            {items.map((item, idx) => (
              <li
                key={idx}
                className="text-[11px] leading-relaxed text-[var(--text-faint)]"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
