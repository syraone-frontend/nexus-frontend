import { useState, useRef, useEffect, useCallback, useMemo, useId } from 'react';
import { createPortal } from 'react-dom';
import { DIM_DISPLAY } from '@/pages/Reports/admin/util';
import './AddDimensionSelect.css';

/**
 * Theme-matched, accessible "add a dimension" dropdown.
 *
 * The open menu is rendered in a PORTAL to document.body, fixed-positioned to
 * the trigger — so it escapes the editor's glass-card overflow clipping (which
 * otherwise cut the menu off / let the next section cover it). Matches the
 * Scientific-Instrument surface: deep-glass trigger, opaque menu, teal accent,
 * JetBrains-Mono group headers.
 *
 * Props:
 *   groups: [{ domain: string, dims: [{ id }] }]  — absent dims grouped by domain
 *   onAdd(dimensionId): void
 *   placeholder, ariaLabel: string
 */
export default function AddDimensionSelect({ groups, onAdd, placeholder, ariaLabel }) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const popRef = useRef(null);
  const listboxId = useId();

  const flat = useMemo(
    () => groups.flatMap((g) => g.dims.map((d) => d.id)),
    [groups],
  );

  const close = useCallback(() => {
    setOpen(false);
    setActiveIdx(-1);
  }, []);

  const measure = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof el.getBoundingClientRect !== 'function') return;
    const r = el.getBoundingClientRect();
    setPos({ top: r.bottom + 6, left: r.left, width: r.width });
  }, []);

  const openMenu = useCallback(() => {
    measure();
    setOpen(true);
    setActiveIdx(0);
  }, [measure]);

  const choose = useCallback(
    (id) => {
      onAdd(id);
      close();
    },
    [onAdd, close],
  );

  // Reposition while open (scroll in any ancestor, or resize).
  useEffect(() => {
    if (!open) return undefined;
    const onMove = () => measure();
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [open, measure]);

  // Close on outside click (the portal menu lives outside the trigger root).
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (triggerRef.current && triggerRef.current.contains(e.target)) return;
      if (popRef.current && popRef.current.contains(e.target)) return;
      close();
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open, close]);

  // Keep the keyboard-active option scrolled into view.
  useEffect(() => {
    if (!open || activeIdx < 0 || !popRef.current) return;
    const el = popRef.current.querySelector(`[data-optidx="${activeIdx}"]`);
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' });
  }, [open, activeIdx]);

  const onTriggerKey = (e) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openMenu();
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(flat.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (flat[activeIdx]) choose(flat[activeIdx]);
    }
  };

  if (!groups || groups.length === 0) return null;

  const menu =
    open && pos
      ? createPortal(
          <div
            className="adim__pop"
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            ref={popRef}
            style={{ position: 'fixed', top: pos.top, left: pos.left, width: pos.width }}
            onKeyDown={onKeyDown}
          >
            {groups.map((g) => (
              <div className="adim__group" key={g.domain}>
                <div className="adim__grouphdr">{g.domain}</div>
                {g.dims.map((dim) => {
                  const idx = flat.indexOf(dim.id);
                  const name = DIM_DISPLAY[dim.id]?.name || dim.id;
                  return (
                    <div
                      key={dim.id}
                      role="option"
                      aria-selected={idx === activeIdx}
                      data-optidx={idx}
                      className={`adim__opt${idx === activeIdx ? ' is-active' : ''}`}
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => choose(dim.id)}
                    >
                      <span className="adim__optname">{name}</span>
                      <span className="adim__optcode">{dim.id}</span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>,
          document.body,
        )
      : null;

  return (
    <div className="adim">
      <button
        type="button"
        className="adim__trigger"
        data-testid="qbe-add-dimension"
        ref={triggerRef}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onTriggerKey}
      >
        <span className="adim__plus" aria-hidden="true">+</span>
        <span className="adim__label">{placeholder}</span>
        <span className="adim__chev" aria-hidden="true">▾</span>
      </button>
      {menu}
    </div>
  );
}
