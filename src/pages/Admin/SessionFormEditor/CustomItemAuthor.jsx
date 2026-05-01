import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';

const MODULES = ['D1', 'D2', 'D3', 'D4', 'D5'];
const OPTION_KEYS = ['option_a', 'option_b', 'option_c', 'option_d', 'option_e'];

// Default Likert labels per option key. The `option_*` keys themselves are
// the stable identifiers used by the scoring backend (see `keyed_answer`);
// only the display TEXT here is user-visible and gets translated. The text
// is also editable in the form, so admins can override the default in any
// language. Built lazily inside the component so t() resolves at render.
const DEFAULT_OPTION_LABEL_KEYS = {
  option_a: 'customItemAuthor.likertOptions.stronglyDisagree',
  option_b: 'customItemAuthor.likertOptions.disagree',
  option_c: 'customItemAuthor.likertOptions.neutral',
  option_d: 'customItemAuthor.likertOptions.agree',
  option_e: 'customItemAuthor.likertOptions.stronglyAgree',
};

function buildDefaultOptions(t) {
  return Object.fromEntries(
    Object.entries(DEFAULT_OPTION_LABEL_KEYS).map(([k, key]) => [k, t(key)]),
  );
}

/**
 * Modal form for authoring a custom item attached to a session-form.
 *
 * Props:
 *   open: boolean
 *   defaultModule: 'D1'..'D5'
 *   onClose(): close
 *   onSubmit(payload): submits the authored item
 */
export default function CustomItemAuthor({
  open,
  defaultModule = 'D1',
  onClose,
  onSubmit,
}) {
  const { t } = useTranslation('admin');
  const [stem, setStem] = useState('');
  const [options, setOptions] = useState(() => buildDefaultOptions(t));
  const [keyedAnswer, setKeyedAnswer] = useState('option_e');
  const [reverseScored, setReverseScored] = useState(false);
  const [module, setModule] = useState(defaultModule);
  const [dimensionId, setDimensionId] = useState('');
  const [dimensions, setDimensions] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // Reset on open
  useEffect(() => {
    if (open) {
      setStem('');
      setOptions(buildDefaultOptions(t));
      setKeyedAnswer('option_e');
      setReverseScored(false);
      setModule(defaultModule);
      setDimensionId('');
      setError(null);
    }
  }, [open, defaultModule, t]);

  // Try to load dimensions catalog (best-effort; falls back to free text)
  useEffect(() => {
    if (!open) return;
    api
      .get('/dimensions')
      .then(({ data }) => setDimensions(data || []))
      .catch(() => setDimensions([]));
  }, [open]);

  if (!open) return null;

  const updateOption = (key, value) =>
    setOptions((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!stem.trim()) {
      setError(t('customItemAuthor.validation.stemRequired'));
      return;
    }
    if (!dimensionId.trim()) {
      setError(t('customItemAuthor.validation.dimensionRequired'));
      return;
    }
    setSubmitting(true);
    setError(null);
    const payload = {
      stem: stem.trim(),
      response_options: options,
      scoring: {
        keyed_answer: keyedAnswer,
        reverse_scored: reverseScored,
      },
      dimension_id: dimensionId,
      module,
    };
    try {
      await onSubmit(payload);
      onClose && onClose();
    } catch (err) {
      setError(err?.message || t('customItemAuthor.errors.authorFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sfe-dialog-backdrop" role="dialog" aria-modal="true">
      <div className="sfe-dialog">
        <div className="sfe-dialog-header">
          <h3 className="sfe-dialog-title">{t('customItemAuthor.title')}</h3>
          <button
            type="button"
            className="sfe-icon-btn"
            onClick={onClose}
            aria-label={t('customItemAuthor.closeAriaLabel')}
          >
            ✕
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="sfe-dialog-body">
            <div className="sfe-form-row">
              <label className="sfe-form-label" htmlFor="cia-stem">
                {t('customItemAuthor.stemLabel')}
              </label>
              <textarea
                id="cia-stem"
                className="sfe-textarea"
                value={stem}
                onChange={(e) => setStem(e.target.value)}
                rows={3}
                placeholder={t('customItemAuthor.stemPlaceholder')}
              />
            </div>

            <div className="sfe-form-row">
              <span className="sfe-form-label">{t('customItemAuthor.responseOptionsLabel')}</span>
              <div className="sfe-options-grid">
                {OPTION_KEYS.map((k) => (
                  <div key={k} className="sfe-option-row">
                    <span className="sfe-option-key">{k.slice(-1).toUpperCase()}</span>
                    <input
                      className="sfe-input"
                      value={options[k] || ''}
                      onChange={(e) => updateOption(k, e.target.value)}
                      aria-label={t('customItemAuthor.optionAriaLabel', { key: k })}
                    />
                    <input
                      type="radio"
                      name="cia-keyed"
                      checked={keyedAnswer === k}
                      onChange={() => setKeyedAnswer(k)}
                      aria-label={t('customItemAuthor.keyedAnswerAriaLabel', { key: k })}
                      title={t('customItemAuthor.keyedAnswerTitle')}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="sfe-form-grid-2">
              <div className="sfe-form-row">
                <label className="sfe-form-label" htmlFor="cia-dim">
                  {t('customItemAuthor.dimensionLabel')}
                </label>
                {dimensions.length ? (
                  <select
                    id="cia-dim"
                    className="sfe-select"
                    value={dimensionId}
                    onChange={(e) => setDimensionId(e.target.value)}
                  >
                    <option value="">{t('customItemAuthor.selectPlaceholder')}</option>
                    {dimensions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code || d.name || d.id}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    id="cia-dim"
                    className="sfe-input"
                    value={dimensionId}
                    onChange={(e) => setDimensionId(e.target.value)}
                    placeholder={t('customItemAuthor.dimensionPlaceholder')}
                  />
                )}
              </div>
              <div className="sfe-form-row">
                <label className="sfe-form-label" htmlFor="cia-module">
                  {t('customItemAuthor.moduleLabel')}
                </label>
                <select
                  id="cia-module"
                  className="sfe-select"
                  value={module}
                  onChange={(e) => setModule(e.target.value)}
                >
                  {MODULES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="sfe-form-row">
              <label className="sfe-checkbox-row">
                <input
                  type="checkbox"
                  checked={reverseScored}
                  onChange={(e) => setReverseScored(e.target.checked)}
                />
                {t('customItemAuthor.reverseScoredLabel')}
              </label>
            </div>

            {error && <p className="sfe-error" style={{ padding: 0 }}>{error}</p>}
          </div>

          <div className="sfe-dialog-footer">
            <span className="sfe-dialog-count">
              {t('customItemAuthor.footerHint')}
            </span>
            <div className="sfe-footer-actions">
              <button type="button" className="sfe-btn" onClick={onClose}>
                {t('customItemAuthor.cancel')}
              </button>
              <button
                type="submit"
                className="sfe-btn sfe-btn--primary"
                disabled={submitting}
              >
                {submitting ? t('customItemAuthor.saving') : t('customItemAuthor.save')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
