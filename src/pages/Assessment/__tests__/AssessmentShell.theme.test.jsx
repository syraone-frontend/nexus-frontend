import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import i18n from '@/i18n';

vi.mock('@/lib/http', () => {
  const get = vi.fn();
  return {
    default: { get, put: vi.fn(), post: vi.fn() },
    translateError: (e) => e?.message || '',
  };
});

import api from '@/lib/http';
import AssessmentShell from '../AssessmentShell';

const ITEM = { item_id: 'i1', method_family: 'likert', item_text: 'I plan ahead.' };

function renderShell() {
  return render(
    <MemoryRouter initialEntries={['/assessment/sess-1']}>
      <Routes>
        <Route path="/assessment/:sessionId" element={<AssessmentShell />} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
  document.documentElement.classList.remove('dark');
  api.get.mockImplementation((url) => {
    if (url.includes('/progress')) return Promise.resolve({ data: { status: 'in_progress', consent_given: true } });
    if (url.includes('/next-module')) {
      return Promise.resolve({ data: { items: [ITEM], module: 'D1', module_index: 0, total_modules: 1 } });
    }
    return Promise.resolve({ data: {} });
  });
});

afterEach(async () => {
  document.documentElement.classList.remove('dark');
  await i18n.changeLanguage('en');
});

describe('AssessmentShell — theme', () => {
  it('follows the global (light) theme and offers a toggle in the header', async () => {
    renderShell();
    const toggle = await screen.findByRole('button', { name: 'Switch to dark theme' }, { timeout: 5000 });
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    fireEvent.click(toggle);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('draws progress as a scaleX meter, not a width animation', async () => {
    const { container } = renderShell();
    await screen.findByRole('button', { name: 'Switch to dark theme' }, { timeout: 5000 });
    const fill = container.querySelector('[style*="scaleX"]');
    expect(fill).not.toBeNull();
    expect(fill.style.width).toBe('');
  });
});
