import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// ── jsdom shims ───────────────────────────────────────────────────────────────
// jsdom implements neither matchMedia nor a real canvas 2d context. Components
// that probe reduced-motion or paint to a <canvas> (e.g. the Starfield layer in
// AppLayout) crash without them. Stub both so render-based tests don't blow up.
if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  });
}
if (typeof HTMLCanvasElement !== 'undefined') {
  // A no-op 2d context: any method is a no-op, gradients return a stub with
  // addColorStop, and property assignments (fillStyle, shadowBlur, …) are swallowed.
  const ctxStub = new Proxy(
    {},
    {
      get: (_t, prop) => {
        if (prop === 'createRadialGradient' || prop === 'createLinearGradient') {
          return () => ({ addColorStop: () => {} });
        }
        return typeof prop === 'string' ? () => {} : undefined;
      },
      set: () => true,
    },
  );
  HTMLCanvasElement.prototype.getContext = () => ctxStub;
}

// Node 25+ ships its own `localStorage` global, which is `undefined` unless
// Node runs with --localstorage-file. It shadows jsdom's Storage, so any
// module that reads storage at import time (e.g. store/authStore) crashed the
// whole suite with "Cannot read properties of undefined (reading 'getItem')".
// Install an in-memory Storage only when the real one is missing.
function memoryStorage() {
  let data = new Map();
  return {
    get length() { return data.size; },
    key: (i) => Array.from(data.keys())[i] ?? null,
    getItem: (k) => (data.has(String(k)) ? data.get(String(k)) : null),
    setItem: (k, v) => { data.set(String(k), String(v)); },
    removeItem: (k) => { data.delete(String(k)); },
    clear: () => { data = new Map(); },
  };
}
for (const name of ['localStorage', 'sessionStorage']) {
  if (typeof globalThis[name]?.getItem !== 'function') {
    Object.defineProperty(globalThis, name, { value: memoryStorage(), configurable: true, writable: true });
  }
}

// Ensure RTL tears down between tests
afterEach(() => {
  cleanup();
});
