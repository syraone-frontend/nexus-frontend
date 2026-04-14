import "./PipelineStatus.css";

const STATUS_LABELS = {
  complete: "COMPLETE",
  partial: "PARTIAL",
  failed: "FAILED",
  pending: "PENDING",
};

const STAGES = [
  { key: "scoring", label: "SCORING", runIdField: "scoring_run_id" },
  { key: "domain6", label: "DOMAIN 6", runIdField: "domain6_run_id" },
  { key: "role_fit", label: "ROLE-FIT", runIdField: "role_fit_run_id" },
];

function resolveStageState(stage, status) {
  const { key, runIdField } = stage;
  const hasRunId = !!status[runIdField];
  const skipped = status.skipped_stages?.find((s) => s.stage === key) ?? null;

  if (hasRunId) return { state: "done", reason: null };
  if (skipped) return { state: "skipped", reason: skipped.reason };
  if (status.status === "failed") return { state: "failed", reason: null };
  return { state: "pending", reason: null };
}

const STATE_ICONS = {
  done: "✓",
  skipped: "—",
  failed: "×",
  pending: "…",
};

function StageCard({ stage, status }) {
  const { state, reason } = resolveStageState(stage, status);

  return (
    <div className={`ps-stage ps-stage--${state}`}>
      <span className="ps-stage__title">{stage.label}</span>
      <span className="ps-stage__icon">{STATE_ICONS[state]}</span>
      {reason && <span className="ps-stage__reason">{reason}</span>}
    </div>
  );
}

export function PipelineStatus({ status }) {
  if (!status) return null;

  const overallLabel = STATUS_LABELS[status.status] ?? status.status.toUpperCase();

  return (
    <div className="ps-strip">
      <span className={`ps-pill ps-pill--${status.status}`}>{overallLabel}</span>
      {STAGES.map((stage, i) => (
        <div key={stage.key} className="ps-stage-wrapper">
          {i > 0 && <span className="ps-chevron" aria-hidden="true">→</span>}
          <StageCard stage={stage} status={status} />
        </div>
      ))}
    </div>
  );
}
