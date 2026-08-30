import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import i18n from '@/i18n';

vi.mock('../useIntakeSession', () => ({ useIntakeSession: vi.fn() }));
vi.mock('@/lib/http', () => ({ default: {}, translateError: (e) => e?.message || '' }));

import { useIntakeSession } from '../useIntakeSession';
import AgentIntake from '../AgentIntake';

const SESSION = {
  id: 'sess-abc',
  current_stage: 'role_identity',
  turns: [{ turn_index: 0, role: 'assistant', content: 'Hi' }],
  evidence: {},
  status: 'in_progress',
  suggestions: {},
};

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
  window.history.replaceState({}, '', '/admin/agent-intake');
});

describe('Agent Intake — surviving a refresh', () => {
  it('records the session id in the URL so a reload resumes it', async () => {
    useIntakeSession.mockReturnValue({
      session: SESSION, error: null, pending: false,
      start: vi.fn(), resume: vi.fn(), postTurn: vi.fn(),
      finalize: vi.fn(), fetchSuggestions: vi.fn(),
    });

    render(<AgentIntake />);

    await waitFor(() => {
      const resume = new URLSearchParams(window.location.search).get('resume');
      expect(resume).toBe('sess-abc');
    });
  });

  it('resumes from the URL instead of starting a new session', async () => {
    window.history.replaceState({}, '', '/admin/agent-intake?resume=sess-abc');
    const start = vi.fn();
    const resume = vi.fn();
    useIntakeSession.mockReturnValue({
      session: SESSION, error: null, pending: false,
      start, resume, postTurn: vi.fn(), finalize: vi.fn(), fetchSuggestions: vi.fn(),
    });

    render(<AgentIntake />);

    await waitFor(() => expect(resume).toHaveBeenCalledWith('sess-abc'));
    expect(start).not.toHaveBeenCalled();
  });
});
