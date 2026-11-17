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
        className="inline-flex items-center gap-2 h-[42px] max-w-full border-0 cursor-pointer rounded-[11px] px-[13px] text-[13px] bg-[var(--surface-raised)] text-[var(--text-secondary)] whitespace-nowrap"
        style={{ boxShadow: open ? 'var(--nr-pressed-sm)' : 'var(--nr-raised-sm)' }}
      >
        <span className="font-mono text-[10px] tracking-[0.1em] uppercase text-[var(--text-mute2)]">{label}</span>
        {/* Data-driven labels (e.g. assessment names) can be long: truncate, full text in title */}
        <bdi className={`font-semibold min-w-0 max-w-[18rem] truncate ${active ? 'text-[var(--primary)]' : 'text-[var(--text-primary)]'}`}>{current?.label}</bdi>
        <ChevronDown className={`h-3.5 w-3.5 text-[var(--text-faint)] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          role="listbox"
          className="absolute z-30 top-[calc(100%+8px)] min-w-[200px] max-w-[min(28rem,calc(100vw-32px))] max-h-[min(22rem,60vh)] overflow-y-auto rounded-[12px] p-1.5 bg-[var(--surface-elevated)] border border-[var(--divider)]"
          style={{ insetInlineStart: 0, boxShadow: '0 16px 40px rgba(0,0,0,0.18)' }}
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
                className={`flex w-full items-center gap-2.5 border-0 cursor-pointer rounded-lg px-[11px] py-[9px] text-[13px] text-start bg-transparent hover:bg-[var(--surface-sunken)] ${sel ? 'text-[var(--primary)] font-semibold' : 'text-[var(--text-secondary)]'}`}
              >
                <Check className={`h-3.5 w-3.5 flex-none ${sel ? 'opacity-100 text-[var(--primary)]' : 'opacity-0'}`} />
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
