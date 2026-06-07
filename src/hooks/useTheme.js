import { useCallback, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'nexus_theme';

/**
 * Read the persisted theme (or the default).
 * Safe to call before React mounts — used by the boot init in main.jsx.
 */
export function getStoredTheme() {
  if (typeof window === 'undefined') return 'dark';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  // Dark-glass is the global default; first-time users land on it and can
  // still switch to light via the topbar toggle (their choice then persists).
  return 'dark';
}

/**
 * Apply the theme class to the <html> element. Pure DOM op so it can
 * run outside React (e.g., in main.jsx before ReactDOM.render).
 */
export function applyTheme(theme) {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  if (theme === 'dark') {
    html.classList.add('dark');
  } else {
    html.classList.remove('dark');
  }
}

// ── Shared theme store ──────────────────────────────────────────────
// Single source of truth for every useTheme() consumer. Previously each call
// owned its own useState, so the topbar ThemeToggle and AppLayout's deep-space
// layer desynced: toggling updated the button + <html> class + localStorage but
// NOT AppLayout's `isDark`, leaving the starfield/glass layer stuck until a full
// page reload. Backing the hook with one module-level store + useSyncExternalStore
// makes all consumers re-render together on toggle.
let _theme = getStoredTheme();
applyTheme(_theme);
const listeners = new Set();

function setThemeInternal(next) {
  if (next !== 'dark' && next !== 'light') return;
  if (next === _theme) return;
  _theme = next;
  // Suppress the global `*` transition (background/color/shadow) for the instant
  // of the switch. Otherwise every element on the page animates at once while the
  // glass cards' backdrop-blur re-rasterizes — a full-page repaint that makes the
  // toggle feel laggy. The class is removed after paint so hover/interaction
  // transitions resume normally.
  const html = typeof document !== 'undefined' ? document.documentElement : null;
  if (html) html.classList.add('theme-switching');
  applyTheme(_theme);
  try { window.localStorage.setItem(STORAGE_KEY, _theme); } catch { /* ignore quota */ }
  listeners.forEach((l) => l());
  if (html && typeof window !== 'undefined') {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => html.classList.remove('theme-switching'));
    });
  }
}

function subscribe(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
function getSnapshot() { return _theme; }
function getServerSnapshot() { return 'dark'; }

/**
 * React hook for reading and toggling the theme. All instances share one
 * store, so a toggle from anywhere updates every consumer in the same tick.
 */
export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggleTheme = useCallback(() => {
    setThemeInternal(_theme === 'dark' ? 'light' : 'dark');
  }, []);

  const setTheme = useCallback((next) => {
    setThemeInternal(next);
  }, []);

  return { theme, toggleTheme, setTheme };
}
