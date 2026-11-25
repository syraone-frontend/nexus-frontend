import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { useIntakeCategories } from '@/constants/intakeCategories';
import { formatField } from './evidenceSummary';

/**
 * EvidencePane — right rail of the Agent Intake flow.
 *
 * Props:
 *   evidence     — object keyed by category key (may be null/undefined)
 *   currentStage — string matching one of the INTAKE_CATEGORIES keys
 *
 * Status logic:
 *   IN PROGRESS  — category.key === currentStage  (beats CAPTURED)
 *   CAPTURED     — evidence[key] exists with at least one populated field
 *   PENDING      — otherwise
 *
 * Styling classes are defined in AgentIntake.css (scoped under .ai-shell).
 */
export function EvidencePane({ evidence = {}, currentStage }) {
  const { t } = useTranslation('admin');
  const intakeCategories = useIntakeCategories();
  const captured = intakeCategories.filter(
    (c) => c.key !== currentStage && isPopulated(evidence[c.key])
  ).length;

  return (
    <>
      <header className="ai-right-header">
        <h2 className="ai-right-title">{t('agentIntake.evidence.heading')}</h2>
        <span className="ai-evidence-count">{t('agentIntake.evidence.progress', { captured })}</span>
      </header>
      <div className="ai-evidence-list" role="list">
        {intakeCategories.map((cat) => {
          const catEvidence = evidence[cat.key];
          const isInProgress = cat.key === currentStage;
          const isCaptured = !isInProgress && isPopulated(catEvidence);
          const statusClass = isInProgress ? 'in-progress' : isCaptured ? 'captured' : 'pending';
          const pillLabel = isInProgress
            ? t('agentIntake.evidence.status.inProgress')
            : isCaptured
            ? t('agentIntake.evidence.status.captured')
            : t('agentIntake.evidence.status.pending');

          const showBody = isInProgress || isCaptured;

          return (
            <div
              key={cat.key}
              className={`ai-evidence-row ${statusClass}`}
              role="listitem"
            >
              <div className="ai-evidence-row-header">
                <div className="ai-evidence-row-left">
                  <span className="ai-evidence-row-num">{cat.num}</span>
                  <span className="ai-evidence-row-name">{cat.name}</span>
                </div>
                <span className={`ai-status-pill ${statusClass}`}>{pillLabel}</span>
              </div>

              {showBody && catEvidence && (
                <div className="ai-evidence-body">
                  <div className="ai-evidence-kv">
                    {renderKV(catEvidence, t)}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

/** Returns true if obj has at least one non-null, non-empty field. */
function isPopulated(obj) {
  if (!obj || typeof obj !== 'object') return false;
  return Object.values(obj).some((v) => {
    if (v === null || v === undefined) return false;
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'string') return v.trim().length > 0;
    return true;
  });
}

/**
 * Render key-value pairs from an evidence object.
 * Arrays are truncated to 3 items with an ellipsis suffix.
 */
function renderKV(obj, t) {
  const entries = Object.entries(obj).filter(([, v]) => {
    if (v === null || v === undefined) return false;
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'string') return v.trim().length > 0;
    return true;
  });

  const labelOfItem = (item) => {
    if (item == null) return '';
    if (typeof item === 'string' || typeof item === 'number') return String(item);
    if (typeof item === 'object') {
      return (
        item.name ||
        item.label ||
        item.title ||
        item.duty ||
        item.description ||
        item.text ||
        item.value ||
        JSON.stringify(item)
      );
    }
    return String(item);
  };

  return entries.map(([key, value]) => {
    let display;
    if (Array.isArray(value)) {
      // Enum codes (context flags) through the shared formatter (BUG-57).
      const slice = value
        .slice(0, 3)
        .map((it) => (it !== null && typeof it === 'object' ? labelOfItem(it) : formatField(key, [it], t)))
        .filter(Boolean);
      display = slice.join(', ') + (value.length > 3 ? '\u2026' : '');
    } else if (value && typeof value === 'object') {
      display = labelOfItem(value);
    } else if (typeof value === 'boolean') {
      display = t(value ? 'agentIntake.evidence.yes' : 'agentIntake.evidence.no');
    } else {
      // Scales read "Autonomy level 2/5", work mode / level / years get their
      // EN/AR labels instead of the raw captured value (BUG-57).
      display = formatField(key, value, t, { inline: false });
    }
    return (
      <Fragment key={key}>
        <span className="ai-ev-key">{t(`agentIntake.evidence.keys.${key}`, { defaultValue: key.replace(/_/g, '\u202F') })}</span>
        <span className="ai-ev-val">{display}</span>
      </Fragment>
    );
  });
}

export default EvidencePane;
