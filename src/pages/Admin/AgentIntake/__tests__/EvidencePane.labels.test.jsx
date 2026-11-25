/* BUG-57: the live evidence rail showed raw captured values ("onsite", "3",
   "customer_facing", "Professional") — it now uses the recap formatter. */
import { describe, test, expect, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import i18n from '@/i18n';
import { EvidencePane } from '../EvidencePane';

afterEach(async () => { await i18n.changeLanguage('en'); });

const EVIDENCE = {
  decision_scope: { autonomy_level: 2, risk: 4 },
  seniority: { level: 'Senior Manager', years_experience_expected: 3 },
  context: { work_mode: 'onsite', flags: ['customer_facing', 'high_volume'] },
};
const renderPane = () => render(<EvidencePane evidence={EVIDENCE} currentStage="success_indicators" />);

describe('EvidencePane values', () => {
  test('EN: labels and n/5 scales', async () => {
    await i18n.changeLanguage('en');
    const { container } = renderPane();
    const text = container.textContent;
    for (const s of ['2/5', '4/5', 'Senior Manager', '3 years of experience', 'On-site', 'Customer-facing, High volume']) {
      expect(text).toContain(s);
    }
    expect(text).not.toMatch(/onsite|customer_facing|high_volume/);
  });

  test('AR: no raw codes or English values', async () => {
    await i18n.changeLanguage('ar');
    const { container } = renderPane();
    const text = container.textContent;
    for (const s of ['2 من 5', 'مدير أول', 'خبرة 3 سنوات', 'حضوري في موقع العمل', 'تواصل مع العملاء, حجم عمل مرتفع']) {
      expect(text).toContain(s);
    }
    expect(text).not.toMatch(/onsite|customer|Senior Manager|\/5/);
  });
});
