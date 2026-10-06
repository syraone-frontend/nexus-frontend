/* The preview modal renders the raw proposal (session.translation_output), so
   it kept showing the agent's English prose in an Arabic UI even after the
   finalize step had produced Arabic. Covers rationale, excluded reason and
   the dimension name. */
import { render, screen } from '@testing-library/react';
import { vi, describe, test, expect, afterAll } from 'vitest';
import i18n from '@/i18n';

import { DimensionPreview } from '../DimensionPreview';

const PROPOSAL = {
  confidence_score: 0.8,
  required_dimensions: [
    {
      dimension_id: 'D5-ED',
      dimension_name: 'Execution Discipline',
      weight: 1.0,
      target_level: 73,
      confidence: 0.8,
      rationale: 'Execution discipline is necessary for managing time.',
      rationale_ar: 'انضباط التنفيذ ضروري لإدارة الوقت والأولويات.',
    },
  ],
  excluded_dimensions: [
    {
      dimension_id: 'D3-AD',
      dimension_name: 'Achievement Drive',
      reason: 'Not central to this role as described.',
      reason_ar: 'ليس محوريًا لهذا الدور كما ورد وصفه.',
    },
  ],
};

afterAll(async () => {
  await i18n.changeLanguage('en');
});

const renderPreview = () =>
  render(<DimensionPreview proposal={PROPOSAL} onClose={vi.fn()} />);

describe('DimensionPreview — Arabic authored prose', () => {
  test('shows the Arabic rationale and excluded reason', async () => {
    await i18n.changeLanguage('ar');
    renderPreview();
    expect(screen.getByText(/انضباط التنفيذ ضروري/)).toBeInTheDocument();
    expect(screen.getByText(/ليس محوريًا لهذا الدور/)).toBeInTheDocument();
    expect(screen.queryByText(/Execution discipline is necessary/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Not central to this role/)).not.toBeInTheDocument();
  });

  test('resolves dimension names through the glossary, not the agent English', async () => {
    await i18n.changeLanguage('ar');
    renderPreview();
    expect(screen.queryByText('Execution Discipline')).not.toBeInTheDocument();
    expect(screen.queryByText('Achievement Drive')).not.toBeInTheDocument();
  });

  test('keeps the English source in English', async () => {
    await i18n.changeLanguage('en');
    renderPreview();
    expect(screen.getByText(/Execution discipline is necessary/)).toBeInTheDocument();
    expect(screen.getByText(/Not central to this role/)).toBeInTheDocument();
    expect(screen.queryByText(/انضباط التنفيذ ضروري/)).not.toBeInTheDocument();
  });
});
