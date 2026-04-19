/**
 * AssessmentBundleView — Preview-only placeholder.
 * Full styled report is owned by Salma and coming in Phase D2.
 */

const SKIP_REASON_LABELS = {
  no_blueprint: "No role blueprint is assigned to this session.",
  blueprint_not_approved: "The assigned blueprint has not been approved yet.",
};

function RoleFitSkipped({ reason }) {
  const label = SKIP_REASON_LABELS[reason] ?? `Role-Fit did not run (${reason}).`;
  return <p className="abv-muted">{label}</p>;
}

const FIT_BAND_META = {
  "Strong Fit":      { color: "#22c55e", verdict: "Recommended — candidate meets or exceeds all key role targets." },
  "Good Fit":        { color: "#84cc16", verdict: "Suitable — candidate meets most role targets with minor gaps." },
  "Conditional Fit": { color: "#f59e0b", verdict: "Conditional — candidate meets some targets; gaps should be addressed in interview." },
  "Weak Fit":        { color: "#ef4444", verdict: "Not recommended — significant gaps across key role dimensions." },
};

function RoleFitResult({ role_fit }) {
  const score = role_fit.overall_fit_score;
  const band  = role_fit.fit_band;
  const meta  = band ? (FIT_BAND_META[band] ?? null) : null;

  // Split dimensions by fit score: >= 0.7 = strength, < 0.7 = gap
  const FIT_THRESHOLD = 0.7;
  const above = (role_fit.dimensions ?? []).filter((d) => (d.fit ?? 0) >= FIT_THRESHOLD);
  const below = (role_fit.dimensions ?? []).filter((d) => (d.fit ?? 0) < FIT_THRESHOLD);

  return (
    <>
      {/* Verdict banner */}
      <div className="abv-rf-verdict" style={{ borderLeftColor: meta?.color ?? "#6b7280" }}>
        <div className="abv-rf-verdict-top">
          <span className="abv-rf-title">{role_fit.blueprint_title ?? "Role Blueprint"}</span>
          <div className="abv-rf-badges">
            {band && (
              <span className="abv-badge abv-badge--fit" style={{ background: meta?.color ?? "#6b7280" }}>
                {band}
              </span>
            )}
            {score != null && (
              <span className="abv-mono abv-rf-overall">
                {(score * 100).toFixed(0)}% fit
              </span>
            )}
          </div>
        </div>
        {meta && <p className="abv-rf-verdict-text">{meta.verdict}</p>}
      </div>

      {/* Why narrative */}
      {(above.length > 0 || below.length > 0) && (
        <div className="abv-rf-narrative">
          {above.length > 0 && (
            <p className="abv-rf-narrative-row abv-rf-narrative--above">
              <strong>Strengths ({above.length}):</strong>{" "}
              {above.map((d) => d.dimension_id).join(", ")}
            </p>
          )}
          {below.length > 0 && (
            <p className="abv-rf-narrative-row abv-rf-narrative--below">
              <strong>Gaps ({below.length}):</strong>{" "}
              {below.map((d) => d.dimension_id).join(", ")}
            </p>
          )}
        </div>
      )}

      {/* Dimensions table */}
      {role_fit.dimensions && role_fit.dimensions.length > 0 && (
        <table className="abv-table">
          <thead>
            <tr>
              <th>Dimension</th>
              <th>Fit %</th>
              <th>Result</th>
              <th>Weight</th>
            </tr>
          </thead>
          <tbody>
            {role_fit.dimensions.map((d) => {
              const fitPct = d.fit != null ? d.fit * 100 : null;
              const isStrength = (d.fit ?? 0) >= FIT_THRESHOLD;
              return (
                <tr key={d.dimension_id}>
                  <td className="abv-mono">{d.dimension_id}</td>
                  <td className="abv-mono" style={{ color: isStrength ? "#22c55e" : "#ef4444" }}>
                    {fitPct != null ? fitPct.toFixed(0) + "%" : "—"}
                  </td>
                  <td className="abv-mono" style={{ color: isStrength ? "#22c55e" : "#ef4444" }}>
                    {isStrength ? "✓ meets target" : "✗ below target"}
                  </td>
                  <td className="abv-mono">{d.weight != null ? d.weight.toFixed(2) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {role_fit.confidence && (
        <p className="abv-muted abv-rf-confidence">Confidence: {role_fit.confidence}</p>
      )}
    </>
  );
}

export default function AssessmentBundleView({ bundle }) {
  if (!bundle) return null;

  const { person_profile, domain6, role_fit, pipeline_run } = bundle;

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
          {person_profile ? (
            <>
              {/* Domains table */}
              {person_profile.domains && person_profile.domains.length > 0 && (
                <>
                  <p className="abv-table-label">DOMAINS</p>
                  <table className="abv-table">
                    <thead>
                      <tr>
                        <th>Domain</th>
                        <th>Score</th>
                        <th>Confidence</th>
                      </tr>
                    </thead>
                    <tbody>
                      {person_profile.domains.map((d) => (
                        <tr key={d.domain_id}>
                          <td className="abv-mono">{d.domain_id}</td>
                          <td className="abv-mono">{d.score != null ? d.score.toFixed(3) : "—"}</td>
                          <td className="abv-mono">{d.confidence != null ? d.confidence.toFixed(3) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}

              {/* Dimensions table */}
              {person_profile.dimensions && person_profile.dimensions.length > 0 && (
                <>
                  <p className="abv-table-label">DIMENSIONS</p>
                  <table className="abv-table">
                    <thead>
                      <tr>
                        <th>Dimension</th>
                        <th>Score</th>
                        <th>SEM</th>
                      </tr>
                    </thead>
                    <tbody>
                      {person_profile.dimensions.map((d) => (
                        <tr key={d.dimension_id}>
                          <td className="abv-mono">{d.dimension_id}</td>
                          <td className="abv-mono">{d.score != null ? d.score.toFixed(3) : "—"}</td>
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
                    {domain6.primary?.cai != null ? domain6.primary.cai.toFixed(2) : "—"}
                  </span>
                </div>
                <div className="abv-d6-index-block">
                  <span className="abv-mono abv-d6-label">DII</span>
                  <span className="abv-d6-value">
                    {domain6.primary?.dii != null ? domain6.primary.dii.toFixed(2) : "—"}
                  </span>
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
                      {domain6.secondary?.[key] != null ? Number(domain6.secondary[key]).toFixed(2) : "—"}
                    </span>
                  </div>
                ))}
              </div>

              {domain6.confidence != null && (
                <p className="abv-muted abv-d6-confidence">
                  Confidence: {domain6.confidence}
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
            <RoleFitSkipped reason={skipReason("role_fit")} />
          ) : (
            <RoleFitResult role_fit={role_fit} />
          )}
        </div>
      </details>
    </div>
  );
}
