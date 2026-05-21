import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/http', () => ({
  default: { patch: vi.fn().mockResolvedValue(undefined) },
}));

import api from '@/lib/http';
import { updateUserLanguage } from './userPreferences.js';

beforeEach(() => vi.clearAllMocks());

describe('updateUserLanguage', () => {
  it('normalizes a region-suffixed locale (en-US) to bare "en"', async () => {
    await updateUserLanguage('en-US');
    expect(api.patch).toHaveBeenCalledWith('/auth/me/language', { language: 'en' });
  });

  it('maps any ar-* locale to "ar"', async () => {
    await updateUserLanguage('ar-SA');
    expect(api.patch).toHaveBeenCalledWith('/auth/me/language', { language: 'ar' });
  });

  it('passes clean "ar" through unchanged', async () => {
    await updateUserLanguage('ar');
    expect(api.patch).toHaveBeenCalledWith('/auth/me/language', { language: 'ar' });
  });

  it('falls back to "en" for unknown/empty input', async () => {
    await updateUserLanguage(undefined);
    expect(api.patch).toHaveBeenCalledWith('/auth/me/language', { language: 'en' });
  });
});
