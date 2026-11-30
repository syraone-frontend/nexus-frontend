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
      <Search className="pointer-events-none absolute top-1/2 -translate-y-1/2 h-4 w-4 text-sy-muted" style={{ insetInlineStart: 16 }} />
      <input
        type="text"
        value={draft}
        onChange={handle}
        placeholder={placeholder}
        className="w-full h-[42px] rounded-full border border-sy-line-2 text-base md:text-[13.5px] text-sy-text bg-sy-glass-2 outline-none transition-colors placeholder:text-sy-muted focus:border-sy-text"
        style={{ paddingInlineStart: 42, paddingInlineEnd: 16 }}
      />
    </div>
  );
}
