import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import i18n from '@/i18n';

// Mock the axios-based service layer.
const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/http', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    default: {
      get: (...a) => mockGet(...a),
      post: (...a) => mockPost(...a),
    },
  };
});

import RoleTemplatePicker from '../RoleTemplatePicker';

const FAKE_TEMPLATES = [
  {
    template_id: 'people_manager_v1',
    template_version: '1.0.0',
    context_name: 'People Manager - Generic',
    description: 'First- or second-level manager.',
    context_values: { job_level: 'Manager' },
    dimension_requirements: [],
  },
  {
    template_id: 'senior_leader_v1',
    template_version: '1.0.0',
    context_name: 'Senior Leader - Generic',
    description: 'Senior manager / director.',
    context_values: { job_level: 'Senior Manager' },
    dimension_requirements: [],
  },
];

describe('RoleTemplatePicker', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    i18n.changeLanguage('en');
  });

  test('renders trigger button closed by default', () => {
    render(<RoleTemplatePicker sessionId="sess-1" />);
    expect(screen.getByTestId('role-template-picker-trigger')).toBeInTheDocument();
    expect(screen.queryByTestId('role-template-picker-modal')).toBeNull();
  });

  test('opens modal and loads templates when trigger clicked', async () => {
    mockGet.mockResolvedValueOnce({ data: FAKE_TEMPLATES });
    render(<RoleTemplatePicker sessionId="sess-1" />);
    fireEvent.click(screen.getByTestId('role-template-picker-trigger'));

    await waitFor(() =>
      expect(screen.getByTestId('role-template-picker-modal')).toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(mockGet).toHaveBeenCalledWith('/role-templates'),
    );
    await waitFor(() =>
      expect(screen.getByText('People Manager - Generic')).toBeInTheDocument(),
    );
    expect(screen.getByText('Senior Leader - Generic')).toBeInTheDocument();
  });

  test('applies template and calls onApplied with context + template', async () => {
    mockGet.mockResolvedValueOnce({ data: FAKE_TEMPLATES });
    const fakeCtx = { id: 'ctx-1', session_id: 'sess-1' };
    mockPost.mockResolvedValueOnce({ data: fakeCtx });

    const onApplied = vi.fn();
    render(<RoleTemplatePicker sessionId="sess-1" onApplied={onApplied} />);

    fireEvent.click(screen.getByTestId('role-template-picker-trigger'));
    await waitFor(() =>
      expect(screen.getByText('People Manager - Generic')).toBeInTheDocument(),
    );
    fireEvent.click(
      screen.getByTestId('role-template-picker-apply-people_manager_v1'),
    );

    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith(
        '/role-templates/people_manager_v1/apply-to-session/sess-1',
      ),
    );
    await waitFor(() =>
      expect(onApplied).toHaveBeenCalledWith(
        fakeCtx,
        expect.objectContaining({ template_id: 'people_manager_v1' }),
      ),
    );
  });

  test('surfaces a translated error when template load fails', async () => {
    i18n.addResourceBundle('en', 'errors', { SERVER_ERROR: 'TRANSLATED SERVER_ERROR' }, true, true);
    mockGet.mockRejectedValueOnce({
      response: { status: 500, data: { detail: 'boom', error_code: 'SERVER_ERROR' } },
    });
    render(<RoleTemplatePicker sessionId="sess-1" />);
    fireEvent.click(screen.getByTestId('role-template-picker-trigger'));

    await waitFor(() =>
      expect(screen.getByTestId('role-template-picker-error')).toHaveTextContent(
        'TRANSLATED SERVER_ERROR',
      ),
    );
    expect(screen.getByTestId('role-template-picker-error')).not.toHaveTextContent('boom');
  });

  test('surfaces a translated error when apply fails', async () => {
    i18n.addResourceBundle('en', 'errors', { SESSION_NOT_FOUND: 'TRANSLATED SESSION_NOT_FOUND' }, true, true);
    mockGet.mockResolvedValueOnce({ data: FAKE_TEMPLATES });
    mockPost.mockRejectedValueOnce({
      response: { status: 404, data: { detail: 'Session not found', error_code: 'SESSION_NOT_FOUND' } },
    });

    render(<RoleTemplatePicker sessionId="sess-x" />);
    fireEvent.click(screen.getByTestId('role-template-picker-trigger'));
    await waitFor(() =>
      expect(screen.getByText('People Manager - Generic')).toBeInTheDocument(),
    );
    fireEvent.click(
      screen.getByTestId('role-template-picker-apply-people_manager_v1'),
    );

    await waitFor(() =>
      expect(screen.getByTestId('role-template-picker-error')).toHaveTextContent(
        'TRANSLATED SESSION_NOT_FOUND',
      ),
    );
  });
});
