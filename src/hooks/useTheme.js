import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'nexus_theme';

/**
 * Read the persisted theme (or system preference fallback).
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

/**
 * React hook for reading and toggling the theme.
 * Persists to localStorage and syncs the <html class="dark"> flag.
 */
export function useTheme() {
  const [theme, setThemeState] = useState(() => getStoredTheme());

  // Keep the DOM in sync whenever theme state changes
  useEffect(() => {
    applyTheme(theme);
    try { window.localStorage.setItem(STORAGE_KEY, theme); } catch { /* ignore quota */ }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setThemeState((t) => (t === 'dark' ? 'light' : 'dark'));
  }, []);

  const setTheme = useCallback((next) => {
    if (next === 'dark' || next === 'light') setThemeState(next);
  }, []);

  return { theme, toggleTheme, setTheme };
}
