import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/http', () => ({
  default: {
    post: vi.fn(() => Promise.resolve({ data: {} })),
    get: vi.fn(() => Promise.resolve({ data: {} })),
  },
}));

import api from '@/lib/http';
import { createSession, getSuggestions } from './agentIntake';

describe('agentIntake language payloads', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('uses persisted Arabic for session creation when i18n passes stale English', async () => {
    localStorage.setItem('lang', 'ar');

    await createSession('en');

    expect(api.post).toHaveBeenCalledWith('/agent-intake/sessions', { language: 'ar' });
  });

  it('uses persisted Arabic for suggestions when i18n passes stale English', async () => {
    localStorage.setItem('lang', 'ar');

    await getSuggestions('s1', 'en');

    expect(api.post).toHaveBeenCalledWith('/agent-intake/sessions/s1/suggestions', { language: 'ar' });
  });

  it('falls back to the passed language when no persisted language exists', async () => {
    await createSession('en');

    expect(api.post).toHaveBeenCalledWith('/agent-intake/sessions', { language: 'en' });
  });
});
