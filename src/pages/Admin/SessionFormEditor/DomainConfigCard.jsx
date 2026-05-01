import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * DomainConfigCard — one-per-domain control surface used at the top of
 * SessionFormEditor. Shows current question count, minute budget, and
 * a running summary; fires onChange({target_count?, time_seconds?}) when
 * either input is committed.
 *
 * Props:
 *   module          "D1" .. "D5"
 *   label           optional human-readable label (e.g. "D2 · Cognitive")
 *   count           current item count (controlled)
 *   timeSeconds     current timer in seconds (controlled)
 *   disabled        when true, inputs are read-only (locked form)
 *   onChange        async ({target_count?, time_seconds?}) => void
 *   expanded        when true, a chevron rotates and card reads as expanded
 *   onToggle        optional click handler for the card header (expand/collapse)
 */

function clamp(value, lo, hi) {
  const n = Number(value);
  if (Number.isNaN(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

export default function DomainConfigCard({
  module,
  label,
  count = 0,
  timeSeconds = 0,
  disabled = false,
  onChange,
  expanded = false,
  onToggle,
}) {
  const { t } = useTranslation('admin');
  const [localCount, setLocalCount] = useState(count);
  const [localMinutes, setLocalMinutes] = useState(
    Math.round((timeSeconds || 0) / 60)
  );
  const [busy, setBusy] = useState(false);

  // Sync from props when parent refetches.
  useEffect(() => {
    setLocalCount(count);
  }, [count]);
  useEffect(() => {
    setLocalMinutes(Math.round((timeSeconds || 0) / 60));
  }, [timeSeconds]);

  const lookupKey = `sessionFormEditor.domainCard.labels.${(module || '').toLowerCase()}`;
  const displayLabel = label || t(lookupKey, { defaultValue: module });

  const commitCount = async (next) => {
    const clamped = clamp(next, 0, 30);
    if (clamped === count) {
      setLocalCount(clamped);
      return;
    }
    setBusy(true);
    try {
      await onChange?.({ target_count: clamped });
    } finally {
      setBusy(false);
    }
  };

  const commitMinutes = async (next) => {
    const clamped = clamp(next, 0, 240);
    const newSeconds = clamped * 60;
    if (newSeconds === timeSeconds) {
      setLocalMinutes(clamped);
      return;
    }
    setBusy(true);
    try {
      await onChange?.({ time_seconds: newSeconds });
    } finally {
      setBusy(false);
    }
  };

  const stepCount = async (delta) => {
    if (disabled || busy) return;
    await commitCount(clamp(localCount + delta, 0, 30));
  };

  const readOnly = disabled || busy;

  return (
    <div
      className={`dcc${expanded ? ' dcc--expanded' : ''}${disabled ? ' dcc--disabled' : ''}`}
      data-testid={`dcc-${module}`}
    >
      <button
        type="button"
        className="dcc-head"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={`dcc-body-${module}`}
      >
        <div className="dcc-head-left">
          <span className="dcc-module">{module}</span>
          <span className="dcc-label">{displayLabel}</span>
        </div>
        <span className="dcc-head-right">
          <span className="dcc-summary">
            {t('sessionFormEditor.domainCard.summary', {
              count: localCount,
              minutes: localMinutes,
            })}
          </span>
          <span className="dcc-caret" aria-hidden="true">
            {expanded ? '▾' : '▸'}
          </span>
        </span>
      </button>

      <div className="dcc-controls" id={`dcc-controls-${module}`}>
        <div className="dcc-field">
          <label htmlFor={`dcc-count-${module}`} className="dcc-field-label">
            {t('sessionFormEditor.domainCard.questionsLabel')}
          </label>
          <div className="dcc-stepper">
            <button
              type="button"
              className="dcc-step-btn"
              onClick={() => stepCount(-1)}
              disabled={readOnly || localCount <= 0}
              aria-label={t('sessionFormEditor.domainCard.decreaseAriaLabel', { module })}
            >
              −
            </button>
            <input
              id={`dcc-count-${module}`}
              className="dcc-step-input"
              type="number"
              min={0}
              max={30}
              value={localCount}
              disabled={readOnly}
              onChange={(e) => setLocalCount(Number(e.target.value))}
              onBlur={() => commitCount(localCount)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              data-testid={`dcc-count-input-${module}`}
            />
            <button
              type="button"
              className="dcc-step-btn"
              onClick={() => stepCount(1)}
              disabled={readOnly || localCount >= 30}
              aria-label={t('sessionFormEditor.domainCard.increaseAriaLabel', { module })}
            >
              +
            </button>
          </div>
        </div>

        <div className="dcc-field">
          <label htmlFor={`dcc-mins-${module}`} className="dcc-field-label">
            {t('sessionFormEditor.domainCard.timeLimitLabel')}
          </label>
          <div className="dcc-time">
            <input
              id={`dcc-mins-${module}`}
              className="dcc-time-input"
              type="number"
              min={0}
              max={240}
              value={localMinutes}
              disabled={readOnly}
              onChange={(e) => setLocalMinutes(Number(e.target.value))}
              onBlur={() => commitMinutes(localMinutes)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur();
              }}
              data-testid={`dcc-mins-input-${module}`}
            />
            <span className="dcc-time-unit">{t('sessionFormEditor.domainCard.minuteSuffix')}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
