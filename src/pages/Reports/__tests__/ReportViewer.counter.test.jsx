import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn(), post: vi.fn() }, translateError: () => '' }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: 'admin' } }) }));

import { Counter } from '../ReportViewer';

afterEach(() => vi.restoreAllMocks());

// F-24: the count-up animation kept scheduling frames after unmount.
describe('Counter', () => {
  it('cancels its pending animation frame on unmount', () => {
    let nextId = 0;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => ++nextId);
    const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    const { unmount } = render(<Counter value={42} />);
    unmount();

    expect(cancel).toHaveBeenCalledWith(nextId);
  });
});
