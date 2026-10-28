import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import i18n from '../../i18n/index.js';
import LanguageSwitcher from './LanguageSwitcher.jsx';

vi.mock('../../api/userPreferences.js', () => ({
  updateUserLanguage: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../../hooks/useAuth.js', () => ({
  useAuth: () => ({ user: null }),
}));

describe('LanguageSwitcher', () => {
  beforeEach(() => {
    localStorage.clear();
    i18n.changeLanguage('en');
  });

  it('renders EN/AR toggle', () => {
    render(<LanguageSwitcher />);
    expect(screen.getByText('EN')).toBeInTheDocument();
    expect(screen.getByText('AR')).toBeInTheDocument();
  });

  it('changing to AR updates i18n language and localStorage', async () => {
    render(<LanguageSwitcher />);
    fireEvent.click(screen.getByText('AR'));
    // wait a tick for the async setLang to complete
    await new Promise((r) => setTimeout(r, 0));
    expect(i18n.language).toBe('ar');
    expect(localStorage.getItem('lang')).toBe('ar');
    // Marks the choice as explicit so login hydration syncs it to the server
    expect(localStorage.getItem('nexus_lang_choice')).toBe('ar');
  });
});
