import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';

const MENU_GAP = 6;
const VIEWPORT_PAD = 8;

const TONE_CLASSES = {
  default: 'text-sy-text',
  danger: 'text-sy-bad',
  warning: 'text-[var(--sy-butter-ink)]',
  accent: 'text-[var(--sy-pine-ink)]',
};

/**
 * Per-row actions dropdown.
 *
 *   <ActionsMenu label="Actions" ariaLabel={`Actions for ${title}`} items={[
 *     { key: 'edit', label: 'Edit', icon: Pencil, onSelect: () => ... },
 *     { key: 'delete', label: 'Delete', tone: 'danger', separatorBefore: true, onSelect: ... },
 *   ]} />
 *
 * The menu is portalled to <body> with fixed positioning so it isn't clipped by
 * scrolling table containers, flips above the trigger when there's no room
 * below, and is clamped to the viewport on narrow screens. It closes on item
 * select, outside click, Escape, scroll and resize.
 */
export default function ActionsMenu({ items, label, ariaLabel }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    setPos(null);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  // Position after the menu renders so its real size is known.
  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !menuRef.current) return;
    const t = triggerRef.current.getBoundingClientRect();
    const m = menuRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rtl = getComputedStyle(triggerRef.current).direction === 'rtl';

    // Align the menu's inline-end edge with the trigger's (the Actions column sits at the row end).
    let left = rtl ? t.left : t.right - m.width;
    left = Math.max(VIEWPORT_PAD, Math.min(left, vw - m.width - VIEWPORT_PAD));

    let top = t.bottom + MENU_GAP;
    if (top + m.height > vh - VIEWPORT_PAD && t.top - MENU_GAP - m.height >= VIEWPORT_PAD) {
      top = t.top - MENU_GAP - m.height;
    }
    setPos({ top, left });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (menuRef.current?.contains(e.target) || triggerRef.current?.contains(e.target)) return;
      close();
    };
    const onKey = (e) => { if (e.key === 'Escape') close(true); };
    const onViewportChange = (e) => {
      // Ignore scrolling inside the menu itself.
      if (e.type === 'scroll' && menuRef.current?.contains(e.target)) return;
      close();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onViewportChange, true);
    window.addEventListener('resize', onViewportChange);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onViewportChange, true);
      window.removeEventListener('resize', onViewportChange);
    };
  }, [open, close]);

  // Focus the first item once positioned so keyboard users land in the menu.
  useEffect(() => {
    if (open && pos) menuRef.current?.querySelector('[role="menuitem"]')?.focus();
  }, [open, pos]);

  if (!items.length) return null;

  const onMenuKeyDown = (e) => {
    const els = [...menuRef.current.querySelectorAll('[role="menuitem"]')];
    const idx = els.indexOf(document.activeElement);
    let next = null;
    if (e.key === 'ArrowDown') next = els[(idx + 1) % els.length];
    else if (e.key === 'ArrowUp') next = els[(idx - 1 + els.length) % els.length];
    else if (e.key === 'Home') next = els[0];
    else if (e.key === 'End') next = els[els.length - 1];
    else if (e.key === 'Tab') { close(); return; }
    if (next) { e.preventDefault(); next.focus(); }
  };

  const select = (item) => {
    close(true);
    item.onSelect();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ariaLabel || label}
        onClick={(e) => { e.stopPropagation(); open ? close() : setOpen(true); }}
        className={`inline-flex items-center gap-1.5 rounded-full border h-[34px] pointer-coarse:h-11 px-3 text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold transition-colors cursor-pointer ${open ? 'border-sy-line-2 bg-sy-glass-2 text-sy-text' : 'border-sy-line-2 bg-transparent text-sy-muted hover:bg-sy-glass-2 hover:text-sy-text'}`}
      >
        {label && <span className="hidden sm:inline">{label}</span>}
        <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          role="menu"
          aria-label={ariaLabel || label}
          onKeyDown={onMenuKeyDown}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 min-w-[200px] max-w-[min(360px,calc(100vw-16px))] max-h-[calc(100vh-16px)] overflow-y-auto rounded-[18px] p-1.5 bg-sy-glass-3 border border-sy-rim backdrop-blur-[16px]"
          style={{
            top: pos?.top ?? 0,
            left: pos?.left ?? 0,
            visibility: pos ? 'visible' : 'hidden',
            boxShadow: 'var(--sy-shadow-pop)',
          }}
        >
          {items.map((item, i) => {
            const Icon = item.icon;
            return (
              <div key={item.key}>
                {item.separatorBefore && i > 0 && <div role="separator" className="my-1.5 mx-1.5 h-px bg-sy-line" />}
                <button
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  onClick={() => select(item)}
                  className={`flex w-full items-center gap-2.5 border-0 cursor-pointer rounded-[12px] px-3 py-[9px] text-[13.5px] font-semibold text-start bg-transparent hover:bg-sy-well focus:bg-sy-well focus:outline-none ${TONE_CLASSES[item.tone || 'default']}`}
                >
                  {Icon && <Icon className="h-3.5 w-3.5 flex-none" aria-hidden="true" />}
                  <span>{item.label}</span>
                </button>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </>
  );
}
