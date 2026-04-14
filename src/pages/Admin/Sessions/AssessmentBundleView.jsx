/**
 * AssessmentBundleView — Preview-only placeholder.
 * Full styled report is owned by Salma and coming in Phase D2.
 */

export default function AssessmentBundleView({ bundle }) {
  if (!bundle) return null;

  const { scoring, domain6, role_fit, pipeline_run } = bundle;

  // Helper: get skip reason from pipeline_run.skipped_stages for a given stage key
  function skipReason(stageKey) {
    const skipped = pipeline_run?.skipped_stages ?? [];
    const entry = skipped.find((s) => s.stage === stageKey);
    return entry?.reason ?? "unknown";
  }

  return (
    <div className="abv-root">
      <p className="abv-preview-note">
        Preview view — full styled report coming in Phase D2.
      </p>

      {/* ── 1. Person Profile (D1–5) ─────────────────────────────── */}
      <details className="abv-section" open>
        <summary className="abv-summary">Person profile</summary>
        <div className="abv-section-body">
          {scoring ? (
            <>
              {/* Domains table */}
              {scoring.domains && scoring.domains.length > 0 && (
                <>
                  <p className="abv-table-label">DOMAINS</p>
                  <table className="abv-table">
                    <thead>
                      <tr>
                        <th>Domain</th>
                        <th>Score</th>
                        <th>Confidence</th>
                        <th>SEM</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scoring.domains.map((d) => (
                        <tr key={d.domain_id}>
                          <td className="abv-mono">{d.domain_id}</td>
                          <td className="abv-mono">{d.score != null ? d.score.toFixed(3) : "—"}</td>
                          <td className="abv-mono">{d.confidence != null ? d.confidence.toFixed(3) : "—"}</td>
                          <td className="abv-mono">{d.sem != null ? d.sem.toFixed(3) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}

              {/* Dimensions table */}
              {scoring.dimensions && scoring.dimensions.length > 0 && (
                <>
                  <p className="abv-table-label">DIMENSIONS</p>
                  <table className="abv-table">
                    <thead>
                      <tr>
                        <th>Dimension</th>
                        <th>Score</th>
                        <th>Confidence</th>
                        <th>SEM</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scoring.dimensions.map((d) => (
                        <tr key={d.dimension_id}>
                          <td className="abv-mono">{d.dimension_id}</td>
                          <td className="abv-mono">{d.score != null ? d.score.toFixed(3) : "—"}</td>
                          <td className="abv-mono">{d.confidence != null ? d.confidence.toFixed(3) : "—"}</td>
                          <td className="abv-mono">{d.sem != null ? d.sem.toFixed(3) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </>
          ) : (
            <p className="abv-muted">Scoring data not available.</p>
          )}
        </div>
      </details>

      {/* ── 2. Domain 6 ──────────────────────────────────────────── */}
      <details className="abv-section">
        <summary className="abv-summary">Domain 6</summary>
        <div className="abv-section-body">
          {domain6 == null ? (
            <p className="abv-muted">
              Domain 6 did not run. Reason: {skipReason("domain6")}.
            </p>
          ) : (
            <>
              {/* Primary: CAI + DII */}
              <div className="abv-d6-primary">
                <div className="abv-d6-index-block">
                  <span className="abv-mono abv-d6-label">CAI</span>
                  <span className="abv-d6-value">
                    {domain6.cai != null ? domain6.cai.toFixed(2) : "—"}
                  </span>
                  {domain6.cai_label && (
                    <span className="abv-muted abv-d6-sublabel">{domain6.cai_label}</span>
                  )}
                </div>
                <div className="abv-d6-index-block">
                  <span className="abv-mono abv-d6-label">DII</span>
                  <span className="abv-d6-value">
                    {domain6.dii != null ? domain6.dii.toFixed(2) : "—"}
                  </span>
                  {domain6.dii_label && (
                    <span className="abv-muted abv-d6-sublabel">{domain6.dii_label}</span>
                  )}
                </div>
              </div>

              {/* Secondary: 6 indices grid */}
              <div className="abv-d6-grid">
                {[
                  { key: "afi",  label: "AFI" },
                  { key: "ecfi", label: "ECFI" },
                  { key: "sii",  label: "SII" },
                  { key: "ddi",  label: "DDI" },
                  { key: "pdri", label: "PDRI" },
                  { key: "ecsi", label: "ECSI" },
                ].map(({ key, label }) => (
                  <div key={key} className="abv-d6-cell">
                    <span className="abv-mono abv-d6-cell-label">{label}</span>
                    <span className="abv-d6-cell-value">
                      {domain6[key] != null ? Number(domain6[key]).toFixed(2) : "—"}
                    </span>
                  </div>
                ))}
              </div>

              {domain6.confidence != null && (
                <p className="abv-muted abv-d6-confidence">
                  Confidence: {domain6.confidence.toFixed(3)}
                </p>
              )}
            </>
          )}
        </div>
      </details>

      {/* ── 3. Role-Fit ──────────────────────────────────────────── */}
      <details className="abv-section">
        <summary className="abv-summary">Role-Fit</summary>
        <div className="abv-section-body">
          {role_fit == null ? (
            <p className="abv-muted">
              Role-Fit did not run. Reason: {skipReason("role_fit")}.
            </p>
          ) : (
            <>
              <div className="abv-rf-header">
                <span className="abv-rf-title">{role_fit.blueprint_title ?? "—"}</span>
                <span className="abv-mono abv-rf-overall">
                  Overall fit: {role_fit.overall_fit != null ? role_fit.overall_fit.toFixed(2) : "—"}
                </span>
                {role_fit.fit_band && (
                  <span className="abv-badge abv-badge--fit">{role_fit.fit_band}</span>
                )}
                {role_fit.validity_tier && (
                  <span className="abv-badge abv-badge--validity">{role_fit.validity_tier}</span>
                )}
              </div>

              {role_fit.dimensions && role_fit.dimensions.length > 0 && (
                <table className="abv-table">
                  <thead>
                    <tr>
                      <th>Dimension</th>
                      <th>Candidate</th>
                      <th>Target</th>
                      <th>Fit</th>
                      <th>Weight</th>
                    </tr>
                  </thead>
                  <tbody>
                    {role_fit.dimensions.map((d) => (
                      <tr key={d.dimension_id}>
                        <td className="abv-mono">{d.dimension_id}</td>
                        <td className="abv-mono">{d.candidate != null ? d.candidate.toFixed(3) : "—"}</td>
                        <td className="abv-mono">{d.target != null ? d.target.toFixed(3) : "—"}</td>
                        <td className="abv-mono">{d.fit != null ? d.fit.toFixed(3) : "—"}</td>
                        <td className="abv-mono">{d.weight != null ? d.weight.toFixed(3) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
        </div>
      </details>
    </div>
  );
}
