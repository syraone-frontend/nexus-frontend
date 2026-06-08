import { describe, test, expect, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useIntakeSession } from '../useIntakeSession';
import * as api from '../../../../api/agentIntake';

vi.mock('../../../../api/agentIntake');

describe('useIntakeSession', () => {
  test('start creates a session and stores it', async () => {
    api.createSession.mockResolvedValue({
      id: 's1',
      current_stage: 'role_identity',
      turns: [],
      evidence: {},
      status: 'in_progress',
    });
    const { result } = renderHook(() => useIntakeSession());
    await act(async () => {
      await result.current.start();
    });
    await waitFor(() => expect(result.current.session.id).toBe('s1'));
  });

  test('postTurn updates session', async () => {
    api.createSession.mockResolvedValue({
      id: 's1',
      current_stage: 'role_identity',
      turns: [],
      evidence: {},
      status: 'in_progress',
    });
    api.postTurn.mockResolvedValue({
      id: 's1',
      current_stage: 'job_purpose',
      turns: [{ turn_index: 0, role: 'user', content: 'hi' }],
      evidence: { role_identity: { role_title: 'X' } },
      status: 'in_progress',
    });
    const { result } = renderHook(() => useIntakeSession());
    await act(async () => {
      await result.current.start();
    });
    await act(async () => {
      await result.current.postTurn('hi');
    });
    await waitFor(() =>
      expect(result.current.session.current_stage).toBe('job_purpose')
    );
  });

  test('resume loads an existing session by id', async () => {
    api.getSession.mockResolvedValue({
      id: 's-existing',
      current_stage: 'key_duties',
      turns: [{ turn_index: 0, role: 'assistant', content: 'welcome back' }],
      evidence: { role_identity: { role_title: 'X' } },
      status: 'in_progress',
    });
    const { result } = renderHook(() => useIntakeSession());
    await act(async () => {
      await result.current.resume('s-existing');
    });
    await waitFor(() => expect(result.current.session.id).toBe('s-existing'));
    expect(api.getSession).toHaveBeenCalledWith('s-existing');
    expect(result.current.session.current_stage).toBe('key_duties');
  });
});
