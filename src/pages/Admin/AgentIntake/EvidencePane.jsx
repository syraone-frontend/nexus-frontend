import { INTAKE_CATEGORIES } from '@/constants/intakeCategories';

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
  const captured = INTAKE_CATEGORIES.filter(
    (c) => c.key !== currentStage && isPopulated(evidence[c.key])
  ).length;

  return (
    <>
      <header className="ai-right-header">
        <h2 className="ai-right-title">Evidence Captured</h2>
        <span className="ai-evidence-count">{captured}&nbsp;/&nbsp;10 complete</span>
      </header>
      <div className="ai-evidence-list" role="list">
        {INTAKE_CATEGORIES.map((cat) => {
          const catEvidence = evidence[cat.key];
          const isInProgress = cat.key === currentStage;
          const isCaptured = !isInProgress && isPopulated(catEvidence);
          const statusClass = isInProgress ? 'in-progress' : isCaptured ? 'captured' : 'pending';
          const pillLabel = isInProgress ? 'In Progress' : isCaptured ? 'Captured' : 'Pending';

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
                    {renderKV(catEvidence)}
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
function renderKV(obj) {
  const entries = Object.entries(obj).filter(([, v]) => {
    if (v === null || v === undefined) return false;
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'string') return v.trim().length > 0;
    return true;
  });

  return entries.map(([key, value]) => {
    let display;
    if (Array.isArray(value)) {
      const slice = value.slice(0, 3);
      display = slice.join(', ') + (value.length > 3 ? '\u2026' : '');
    } else {
      display = String(value);
    }
    return (
      <>
        <span key={`k-${key}`} className="ai-ev-key">{key.replace(/_/g, '\u202F')}</span>
        <span key={`v-${key}`} className="ai-ev-val">{display}</span>
      </>
    );
  });
}

export default EvidencePane;
