/**
 * AssessmentBundleView — Preview-only placeholder.
 * Full styled report is owned by Salma and coming in Phase D2.
 */

import { useTranslation } from "react-i18next";
import { glossaryLabel } from "@/i18n/enumLabel";

// Convert snake_case or "Title Case With Spaces" to camelCase used by i18n keys.
// Examples: "strong_fit" → "strongFit", "Strong Fit" → "strongFit", "strong" → "strong".
function bandToCamel(s) {
  if (!s || typeof s !== "string") return s;
  const normalized = s.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return normalized.replace(/_([a-z])/g, (_, ch) => ch.toUpperCase());
}

// Fit band is a candidate result: neutral confidence scale, never red/green.
const FIT_BAND_COLORS = {
  strongFit:      "var(--sy-conf-high)",
  goodFit:        "var(--sy-conf-mid)",
  conditionalFit: "var(--sy-conf-mid)",
  weakFit:        "var(--sy-conf-low)",
  // Backend may also return single-word codes; map to a sensible color.
  strong:         "var(--sy-conf-high)",
  good:           "var(--sy-conf-mid)",
  conditional:    "var(--sy-conf-mid)",
  weak:           "var(--sy-conf-low)",
};
const NEUTRAL = "var(--sy-faint)";

const KNOWN_BANDS = new Set([
  "strongFit", "goodFit", "conditionalFit", "weakFit",
  "strong", "good", "conditional", "weak",
]);

// Map shorthand backend codes onto the canonical i18n key.
const BAND_ALIAS = {
  strong: "strongFit",
  good: "goodFit",
  conditional: "conditionalFit",
  weak: "weakFit",
};

function RoleFitSkipped({ reason }) {
  const { t } = useTranslation(["admin", "glossary"]);
  let label;
  if (reason === "no_blueprint") {
    label = t("admin:sessions.bundle.roleFit.skippedNoBlueprint");
  } else if (reason === "blueprint_not_approved") {
    label = t("admin:sessions.bundle.roleFit.skippedNotApproved");
  } else {
    label = t("admin:sessions.bundle.roleFit.skippedGeneric", { reason });
  }
  return <p className="abv-muted">{label}</p>;
}

