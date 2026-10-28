import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '@/i18n';

vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(), put: vi.fn(), post: vi.fn() },
  translateError: (e) => e?.response?.data?.detail || e?.message || '',
}));
// Answer an item with one click; the real renderer is irrelevant here.
vi.mock('@/components/assessment/ItemRenderer', () => ({
  default: ({ onChange }) => <button type="button" onClick={() => onChange('3')}>ANSWER</button>,
}));
vi.mock('../CompletionScreen', () => ({ default: () => <div>COMPLETED</div> }));

import api from '@/lib/http';
import AssessmentShell from '../AssessmentShell';

// F-11 + backend answers (plan Part 8a, Q5): re-posting /responses is safe,
// but /advance-module is not — each call moves one module forward, so a blind
// retry after a timeout skips a module.

let moduleIndex;
let status;

function renderShell() {
  return render(
    <MemoryRouter initialEntries={['/assessment/s1']}>
      <Routes>
        <Route path="/assessment/:sessionId" element={<AssessmentShell />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function answerAndSubmit() {
  fireEvent.click(await screen.findByText('ANSWER'));
  fireEvent.click(screen.getByRole('button', { name: /next section/i }));
}

const timeout = () => Object.assign(new Error('timeout of 30000ms exceeded'), { code: 'ECONNABORTED', request: {} });
const calls = (fn, path) => fn.mock.calls.filter(([url]) => url.endsWith(path)).length;

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
  moduleIndex = 0;
  status = 'in_progress';
  api.get.mockImplementation((url) => {
    if (url.endsWith('/progress')) return Promise.resolve({ data: { status, consent_given: true } });
    if (url.endsWith('/next-module')) {
      return Promise.resolve({
        data: { items: [{ item_id: `i${moduleIndex}` }], module: `M${moduleIndex}`, module_index: moduleIndex, total_modules: 3 },
      });
    }
    return Promise.resolve({ data: {} });
  });
  api.put.mockResolvedValue({ data: {} });
});

describe('AssessmentShell submit retry', () => {
  it('keeps the module on screen and retries only the advance when it failed', async () => {
    api.post.mockImplementation((url) => {
      if (url.endsWith('/responses')) return Promise.resolve({ data: { submitted: 1 } });
      if (url.endsWith('/advance-module')) {
        // First advance never reached the server; the second one works
        if (calls(api.post, '/advance-module') === 1) return Promise.reject(timeout());
        moduleIndex += 1;
        return Promise.resolve({ data: {} });
      }
      return Promise.resolve({ data: {} });
    });
    renderShell();

    await answerAndSubmit();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('ANSWER')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /next section/i }));
    await waitFor(() => expect(screen.getByText('M1')).toBeInTheDocument());

    expect(calls(api.post, '/responses')).toBe(1);
    expect(calls(api.post, '/advance-module')).toBe(2);
  });

  it('does not advance again when the timed-out advance actually succeeded', async () => {
    api.post.mockImplementation((url) => {
      if (url.endsWith('/responses')) return Promise.resolve({ data: { submitted: 1 } });
      if (url.endsWith('/advance-module')) {
        // The server moved on, but the response was lost
        moduleIndex += 1;
        return Promise.reject(timeout());
      }
      return Promise.resolve({ data: {} });
    });
    renderShell();

    await answerAndSubmit();
    await screen.findByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: /next section/i }));

    await waitFor(() => expect(screen.getByText('M1')).toBeInTheDocument());
    expect(calls(api.post, '/advance-module')).toBe(1);
    expect(moduleIndex).toBe(1);
  });

  it('shows the completion screen when the session already stopped accepting responses', async () => {
    api.post.mockImplementation((url) => {
      if (url.endsWith('/responses')) {
        status = 'completed';
        return Promise.reject({ response: { status: 400, data: { error_code: 'SESSION_NOT_ACCEPTING_RESPONSES' } } });
      }
      return Promise.resolve({ data: {} });
    });
    renderShell();

    await answerAndSubmit();

    expect(await screen.findByText('COMPLETED')).toBeInTheDocument();
    expect(calls(api.post, '/advance-module')).toBe(0);
  });
});

describe('AssessmentShell load errors', () => {
  it('offers a retry that reloads the session', async () => {
    let first = true;
    api.get.mockImplementation((url) => {
      if (url.endsWith('/progress')) {
        if (first) { first = false; return Promise.reject(timeout()); }
        return Promise.resolve({ data: { status: 'in_progress', consent_given: true } });
      }
      if (url.endsWith('/next-module')) {
        return Promise.resolve({ data: { items: [{ item_id: 'i0' }], module: 'M0', module_index: 0, total_modules: 1 } });
      }
      return Promise.resolve({ data: {} });
    });
    renderShell();

    fireEvent.click(await screen.findByRole('button', { name: /try again/i }));

    expect(await screen.findByText('ANSWER')).toBeInTheDocument();
  });
});
