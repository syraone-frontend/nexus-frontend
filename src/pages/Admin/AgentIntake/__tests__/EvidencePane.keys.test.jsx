import { it, expect, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import i18n from '@/i18n';
import { EvidencePane } from '../EvidencePane';

afterEach(async () => { await i18n.changeLanguage('en'); });

// BUG-30: evidence field keys showed as raw English ("role title") in Arabic.
it('translates evidence field keys in Arabic', async () => {
  await i18n.changeLanguage('ar');
  const { container } = render(
    <EvidencePane
      evidence={{ role_identity: { role_title: 'مشرف', job_family: 'خدمة العملاء' } }}
      currentStage="role_identity"
    />
  );
  expect(container.textContent).toContain('المسمى الوظيفي');
  expect(container.textContent).not.toMatch(/role\s*title/i);
});
