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

// Ensure RTL tears down between tests
afterEach(() => {
  cleanup();
});
