/* An Arabic admin was shown the English rationale the intake agent authored.
   The translation pass had already written rationale_ar; the API dropped the
   column and the table read the English source. Guards both halves. */
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, describe, test, expect, beforeEach, afterAll } from 'vitest';
import i18n from '@/i18n';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/http', () => ({
  default: {
    get: (...a) => mockGet(...a),
    post: (...a) => mockPost(...a),
  },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

import BlueprintSummary from '../BlueprintSummary';

const EN_RATIONALE =
  'Execution discipline is necessary for managing time and priorities.';
const AR_RATIONALE =
  'انضباط التنفيذ ضروري لإدارة الوقت والأولويات في بيئة متعددة المشاريع.';

const BP = {
  id: 'bp-1',
  blueprint_code: 'DES-001',
  blueprint_version: '1.0.0',
  role_title: 'Senior Designer',
  role_title_ar: 'مصمم أول',
  role_level: 'Professional',
  job_family: 'Design',
  job_family_ar: 'التصميم',
  approval_status: 'approved',
  dimensions: [
    {
      id: 'd1',
      dimension_id: 'D5-ED',
      weight: 1.0,
      target_level: 73,
      confidence: 0.8,
      rationale: EN_RATIONALE,
      rationale_ar: AR_RATIONALE,
      excluded: false,
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGet.mockImplementation((url) => {
    if (String(url).startsWith('/blueprints/')) return Promise.resolve({ data: BP });
    return Promise.resolve({ data: [] });
  });
});

afterAll(async () => {
  await i18n.changeLanguage('en');
});

const renderSummary = () =>
  render(
    <MemoryRouter>
      <BlueprintSummary blueprintId="bp-1" evidence={{}} />
    </MemoryRouter>
  );

describe('BlueprintSummary — Arabic authored prose', () => {
  test('shows the Arabic rationale, not the English source', async () => {
    await i18n.changeLanguage('ar');
    renderSummary();
    await waitFor(() => expect(screen.getAllByText(/انضباط التنفيذ/).length).toBeGreaterThan(0));
    expect(screen.queryByText(/Execution discipline/)).not.toBeInTheDocument();
  });

  test('shows the Arabic role title and job family', async () => {
    await i18n.changeLanguage('ar');
    renderSummary();
    await waitFor(() => expect(screen.getByText('مصمم أول')).toBeInTheDocument());
    expect(screen.getByText('التصميم')).toBeInTheDocument();
  });

  test('keeps the English source in English', async () => {
    await i18n.changeLanguage('en');
    renderSummary();
    await waitFor(() => expect(screen.getAllByText(/Execution discipline/).length).toBeGreaterThan(0));
    expect(screen.queryByText(/انضباط التنفيذ/)).not.toBeInTheDocument();
    expect(screen.getByText('Senior Designer')).toBeInTheDocument();
  });
});
