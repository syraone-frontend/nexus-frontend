import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../index.js', () => ({
  default: {
    changeLanguage: vi.fn(),
  },
}));

vi.mock('../../api/userPreferences.js', () => ({
  updateUserLanguage: vi.fn(),
}));

import i18n from '../index.js';
import { updateUserLanguage } from '../../api/userPreferences.js';
import { hydrateLanguageFromUser } from '../hydrate.js';

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
});

describe('hydrateLanguageFromUser', () => {
  it('no-ops when user is null/undefined', () => {
    hydrateLanguageFromUser(null);
    hydrateLanguageFromUser(undefined);
    expect(i18n.changeLanguage).not.toHaveBeenCalled();
    expect(updateUserLanguage).not.toHaveBeenCalled();
    expect(localStorage.getItem('lang')).toBeNull();
  });

  it('adopts server preference when localStorage.lang is unset', () => {
    hydrateLanguageFromUser({ preferred_language: 'ar' });
    expect(i18n.changeLanguage).toHaveBeenCalledWith('ar');
    expect(localStorage.getItem('lang')).toBe('ar');
    expect(updateUserLanguage).not.toHaveBeenCalled();
  });

  it('defaults missing server preference to "en"', () => {
    hydrateLanguageFromUser({});
    expect(i18n.changeLanguage).toHaveBeenCalledWith('en');
    expect(localStorage.getItem('lang')).toBe('en');
  });

  it('syncs local choice TO server when localStorage.lang differs', () => {
    localStorage.setItem('lang', 'ar');
    hydrateLanguageFromUser({ preferred_language: 'en' });
    expect(updateUserLanguage).toHaveBeenCalledWith('ar');
    expect(i18n.changeLanguage).not.toHaveBeenCalled();
    // localStorage choice preserved
    expect(localStorage.getItem('lang')).toBe('ar');
  });

  it('no-ops when localStorage.lang matches server preference', () => {
    localStorage.setItem('lang', 'ar');
    hydrateLanguageFromUser({ preferred_language: 'ar' });
    expect(i18n.changeLanguage).not.toHaveBeenCalled();
    expect(updateUserLanguage).not.toHaveBeenCalled();
  });
});
