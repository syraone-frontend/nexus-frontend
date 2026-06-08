import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi, describe, test, expect, beforeEach, beforeAll } from 'vitest';
import i18n from '@/i18n';

beforeAll(() => {
  i18n.changeLanguage('en');
});

// Mock the axios-based service layer
const mockGet = vi.fn();
const mockPost = vi.fn();
const mockNavigate = vi.fn();

vi.mock('@/lib/http', () => ({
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
  approval_status: 'approved',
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

const FAKE_BP_DRAFT = { ...FAKE_BP, approval_status: 'draft' };

const FAKE_EVIDENCE = {
  role_identity: { role_title: 'Senior Product Manager' },
  job_purpose: { purpose: 'Drive platform strategy' },
};

const PASSING_GATE_REPORT = {
  overall_passed: true,
  validity_tier: 'selection_ready',
  checks: [
    { name: 'relevance', passed: true, severity: 'blocking', details: {} },
    { name: 'two_source', passed: true, severity: 'blocking', details: {} },
    { name: 'rationale', passed: true, severity: 'blocking', details: {} },
  ],
};

const BLOCKED_GATE_REPORT = {
  overall_passed: false,
  validity_tier: 'blocked',
  checks: [
    { name: 'relevance', passed: true, severity: 'blocking', details: {} },
    {
      name: 'two_source',
      passed: false,
      severity: 'blocking',
      details: { count: 1, min: 2 },
      remediation: 'Add a second evidence source.',
    },
  ],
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

  test('renders role title, meta, and approved status pill when gates pass', async () => {
    renderSummary({ gateReport: PASSING_GATE_REPORT, approved: true, blueprint: FAKE_BP });
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Senior Product Manager',
      })
    ).toBeInTheDocument();
    expect(screen.getByText('Manager')).toBeInTheDocument();
    expect(screen.getByText('Product')).toBeInTheDocument();
    expect(screen.getByText(/82%/)).toBeInTheDocument();
    const pill = screen.getByTestId('bps-status-pill');
    expect(pill).toHaveTextContent(/Ready to assign/i);
  });

  test('renders a row per non-excluded dimension', async () => {
    renderSummary({ gateReport: PASSING_GATE_REPORT, approved: true, blueprint: FAKE_BP });
    await screen.findByRole('heading', { level: 1, name: 'Senior Product Manager' });
    const rows = screen.getAllByTestId('bps-dim-row');
    expect(rows).toHaveLength(2);
    expect(screen.getByText('D2-DC')).toBeInTheDocument();
    expect(screen.getByText('D1-AA')).toBeInTheDocument();
  });

  test('shows the domain rollup count (distinct D-prefixes of proposed dims)', async () => {
    renderSummary({ gateReport: PASSING_GATE_REPORT, approved: true, blueprint: FAKE_BP });
    await screen.findByRole('heading', { level: 1, name: 'Senior Product Manager' });
    // proposed dims D2-DC + D1-AA => domains D1 + D2 => 2 domains
    expect(screen.getByTestId('bps-domain-count')).toHaveTextContent('2');
  });

  test('humanises the validity tier instead of showing the raw enum', async () => {
    const advisory = {
      overall_passed: false,
      validity_tier: 'advisory_only',
      checks: [{ name: 'relevance', passed: false, severity: 'blocking', details: {} }],
    };
    renderSummary({ gateReport: advisory, approved: true, blueprint: FAKE_BP });
    await screen.findByRole('heading', { level: 1, name: 'Senior Product Manager' });
    const gate = screen.getByTestId('bps-gate-report');
    // The gate verdict must humanise the tier — no raw snake_case enum.
    expect(within(gate).queryByText(/advisory_only/)).not.toBeInTheDocument();
    expect(within(gate).getByText(/Advisory only/i)).toBeInTheDocument();
  });

  test('approved: shows Assign-to-candidate primary CTA and inline gate report', async () => {
    renderSummary({ gateReport: PASSING_GATE_REPORT, approved: true, blueprint: FAKE_BP });
    await screen.findByRole('heading', { level: 1, name: 'Senior Product Manager' });

    expect(screen.getByTestId('bps-assign-candidate')).toBeInTheDocument();
    expect(screen.getByTestId('bps-customize')).toBeInTheDocument();
    expect(screen.getByTestId('bps-open-editor')).toBeInTheDocument();
    expect(screen.getByTestId('bps-gate-report')).toBeInTheDocument();
    // No legacy "Run validity gates" button anywhere
    expect(screen.queryByText(/Run validity gates/i)).not.toBeInTheDocument();
  });

  test('approved: assign CTA opens form picker, picking a form navigates with form_id+blueprint_id', async () => {
    mockGet.mockImplementation((url) => {
      if (url === '/forms') {
        return Promise.resolve({
          data: [
            { id: 'form-A', name: 'Default base form A' },
            { id: 'form-B', name: 'Long form B' },
          ],
        });
      }
      return Promise.resolve({ data: FAKE_BP });
    });

    renderSummary({ gateReport: PASSING_GATE_REPORT, approved: true, blueprint: FAKE_BP });
    await screen.findByRole('heading', { level: 1, name: 'Senior Product Manager' });

    fireEvent.click(screen.getByTestId('bps-assign-candidate'));

    await waitFor(() =>
      expect(screen.getByTestId('bps-form-picker')).toBeInTheDocument()
    );

    // Default selected → form-A (first one)
    const select = await screen.findByTestId('bps-form-select');
    expect(select.value).toBe('form-A');

    fireEvent.click(screen.getByTestId('bps-confirm-assign'));
    expect(mockNavigate).toHaveBeenCalledWith(
      '/admin/sessions?form_id=form-A&blueprint_id=bp-uuid-123'
    );
  });

  test('approved: Customize CTA opens picker, confirming clones a session form and routes to its editor', async () => {
    mockGet.mockImplementation((url) => {
      if (url === '/forms') {
        return Promise.resolve({
          data: [
            { id: 'form-A', name: 'Default base form A' },
            { id: 'form-B', name: 'Long form B' },
          ],
        });
      }
      return Promise.resolve({ data: FAKE_BP });
    });
    mockPost.mockResolvedValue({ data: { id: 'sf-new-789' } });

    renderSummary({ gateReport: PASSING_GATE_REPORT, approved: true, blueprint: FAKE_BP });
    await screen.findByRole('heading', { level: 1, name: 'Senior Product Manager' });

    fireEvent.click(screen.getByTestId('bps-customize'));

    await waitFor(() =>
      expect(screen.getByTestId('bps-form-picker')).toBeInTheDocument()
    );

    const select = await screen.findByTestId('bps-form-select');
    expect(select.value).toBe('form-A');

    fireEvent.click(screen.getByTestId('bps-confirm-customize'));

    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith('/session-forms/', {
        blueprint_id: 'bp-uuid-123',
        base_form_id: 'form-A',
      })
    );
    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith('/admin/session-forms/sf-new-789')
    );
  });

  test('not-approved: shows Review-needed pill, gate report, and Open in editor as the only CTA', async () => {
    renderSummary({
      gateReport: BLOCKED_GATE_REPORT,
      approved: false,
      blueprint: FAKE_BP_DRAFT,
    });
    await screen.findByRole('heading', { level: 1, name: 'Senior Product Manager' });

    const pill = screen.getByTestId('bps-status-pill');
    expect(pill).toHaveTextContent(/Review needed/i);
    expect(screen.getByTestId('bps-gate-report')).toBeInTheDocument();
    expect(screen.getByText(/Add a second evidence source/i)).toBeInTheDocument();

    expect(screen.getByTestId('bps-open-editor')).toBeInTheDocument();
    expect(screen.queryByTestId('bps-assign-candidate')).not.toBeInTheDocument();
    expect(screen.queryByTestId('bps-customize')).not.toBeInTheDocument();
  });

  test('Open in editor navigates to assessment editor route', async () => {
    renderSummary({
      gateReport: BLOCKED_GATE_REPORT,
      approved: false,
      blueprint: FAKE_BP_DRAFT,
    });
    await screen.findByRole('heading', { level: 1, name: 'Senior Product Manager' });
    fireEvent.click(screen.getByTestId('bps-open-editor'));
    expect(mockNavigate).toHaveBeenCalledWith('/admin/blueprints/bp-uuid-123');
  });

  test('approved + sessionFormId: primary CTA routes to configure page', async () => {
    renderSummary({
      gateReport: PASSING_GATE_REPORT,
      approved: true,
      blueprint: FAKE_BP,
      sessionFormId: 'sf-uuid-xyz',
    });
    await screen.findByRole('heading', { level: 1, name: 'Senior Product Manager' });

    const configureBtn = screen.getByTestId('bps-configure-assessment');
    expect(configureBtn).toBeInTheDocument();
    expect(screen.getByTestId('bps-assign-defaults')).toBeInTheDocument();
    expect(screen.queryByTestId('bps-assign-candidate')).not.toBeInTheDocument();

    fireEvent.click(configureBtn);
    expect(mockNavigate).toHaveBeenCalledWith(
      '/admin/session-forms/sf-uuid-xyz'
    );
  });

  test('approved + sessionFormId: Use defaults routes to sessions with session_form_id', async () => {
    renderSummary({
      gateReport: PASSING_GATE_REPORT,
      approved: true,
      blueprint: FAKE_BP,
      sessionFormId: 'sf-uuid-xyz',
    });
    await screen.findByRole('heading', { level: 1, name: 'Senior Product Manager' });

    fireEvent.click(screen.getByTestId('bps-assign-defaults'));
    expect(mockNavigate).toHaveBeenCalledWith(
      '/admin/sessions?session_form_id=sf-uuid-xyz'
    );
  });
});
