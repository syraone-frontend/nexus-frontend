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
      <span className="text-[11.5px] [html[lang=ar]_&]:text-[13.5px] font-bold tracking-[.06em] uppercase [html[lang=ar]_&]:normal-case text-sy-muted">{labels.active}</span>
      {chips.map((c) => (
        <span
          key={c.key}
          className="inline-flex items-center gap-[7px] h-[30px] pointer-coarse:h-11 rounded-full text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-on-ink bg-sy-ink"
          style={{ paddingInlineStart: 12, paddingInlineEnd: 7 }}
        >
          <span className="text-[11px] font-semibold opacity-70">{c.label}</span>
          {c.valueLabel}
          <button
            type="button"
            aria-label={labels.remove}
            onClick={() => onRemove(c.key)}
            className="border-0 cursor-pointer bg-transparent text-inherit flex w-[18px] h-[18px] rounded-full items-center justify-center opacity-70 hover:opacity-100 hover:bg-[color-mix(in_srgb,var(--sy-on-ink)_18%,transparent)]"
          >
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={onClear}
        className="border-0 cursor-pointer bg-transparent text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-muted underline underline-offset-2 hover:text-sy-text px-1"
      >
        {labels.clearAll}
      </button>
    </div>
  );
}
