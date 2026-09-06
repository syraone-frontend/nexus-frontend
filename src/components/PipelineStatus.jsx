import { useTranslation } from "react-i18next";
import { glossaryLabel } from "@/i18n/enumLabel";
import "./PipelineStatus.css";

const STAGES = [
  { key: "scoring", labelKey: "pipelineStatus.stages.scoring", runIdField: "scoring_run_id" },
  { key: "domain6", labelKey: "pipelineStatus.stages.domain6", runIdField: "domain6_run_id" },
  { key: "role_fit", labelKey: "pipelineStatus.stages.roleFit", runIdField: "role_fit_run_id" },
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

function skipReasonLabel(t, reason) {
  const [code, ...rest] = String(reason).split(":");
  const label = glossaryLabel(t, "pipelineSkipReason", code.trim());
  const detail = rest.join(":").trim();
  return detail ? `${label}: ${detail}` : label;
}

function StageCard({ stage, status, t }) {
  const { state, reason } = resolveStageState(stage, status);

  return (
    <div className={`ps-stage ps-stage--${state}`}>
      <span className="ps-stage__title">{t(stage.labelKey)}</span>
      <span className="ps-stage__icon">{STATE_ICONS[state]}</span>
      {reason && <span className="ps-stage__reason">{skipReasonLabel(t, reason)}</span>}
    </div>
  );
}

export function PipelineStatus({ status }) {
  const { t } = useTranslation(["common", "glossary"]);
  if (!status) return null;

  const statusKey = status.status;
  const labelMap = {
    complete: t("pipelineStatus.complete"),
    partial: t("pipelineStatus.partial"),
    failed: t("pipelineStatus.failed"),
    pending: t("pipelineStatus.pending"),
  };
  const overallLabel = labelMap[statusKey] ?? (statusKey ? statusKey.toUpperCase() : "");

  return (
    <div className="ps-strip">
      <span className={`ps-pill ps-pill--${statusKey}`}>{overallLabel}</span>
      {STAGES.map((stage, i) => (
        <div key={stage.key} className="ps-stage-wrapper">
          {i > 0 && <span className="ps-chevron" aria-hidden="true">→</span>}
          <StageCard stage={stage} status={status} t={t} />
        </div>
      ))}
    </div>
  );
}
