import { X } from 'lucide-react';

/**
 * Removable active-filter chips + Clear-all.
 * @param {Array}  chips  - [{ key, label, valueLabel }]
 * @param {object} labels - { active, clearAll, remove }
 */
export default function ActiveChips({ chips, labels, onRemove, onClear }) {
  if (!chips.length) return null;
  return (
    <div data-slot="active-chips" className="flex gap-2 items-center flex-wrap mt-[13px]">
      <span className="font-mono text-[10px] tracking-[0.12em] uppercase text-[var(--text-mute2)]">{labels.active}</span>
      {chips.map((c) => (
        <span
          key={c.key}
          className="inline-flex items-center gap-[7px] rounded-lg text-xs font-medium text-[var(--nr-primary-deep)] bg-[var(--nr-primary-soft)]"
          style={{ paddingInlineStart: 11, paddingInlineEnd: 8, paddingBlock: 5 }}
        >
          <span className="font-mono text-[9.5px] tracking-[0.08em] uppercase opacity-70">{c.label}</span>
          {c.valueLabel}
          <button
            type="button"
            aria-label={labels.remove}
            onClick={() => onRemove(c.key)}
            className="border-0 cursor-pointer bg-transparent text-inherit flex w-4 h-4 rounded-[5px] items-center justify-center opacity-70 hover:opacity-100"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={onClear}
        className="border-0 cursor-pointer bg-transparent text-xs font-medium text-[var(--text-faint)] underline underline-offset-2 hover:text-[var(--nr-low)] px-1"
      >
        {labels.clearAll}
      </button>
    </div>
  );
}