function RoleFitResult({ role_fit }) {
  const { t } = useTranslation(["admin", "glossary"]);
  const score = role_fit.overall_fit_score;
  const band  = role_fit.fit_band;
  const bandKey = band ? bandToCamel(band) : null;
  const canonicalBandKey = bandKey ? (BAND_ALIAS[bandKey] ?? bandKey) : null;
  const color = bandKey ? FIT_BAND_COLORS[bandKey] : null;
  const hasKnownBand = bandKey && KNOWN_BANDS.has(bandKey);

  // Split dimensions by fit score: >= 0.7 = strength, < 0.7 = gap
  const FIT_THRESHOLD = 0.7;
  const above = (role_fit.dimensions ?? []).filter((d) => (d.fit ?? 0) >= FIT_THRESHOLD);
  const below = (role_fit.dimensions ?? []).filter((d) => (d.fit ?? 0) < FIT_THRESHOLD);

  return (
    <>
      {/* Verdict banner */}
      <div className="abv-rf-verdict" style={{ borderInlineStartColor: color ?? NEUTRAL }}>
        <div className="abv-rf-verdict-top">
          <span className="abv-rf-title">
            {role_fit.blueprint_title ?? t("admin:sessions.bundle.roleFit.blueprintFallback")}
          </span>
          <div className="abv-rf-badges">
            {hasKnownBand && (
              <span className="abv-badge abv-badge--fit" style={{ "--abv-tone": color ?? NEUTRAL }}>
                {t(`admin:sessions.bundle.roleFit.bands.${canonicalBandKey}`, {
                  defaultValue: band,
                })}
              </span>
            )}
            {score != null && (
              <span className="abv-mono abv-rf-overall">
                {t("admin:sessions.bundle.roleFit.overallFit", {
                  value: (score * 100).toFixed(0),
                })}
              </span>
            )}
          </div>
        </div>
        {hasKnownBand && (
          <p className="abv-rf-verdict-text">
            {t(`admin:sessions.bundle.roleFit.verdicts.${canonicalBandKey}`, {
              defaultValue: "",
            })}
          </p>
        )}
      </div>

      {/* Why narrative */}
      {(above.length > 0 || below.length > 0) && (
        <div className="abv-rf-narrative">
          {above.length > 0 && (
            <p className="abv-rf-narrative-row abv-rf-narrative--above">
              <strong>
                {t("admin:sessions.bundle.roleFit.strengthsLabel", { count: above.length })}
              </strong>{" "}
              {above.map((d) => d.dimension_id).join(", ")}
            </p>
          )}
          {below.length > 0 && (
            <p className="abv-rf-narrative-row abv-rf-narrative--below">
              <strong>
                {t("admin:sessions.bundle.roleFit.gapsLabel", { count: below.length })}
              </strong>{" "}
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
              <th>{t("admin:sessions.bundle.table.dimension")}</th>
              <th>{t("admin:sessions.bundle.table.fitPct")}</th>
              <th>{t("admin:sessions.bundle.table.result")}</th>
              <th>{t("admin:sessions.bundle.table.weight")}</th>
            </tr>
          </thead>
          <tbody>
            {role_fit.dimensions.map((d) => {
              const fitPct = d.fit != null ? d.fit * 100 : null;
              const isStrength = (d.fit ?? 0) >= FIT_THRESHOLD;
              return (
                <tr key={d.dimension_id}>
                  <td className="abv-mono">{d.dimension_id}</td>
                  <td className="abv-mono" style={{ color: isStrength ? "var(--sy-text)" : "var(--sy-muted)" }}>
                    {fitPct != null ? fitPct.toFixed(0) + "%" : "—"}
                  </td>
                  <td className="abv-mono" style={{ color: isStrength ? "var(--sy-text)" : "var(--sy-muted)" }}>
                    {isStrength
                      ? t("admin:sessions.bundle.roleFit.meetsTarget")
                      : t("admin:sessions.bundle.roleFit.belowTarget")}
                  </td>
                  <td className="abv-mono">{d.weight != null ? d.weight.toFixed(2) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {role_fit.confidence && (
        <p className="abv-muted abv-rf-confidence">
          {t("admin:sessions.bundle.confidenceLine", { value: glossaryLabel(t, "confidence", role_fit.confidence) })}
        </p>
      )}
    </>
  );
}

export default function AssessmentBundleView({ bundle }) {
  const { t } = useTranslation(["admin", "glossary"]);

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
        {t("admin:sessions.bundle.previewNote")}
      </p>

      {/* ── 1. Person Profile (D1–5) ─────────────────────────────── */}
      <details className="abv-section" open>
        <summary className="abv-summary">
          {t("admin:sessions.bundle.personProfileHeading")}
        </summary>
        <div className="abv-section-body">
          {person_profile ? (
            <>
              {/* Domains table */}
              {person_profile.domains && person_profile.domains.length > 0 && (
                <>
                  <p className="abv-table-label">
                    {t("admin:sessions.bundle.domainsLabel")}
                  </p>
                  <table className="abv-table">
                    <thead>
                      <tr>
                        <th>{t("admin:sessions.bundle.table.domain")}</th>
                        <th>{t("admin:sessions.bundle.table.score")}</th>
                        <th>{t("admin:sessions.bundle.table.confidence")}</th>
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
                  <p className="abv-table-label">
                    {t("admin:sessions.bundle.dimensionsLabel")}
                  </p>
                  <table className="abv-table">
                    <thead>
                      <tr>
                        <th>{t("admin:sessions.bundle.table.dimension")}</th>
                        <th>{t("admin:sessions.bundle.table.score")}</th>
                        <th>{t("admin:sessions.bundle.table.sem")}</th>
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
            <p className="abv-muted">{t("admin:sessions.bundle.scoringUnavailable")}</p>
          )}
        </div>
      </details>

      {/* ── 2. Domain 6 ──────────────────────────────────────────── */}
      <details className="abv-section">
        <summary className="abv-summary">
          {t("admin:sessions.bundle.domain6Heading")}
        </summary>
        <div className="abv-section-body">
          {domain6 == null ? (
            <p className="abv-muted">
              {t("admin:sessions.bundle.domain6.skipped", { reason: skipReason("domain6") })}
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
                  {t("admin:sessions.bundle.confidenceLine", { value: glossaryLabel(t, "confidence", domain6.confidence) })}
                </p>
              )}
            </>
          )}
        </div>
      </details>

      {/* ── 3. Role-Fit ──────────────────────────────────────────── */}
      <details className="abv-section">
        <summary className="abv-summary">
          {t("admin:sessions.bundle.roleFitHeading")}
        </summary>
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
