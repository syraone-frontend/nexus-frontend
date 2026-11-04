import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '@/i18n';

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { full_name: 'Salma', email: 's@nexus.com', role: 'admin' }, logout: vi.fn() }),
}));
import AppLayout from './AppLayout.jsx';

function renderLayout() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<div>DASH</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

const layoutCss = () => [...document.querySelectorAll('style')].map((s) => s.textContent).join('\n');

afterEach(async () => { await i18n.changeLanguage('en'); });

// F-16: the mobile drawer, menu button and skip link were pinned to the left,
// so in Arabic the drawer slid in from the wrong side.
describe('AppLayout mobile drawer direction', () => {
  it('hides the closed drawer off the right edge in Arabic', async () => {
    await i18n.changeLanguage('ar');
    renderLayout();
    const css = layoutCss();
    expect(css).toContain('translateX(105%)');
    expect(css).toMatch(/inset-inline-start:\s*0/);
    expect(css).toMatch(/padding-inline-start:\s*68px/);
    expect(css).not.toMatch(/padding-left:\s*68px/);
  });

  // The drawer rule used aside[aria-label="Primary"], but the label is
  // translated ("رئيسي"), so in Arabic the sidebar never became a drawer and
  // squeezed every page into a sideways scroll on phones.
  it('targets the sidebar by a class that does not change with the language', async () => {
    await i18n.changeLanguage('ar');
    renderLayout();
    const aside = document.querySelector('aside');
    expect(aside).toHaveClass('app-sidebar');
    expect(aside.getAttribute('aria-label')).not.toBe('Primary');
    expect(layoutCss()).toContain('aside.app-sidebar');
    expect(layoutCss()).not.toContain('aria-label="Primary"');
  });

  it('keeps the drawer sliding from the left in English', async () => {
    await i18n.changeLanguage('en');
    renderLayout();
    expect(layoutCss()).toContain('translateX(-105%)');
  });

  it('anchors the menu button and skip link to the reading start', async () => {
    await i18n.changeLanguage('ar');
    renderLayout();
    // Hidden at jsdom's (desktop) width; the layout CSS shows it under 960px
    const menuBtn = document.querySelector('.mobile-menu-btn');
    expect(menuBtn.style.insetInlineStart).toBe('12px');
    expect(screen.getByText(i18n.t('admin:appLayout.actions.skipToContent')).style.insetInlineStart).toBe('8px');
  });
});
