import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, describe, test, expect, beforeEach } from 'vitest';

// Mock the axios-based service layer
const mockGet = vi.fn();
const mockPost = vi.fn();
const mockNavigate = vi.fn();

vi.mock('@/services/api', () => ({
  default: {
    get: (...a) => mockGet(...a),
    post: (...a) => mockPost(...a),
  },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

import BlueprintSummary from '../BlueprintSummary';

const FAKE_BP = {
  id: 'bp-uuid-123',
  blueprint_code: 'SPM-001',
  blueprint_version: '1.0.0',
  role_title: 'Senior Product Manager',
  role_level: 'Manager',
  job_family: 'Product',
  approval_status: 'draft',
  confidence_score: 0.82,
  dimensions: [
    {
      id: 'd1',
      dimension_id: 'D2-DC',
      weight: 1.5,
      target_level: 80,
      confidence: 0.85,
      rationale: 'Decision clarity is critical given stakeholder volume.',
      excluded: false,
    },
    {
      id: 'd2',
      dimension_id: 'D1-AA',
      weight: 1.0,
      target_level: 70,
      confidence: 0.7,
      rationale: 'Analytical accuracy for data-driven prioritisation.',
      excluded: false,
    },
    {
      id: 'd3',
      dimension_id: 'D3-AF',
      weight: 0.5,
      target_level: null,
      confidence: 0.3,
      rationale: 'low relevance for this role',
      excluded: true,
    },
  ],
};

const FAKE_EVIDENCE = {
  role_identity: { role_title: 'Senior Product Manager' },
  job_purpose: { purpose: 'Drive platform strategy' },
};

function renderSummary(props = {}) {
  return render(
    <MemoryRouter>
      <BlueprintSummary
        blueprintId="bp-uuid-123"
        evidence={FAKE_EVIDENCE}
        {...props}
      />
    </MemoryRouter>
  );
}

describe('BlueprintSummary', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockNavigate.mockReset();
    mockGet.mockResolvedValue({ data: FAKE_BP });
  });

  test('renders role title, meta, and status badge', async () => {
    renderSummary();
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Senior Product Manager',
      })
    ).toBeInTheDocument();
    expect(screen.getByText('Manager')).toBeInTheDocument();
    expect(screen.getByText('Product')).toBeInTheDocument();
    expect(screen.getByText(/82%/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Status draft/i)).toBeInTheDocument();
  });

  test('renders a row per non-excluded dimension', async () => {
    renderSummary();
    await screen.findByRole('heading', { level: 1, name: 'Senior Product Manager' });
    const rows = screen.getAllByTestId('bps-dim-row');
    expect(rows).toHaveLength(2);
    expect(screen.getByText('D2-DC')).toBeInTheDocument();
    expect(screen.getByText('D1-AA')).toBeInTheDocument();
  });

  test('Run validity gates calls gate-check endpoint and renders the report', async () => {
    mockPost.mockResolvedValueOnce({
      data: {
        overall_passed: true,
        validity_tier: 'operational',
        checks: [
          { name: 'relevance', passed: true, severity: 'info', details: {} },
          { name: 'coverage', passed: true, severity: 'info', details: {} },
        ],
      },
    });
    renderSummary();
    await screen.findByRole('heading', { level: 1, name: 'Senior Product Manager' });
    fireEvent.click(screen.getByTestId('bps-run-gates'));

    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        '/blueprints/bp-uuid-123/gate-check'
      );
    });
    expect(await screen.findByText(/PASS/)).toBeInTheDocument();
    expect(screen.getByText('relevance')).toBeInTheDocument();
  });

  test('Open in editor navigates to blueprint editor route', async () => {
    renderSummary();
    await screen.findByRole('heading', { level: 1, name: 'Senior Product Manager' });
    fireEvent.click(screen.getByTestId('bps-open-editor'));
    expect(mockNavigate).toHaveBeenCalledWith(
      '/admin/blueprints/bp-uuid-123'
    );
  });
});
