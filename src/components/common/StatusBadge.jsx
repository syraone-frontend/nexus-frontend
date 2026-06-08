const STATUS_STYLES = {
  completed: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20",
  in_progress: "bg-[var(--primary)]/10 text-[var(--primary)] border-[var(--primary)]/20",
  paused: "bg-amber-400/10 text-amber-400 border-amber-400/20",
  not_started: "bg-transparent text-[var(--text-faint)] border-[var(--divider)]",
  failed: "bg-rose-400/10 text-rose-400 border-rose-400/20",
  draft: "bg-transparent text-[var(--text-faint)] border-[var(--divider)]",
  under_review: "bg-amber-400/10 text-amber-400 border-amber-400/20",
  approved: "bg-[var(--primary)]/10 text-[var(--primary)] border-[var(--primary)]/20",
  validated: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20",
  deprecated: "bg-rose-400/10 text-rose-400 border-rose-400/20",
  active: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20",
  blocked: "bg-rose-400/10 text-rose-400 border-rose-400/20",
};

export default function StatusBadge({ status, label }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.draft;
  // Callers may supply a pre-translated `label`; fall back to the
  // raw status string with underscores → spaces for legacy use sites
  // that haven't been migrated to i18n yet.
  const display = label != null ? label : (status || "unknown").replace(/_/g, " ");
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${style}`}>
      {display}
    </span>
  );
}
