import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';

import StickyTicker from '../StickyTicker';

const defaultProps = { sectionLabel: 'Summary', sessionId: 'abc12345-0000', composite: 64 };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('StickyTicker — scroll handling', () => {
  it('coalesces a burst of native scroll events into a single requestAnimationFrame instead of recomputing on every tick', () => {
    // The ticker is position:fixed + backdrop-filter, so a state update (and
    // therefore a repaint) on every 'scroll' event is exactly the kind of
    // per-frame-or-worse work that is cheap on Chrome but visibly janks on
    // Safari/WebKit's compositor. One rAF-batched update per burst is the fix.
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);

    render(
      <MemoryRouter>
        <StickyTicker {...defaultProps} />
      </MemoryRouter>
    );
    raf.mockClear(); // ignore any mount-time scheduling, only the scroll burst matters

    for (let i = 0; i < 20; i++) {
      document.dispatchEvent(new Event('scroll'));
    }

    expect(raf).toHaveBeenCalledTimes(1);
  });

  it('still updates progress and visibility once the batched animation frame runs', () => {
    let flush;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { flush = cb; return 1; });
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(300);
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(2000);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(800);

    const { container } = render(
      <MemoryRouter>
        <StickyTicker {...defaultProps} />
      </MemoryRouter>
    );

    document.dispatchEvent(new Event('scroll'));
    expect(flush).toBeTypeOf('function');
    act(() => flush());

    expect(container.querySelector('.ticker')).toHaveClass('show');
  });
});
