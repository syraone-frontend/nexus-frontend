import "./GateReportPanel.css";
import { useTranslation } from "react-i18next";
import { ValidityTierPill } from "@/components/ValidityTierPill";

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
  const { t } = useTranslation("admin");
  const status = getStatus(check, report);
  // Falls back to the raw check name (a backend ID) for unknown checks.
  const label = t(`blueprint_gateReport.checks.${check.name}`, {
    defaultValue: check.name,
  });
  const statusLabel = t(`blueprint_gateReport.status.${status.toLowerCase()}`, {
    defaultValue: status,
  });

  return (
    <div className="grp-check-row">
      <div className="grp-check-row-header">
        <span className="grp-check-name">{label}</span>
        <span className={`grp-status-badge grp-status-badge--${status.toLowerCase()}`}>
          {statusLabel}
        </span>
      </div>
      {check.remediation && (
        <p className="grp-remediation">{check.remediation}</p>
      )}
      <details className="grp-details">
        <summary className="grp-details-summary">{t("blueprint_gateReport.details")}</summary>
        {/* Raw JSON dump kept untranslated — operator-facing debug data. */}
        <pre className="grp-details-pre">{JSON.stringify(check.details, null, 2)}</pre>
      </details>
    </div>
  );
}

export function GateReportPanel({ report, loading, error }) {
  const { t } = useTranslation("admin");
  const dash = t("blueprint_gateReport.metrics.missingValue");

  return (
    <div className="grp-panel">
      {/* Header */}
      <div className="grp-header">
        <span className="grp-title">{t("blueprint_gateReport.heading")}</span>
        {report && <ValidityTierPill tier={report.validity_tier} />}
      </div>

      {/* Loading state */}
      {loading && (
        <div className="grp-loading">
          <span className="grp-loading-dot" />
          <span className="grp-loading-dot" />
          <span className="grp-loading-dot" />
          <span className="grp-loading-text">{t("blueprint_gateReport.loading")}</span>
        </div>
      )}

      {/* Error state */}
      {!loading && error && (
        <p className="grp-error">{t("blueprint_gateReport.errorPrefix", { message: error.message })}</p>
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
              {t("blueprint_gateReport.metrics.relevanceMean", {
                value: report.relevance_mean != null ? report.relevance_mean.toFixed(2) : dash,
              })}
            </span>
            <span className="grp-metric">
              {t("blueprint_gateReport.metrics.agreementMean", {
                value: report.agreement_mean != null ? report.agreement_mean.toFixed(2) : dash,
              })}
            </span>
            <span className="grp-metric">
              {t("blueprint_gateReport.metrics.evidenceE", {
                value: report.evidence_quality_e != null ? report.evidence_quality_e.toFixed(2) : dash,
              })}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
