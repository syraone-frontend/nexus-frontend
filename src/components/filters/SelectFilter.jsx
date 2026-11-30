import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';

/**
 * One-of-many dropdown. `options` = [{ value, label, color? }].
 * @param {string} [allValue] - value that means "no filter" (neutral styling).
 */
export default function SelectFilter({ label, value, options, onChange, allValue }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = options.find((o) => o.value === value) || options[0];
  const active = allValue != null && value !== allValue;

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div className="relative max-w-full" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={current?.label}
        className={`inline-flex items-center gap-2 h-[42px] max-w-full border cursor-pointer rounded-full px-4 text-[13.5px] text-sy-text whitespace-nowrap transition-colors ${open ? 'border-sy-text bg-sy-glass-3' : active ? 'border-sy-text bg-sy-glass-2' : 'border-sy-line-2 bg-sy-glass-2 hover:bg-sy-glass-3'}`}
      >
        <span className="text-[12px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-muted">{label}</span>
        {/* Data-driven labels (e.g. assessment names) can be long: truncate, full text in title */}
        <bdi className={`font-semibold min-w-0 max-w-[18rem] truncate text-sy-text`}>{current?.label}</bdi>
        <ChevronDown className={`h-3.5 w-3.5 text-sy-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          role="listbox"
          className="absolute z-30 top-[calc(100%+8px)] min-w-[200px] max-w-[min(360px,calc(100vw-32px))] max-h-[min(22rem,60vh)] overflow-y-auto rounded-[18px] p-1.5 bg-sy-glass-3 border border-sy-rim backdrop-blur-[16px]"
          style={{ insetInlineStart: 0, boxShadow: 'var(--sy-shadow-pop)' }}
        >
          {options.map((o) => {
            const sel = o.value === value;
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={sel}
                onClick={() => { onChange(o.value); setOpen(false); }}
                className={`flex w-full items-center gap-2.5 border-0 cursor-pointer rounded-[12px] px-3 py-[9px] text-[13.5px] font-semibold text-start text-sy-text hover:bg-sy-well ${sel ? 'bg-sy-well' : 'bg-transparent'}`}
              >
                <Check className={`h-3.5 w-3.5 flex-none text-sy-text ${sel ? 'opacity-100' : 'opacity-0'}`} />
                {o.color && <span className="h-2 w-2 rounded-full flex-none" style={{ background: o.color }} />}
                <bdi className="min-w-0 break-words">{o.label}</bdi>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
