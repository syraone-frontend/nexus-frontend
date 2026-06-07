import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';

/**
 * Debounced search input. Keeps a local draft so typing is lag-free, and
 * pushes the settled value to `onChange` after `delay` ms.
 */
export default function SearchFilter({ value, onChange, placeholder, delay = 180 }) {
  const [draft, setDraft] = useState(value ?? '');
  const timer = useRef();
  // Sync draft when the controlled value changes from outside.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setDraft(value ?? ''); }, [value]);

  function handle(e) {
    const v = e.target.value;
    setDraft(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onChange(v), delay);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="relative flex-1 min-w-[220px]">
      <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-faint)]" style={{ insetInlineStart: 14 }} />
      <input
        type="text"
        value={draft}
        onChange={handle}
        placeholder={placeholder}
        className="w-full h-[42px] rounded-[11px] border-0 text-[13.5px] text-[var(--text-primary)] bg-[var(--surface-sunken)] outline-none placeholder:text-[var(--text-mute2)]"
        style={{ paddingInlineStart: 40, paddingInlineEnd: 14, boxShadow: 'var(--nr-pressed-sm)' }}
      />
    </div>
  );
}
