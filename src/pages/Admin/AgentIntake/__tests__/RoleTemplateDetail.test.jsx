import { render, screen, fireEvent } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import i18n from '@/i18n';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/http', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, default: { get: (...a) => mockGet(...a), post: (...a) => mockPost(...a) } };
});

import RoleTemplatePicker from '../RoleTemplatePicker';

const LIST = [{ template_id: 'ops_lead', template_version: '1.0', context_name: 'Ops lead', description: 'Runs ops' }];
const DETAIL = {
  ...LIST[0],
  context_values: { ambiguity_level: 4, job_level: 'Manager', regions: ['GCC', 'EU'] },
  dimension_requirements: [{ dimension_id: 'D1-SA', required_level: 60, weight: 1.5, critical_threshold: 45 }],
  provenance: 'Expert panel',
  notes: null,
};

beforeEach(async () => {
  mockGet.mockReset();
  mockPost.mockReset();
  await i18n.changeLanguage('en');
  mockGet.mockImplementation((url) => Promise.resolve({
    data: url === '/role-templates' ? LIST : DETAIL,
  }));
});

describe('RoleTemplatePicker details', () => {
  test('expands a template to show its context values and requirements', async () => {
    render(<RoleTemplatePicker sessionId="s1" />);
    fireEvent.click(screen.getByTestId('role-template-picker-trigger'));
    fireEvent.click(await screen.findByTestId('role-template-picker-details-ops_lead'));
    const detail = await screen.findByTestId('role-template-detail-ops_lead');
    expect(detail).toHaveTextContent('GCC, EU');
    // Context keys read as their form labels, unknown keys as-is
    expect(detail).toHaveTextContent('Ambiguity Level');
    expect(detail).toHaveTextContent('Job Level');
    expect(detail).toHaveTextContent('regions');
    expect(detail).not.toHaveTextContent('ambiguity_level');
    expect(detail).toHaveTextContent('D1-SA');
    expect(detail).toHaveTextContent('Social Assertiveness');
    expect(detail).toHaveTextContent('45');
    expect(detail).toHaveTextContent('Source: Expert panel');
    expect(mockGet).toHaveBeenCalledWith('/role-templates/ops_lead');
    // Viewing details never applies the template
    expect(mockPost).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('role-template-picker-details-ops_lead'));
    expect(screen.queryByTestId('role-template-detail-ops_lead')).not.toBeInTheDocument();
  });

  test('shows the error when the template cannot be read', async () => {
    mockGet.mockImplementation((url) => (url === '/role-templates'
      ? Promise.resolve({ data: LIST })
      : Promise.reject({ response: { status: 404, data: { detail: 'Template gone' } } })));
    render(<RoleTemplatePicker sessionId="s1" />);
    fireEvent.click(screen.getByTestId('role-template-picker-trigger'));
    fireEvent.click(await screen.findByTestId('role-template-picker-details-ops_lead'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Template gone');
  });
});
