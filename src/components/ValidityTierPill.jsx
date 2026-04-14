import "./ValidityTierPill.css";

const LABELS = {
  selection_ready: "SELECTION READY",
  advisory_only: "ADVISORY ONLY",
  blocked: "BLOCKED",
};

export function ValidityTierPill({ tier }) {
  const label = LABELS[tier];
  if (!label) return null;
  return <span className={`vt-pill vt-pill--${tier}`}>{label}</span>;
}
