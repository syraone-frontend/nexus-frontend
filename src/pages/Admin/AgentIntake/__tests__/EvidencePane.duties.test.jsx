import { describe, it, expect, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import i18n from '@/i18n';
import { EvidencePane } from '../EvidencePane';

beforeEach(async () => { await i18n.changeLanguage('en'); });

const EVIDENCE = {
  key_duties: {
    duties: [
      { name: 'Plan and deliver lessons', importance: 5 },
      { name: 'Assess student progress', importance: 4 },
    ],
  },
};

describe('EvidencePane — duties rendering', () => {
  it('lists duty names instead of leaking raw JSON', () => {
    const { container } = render(
      <EvidencePane evidence={EVIDENCE} currentStage="key_duties" />
    );
    const text = container.textContent;

    expect(text).not.toMatch(/\{"/);
    expect(text).not.toMatch(/"importance"/);
    expect(text).toMatch(/Plan and deliver lessons/);
  });
});
