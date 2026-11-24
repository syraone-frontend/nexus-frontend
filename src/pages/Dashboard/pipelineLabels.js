/**
 * /analytics/pipeline-status hands the dashboard display-ready English prose
 * (stage names, health names, health labels), so those strips stayed English
 * in Arabic mode. Map the known names onto dashboard-namespace keys, and
 * rebuild the value labels from the numeric `totals` the same payload carries
 * rather than parsing the English ("0.0% error rate" → rate: 0).
 *
 * Anything unmapped falls through to the API string, so a new stage or probe
 * degrades to today's behaviour instead of rendering a raw i18n key.
 */

const STAGE_KEYS = {
  // stages the dashboard defines locally
  Response: "pipeline.stage.response",
  "Item Scoring": "pipeline.stage.itemScoring",
  Aggregation: "pipeline.stage.aggregation",
  Standardization: "pipeline.stage.standardization",
  QC: "pipeline.stage.qc",
  Governance: "pipeline.stage.governance",
  "Domain 6": "pipeline.stage.domain6",
  "Role-Fit": "pipeline.stage.roleFit",
  Reporting: "pipeline.stage.reporting",
  // stages the API actually returns
  "Sessions Created": "pipeline.stage.sessionsCreated",
  "In Progress": "pipeline.stage.inProgress",
  Completed: "pipeline.stage.completed",
  "Scoring Pending": "pipeline.stage.scoringPending",
  "Scoring Running": "pipeline.stage.scoringRunning",
  "Scoring Complete": "pipeline.stage.scoringComplete",
  "Scoring Failed": "pipeline.stage.scoringFailed",
  "Reports Generated": "pipeline.stage.reportsGenerated",
  "Scoring Stuck": "pipeline.stage.scoringStuck",
  "Sessions Reported": "pipeline.stage.sessionsReported",
};

const HEALTH_NAME_KEYS = {
  Database: "health.database",
  "Scoring Pipeline": "health.scoringPipeline",
  Backlog: "health.backlog",
  "Activity (24h)": "health.activity24h",
  "Stuck Runs": "health.stuckRuns",
};

/** name -> (t, totals) => label, built from data instead of the English prose */
const HEALTH_LABEL_BUILDERS = {
  Database: (t) => t("health.connected"),
  "Scoring Pipeline": (t, totals) =>
    t("health.errorRate", { rate: totals?.error_rate_pct ?? 0 }),
  Backlog: (t, totals) => t("health.pending", { count: totals?.pending ?? 0 }),
  "Activity (24h)": (t, totals) =>
    t("health.scoringRuns", { count: totals?.runs_last_24h ?? 0 }),
  "Stuck Runs": (t, totals) => t("health.stuck", { count: totals?.stuck ?? 0 }),
};

// Missing-value flag codes (MV_CLEAN, ...) shown in the quality signals grid
const MV_FLAG_KEYS = {
  MV_CLEAN: "quality.mvFlag.clean",
  MV_CAUTION: "quality.mvFlag.caution",
  MV_HIGH: "quality.mvFlag.high",
  MV_UNRESOLVED: "quality.mvFlag.unresolved",
};

/** Translated label for a quality-signal code; unknown codes (RQ-0, ...) pass through. */
export function qualitySignalLabel(t, code) {
  return translated(t, MV_FLAG_KEYS[code], code);
}

/** Translate, but never surface a bare key if the entry is missing. */
function translated(t, key, fallback, opts) {
  if (!key) return fallback;
  const value = t(key, opts);
  return !value || value === key ? fallback : value;
}

export function pipelineStageLabel(t, name) {
  return translated(t, STAGE_KEYS[name], name);
}

export function healthItemName(t, name) {
  return translated(t, HEALTH_NAME_KEYS[name], name);
}

export function healthItemLabel(t, item, totals) {
  const build = HEALTH_LABEL_BUILDERS[item?.name];
  const fallback = item?.label ?? item?.note ?? item?.status ?? "";
  if (!build) return fallback;
  const value = build(t, totals);
  return value || fallback;
}

/** The health grid's badge draws from two shapes: the live /pipeline-status
 * API returns a real status ENUM ("ok"/"warning"/"error", sometimes absent)
 * — that's what needs translating instead of upper-casing the raw code or
 * falling back to a hardcoded English "OK". The local fallback array (used
 * before the API responds) instead stores ALREADY-TRANSLATED display text
 * in the same field ("Connected", "Active", "0.1.0", ...) — that must pass
 * through untouched, so only the three known enum values are special-cased. */
export function healthItemStatus(t, status) {
  if (status === "ok") return t("health.statusOk");
  if (status === "warning") return t("health.statusWarning");
  if (status === "error") return t("health.error");
  if (status == null) return t("health.statusOk");
  return status;
}
