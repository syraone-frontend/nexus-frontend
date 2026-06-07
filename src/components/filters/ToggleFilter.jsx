/** Boolean pill toggle (switch track + label). Controlled via `checked` + `onChange(bool)`. */
export default function ToggleFilter({ label, checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2.5 h-[42px] border-0 cursor-pointer rounded-[11px] px-[13px] text-[13px] whitespace-nowrap bg-[var(--surface-raised)]"
      style={{ boxShadow: checked ? 'var(--nr-pressed-sm)' : 'var(--nr-raised-sm)' }}
    >
      <span
        aria-hidden
        className="relative inline-block w-8 h-[18px] rounded-full"
        style={{ background: checked ? 'var(--primary)' : 'var(--surface-sunken)', boxShadow: 'var(--nr-pressed-sm)' }}
      >
        <span
          className="absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white transition-all"
          style={{ insetInlineStart: checked ? 16 : 2 }}
        />
      </span>
      <span className={checked ? 'text-[var(--primary)] font-semibold' : 'text-[var(--text-secondary)]'}>{label}</span>
    </button>
  );
}
