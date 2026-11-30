// Syra §9.5 status: well pill + 7px dot in the state's tone (plan's state mapping).
const GOOD = "before:bg-sy-good text-sy-text";
const PINE = "before:bg-[var(--sy-pine-line)] text-sy-text";
const BUTTER = "before:bg-sy-butter text-sy-text";
const TOMATO = "before:bg-sy-tomato text-sy-bad";
const FAINT = "before:bg-sy-faint text-sy-muted";

const STATUS_STYLES = {
  completed: GOOD,
  in_progress: PINE,
  paused: BUTTER,
  not_started: FAINT,
  failed: TOMATO,
  draft: FAINT,
  under_review: BUTTER,
  approved: PINE,
  validated: GOOD,
  deprecated: TOMATO,
  active: GOOD,
  blocked: TOMATO,
};

export default function StatusBadge({ status, label }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.draft;
  // Callers may supply a pre-translated `label`; fall back to the
  // raw status string with underscores → spaces for legacy use sites
  // that haven't been migrated to i18n yet.
  const display = label != null ? label : (status || "unknown").replace(/_/g, " ");
  return (
    <span className={`inline-flex items-center gap-[7px] rounded-full bg-sy-well px-2.5 py-1 text-xs font-semibold capitalize before:size-[7px] before:flex-none before:rounded-full before:content-[''] ${style}`}>
      {display}
    </span>
  );
}
