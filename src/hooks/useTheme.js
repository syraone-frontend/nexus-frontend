import { useCallback, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'nexus_theme';

/**
 * Read the persisted theme (or the default).
 * Safe to call before React mounts — used by the boot init in main.jsx.
 */
export function getStoredTheme() {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  // Syra rebrand: warm-paper light is the default; dark stays one toggle
  // away and the choice persists.
  return 'light';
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
  // Keep the browser chrome (mobile address bar) on the page colour.
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#111412' : '#ebe8e1'); // sy-allow-color: browser chrome theme-color meta needs literal values (= --sy-bg)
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
function getServerSnapshot() { return 'light'; }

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
