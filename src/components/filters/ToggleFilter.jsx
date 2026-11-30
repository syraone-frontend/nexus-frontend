/** Boolean pill toggle (switch track + label). Controlled via `checked` + `onChange(bool)`. */
export default function ToggleFilter({ label, checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2.5 h-[42px] border border-sy-line-2 cursor-pointer rounded-full ps-3 pe-4 text-[13.5px] whitespace-nowrap bg-sy-glass-2 hover:bg-sy-glass-3 transition-colors"
    >
      <span
        aria-hidden
        className="relative inline-block w-[34px] h-5 rounded-full transition-colors"
        style={{ background: checked ? 'var(--sy-pine)' : 'var(--sy-line-2)' }}
      >
        <span
          className={`absolute top-[2px] h-4 w-4 rounded-full bg-sy-cream shadow-[0_1px_2px_var(--sy-line-2)] transition-transform duration-200 ${checked ? 'translate-x-3.5 rtl:-translate-x-3.5' : ''}`}
          style={{ insetInlineStart: 2 }}
        />
      </span>
      <span className={checked ? 'text-sy-text font-semibold' : 'text-sy-muted font-medium'}>{label}</span>
    </button>
  );
}
