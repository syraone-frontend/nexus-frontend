const STATUS_STYLES = {
  completed: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20",
  in_progress: "bg-[#d4a853]/10 text-[#d4a853] border-[#d4a853]/20",
  paused: "bg-amber-400/10 text-amber-400 border-amber-400/20",
  not_started: "bg-white/[0.06] text-white/40 border-white/[0.08]",
  failed: "bg-rose-400/10 text-rose-400 border-rose-400/20",
  draft: "bg-white/[0.06] text-white/40 border-white/[0.08]",
  under_review: "bg-amber-400/10 text-amber-400 border-amber-400/20",
  approved: "bg-[#d4a853]/10 text-[#d4a853] border-[#d4a853]/20",
  validated: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20",
  deprecated: "bg-rose-400/10 text-rose-400 border-rose-400/20",
  active: "bg-emerald-400/10 text-emerald-400 border-emerald-400/20",
  blocked: "bg-rose-400/10 text-rose-400 border-rose-400/20",
};

export default function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.draft;
  const label = (status || "unknown").replace(/_/g, " ");
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${style}`}>
      {label}
    </span>
  );
}
