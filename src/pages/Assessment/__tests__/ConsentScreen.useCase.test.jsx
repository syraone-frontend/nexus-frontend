import { render, screen } from '@testing-library/react';
import { beforeAll } from 'vitest';
import i18n from '@/i18n';
import ConsentScreen from '../ConsentScreen';

beforeAll(() => i18n.changeLanguage('en'));

// BUG-16: the real use_case values never matched a template, so every
// candidate saw the generic consent with no use-case disclosure.
test.each([
  ['hiring_support_validated_blueprint', /Consent for Selection Assessment/],
  ['developmental', /Consent for Development Assessment/],
])('%s gets its use-case consent text', (useCase, title) => {
  render(<ConsentScreen useCase={useCase} candidateName="" onConsent={() => {}} isSubmitting={false} />);
  expect(screen.getByText(title)).toBeInTheDocument();
});
