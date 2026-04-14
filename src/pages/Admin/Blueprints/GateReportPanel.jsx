import "./GateReportPanel.css";
import { ValidityTierPill } from "@/components/ValidityTierPill";

const CHECK_LABELS = {
  relevance:        "Relevance",
  two_source:       "Two-source rule",
  rationale:        "Rationale",
  agreement:        "Reviewer agreement",
  evidence_quality: "Evidence quality",
};

/**
 * Determine the badge status for a single check row.
 * WARN is used exclusively for the evidence_quality check when:
 *   passed=true AND severity="downgrade" AND report.evidence_quality_e < 0.5
 */
function getStatus(check, report) {
  if (
    check.name === "evidence_quality" &&
    check.passed === true &&
    check.severity === "downgrade" &&
    report.evidence_quality_e != null &&
    report.evidence_quality_e < 0.5
  ) {
    return "WARN";
  }
  return check.passed ? "PASS" : "FAIL";
}

function CheckRow({ check, report }) {
  const status = getStatus(check, report);
  const label = CHECK_LABELS[check.name] || check.name;

  return (
    <div className="grp-check-row">
      <div className="grp-check-row-header">
        <span className="grp-check-name">{label}</span>
        <span className={`grp-status-badge grp-status-badge--${status.toLowerCase()}`}>
          {status}
        </span>
      </div>
      {check.remediation && (
        <p className="grp-remediation">{check.remediation}</p>
      )}
      <details className="grp-details">
        <summary className="grp-details-summary">Details</summary>
        <pre className="grp-details-pre">{JSON.stringify(check.details, null, 2)}</pre>
      </details>
    </div>
  );
}

export function GateReportPanel({ report, loading, error }) {
  return (
    <div className="grp-panel">
      {/* Header */}
      <div className="grp-header">
        <span className="grp-title">Verification Gates</span>
        {report && <ValidityTierPill tier={report.validity_tier} />}
      </div>

      {/* Loading state */}
      {loading && (
        <div className="grp-loading">
          <span className="grp-loading-dot" />
          <span className="grp-loading-dot" />
          <span className="grp-loading-dot" />
          <span className="grp-loading-text">Running gate check…</span>
        </div>
      )}

      {/* Error state */}
      {!loading && error && (
        <p className="grp-error">Gate check failed: {error.message}</p>
      )}

      {/* Check rows */}
      {!loading && !error && report && (
        <>
          <div className="grp-checks">
            {report.checks.map((check) => (
              <CheckRow key={check.name} check={check} report={report} />
            ))}
          </div>

          {/* Footer metrics */}
          <div className="grp-footer">
            <span className="grp-metric">
              RELEVANCE MEAN · {report.relevance_mean != null ? report.relevance_mean.toFixed(2) : "—"}
            </span>
            <span className="grp-metric">
              AGREEMENT MEAN · {report.agreement_mean != null ? report.agreement_mean.toFixed(2) : "—"}
            </span>
            <span className="grp-metric">
              EVIDENCE E · {report.evidence_quality_e != null ? report.evidence_quality_e.toFixed(2) : "—"}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
