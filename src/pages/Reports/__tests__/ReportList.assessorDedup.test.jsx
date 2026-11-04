import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';

const navigateSpy = vi.fn();
const auth = vi.hoisted(() => ({ role: 'assessor' }));
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => navigateSpy };
});
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { role: auth.role, full_name: 'Test' } }) }));

const day = (d) => `2026-10-${String(d).padStart(2, '0')}T10:00:00Z`;
// s1: same assessment, admin + candidate rows (the reported duplicate)
// s2: a second, distinct assessment for the same candidate
// s3: an assessment that only has a candidate report
const ROWS = [
  { id: 'r1a', session_id: 's1', subject_name: 'Nagham Essam', subject_email: 'nagham@mail.com', audience_type: 'admin', use_case: 'developmental', validity_state: 'PASS_WITH_LIMITS', generated_at: day(27) },
  { id: 'r1c', session_id: 's1', subject_name: 'Nagham Essam', subject_email: 'nagham@mail.com', audience_type: 'candidate', use_case: 'developmental', validity_state: 'PASS_WITH_LIMITS', generated_at: day(27) },
  { id: 'r2c', session_id: 's2', subject_name: 'Nagham Essam', subject_email: 'nagham@mail.com', audience_type: 'candidate', use_case: 'selection', validity_state: 'VALID', generated_at: day(20) },
  { id: 'r2a', session_id: 's2', subject_name: 'Nagham Essam', subject_email: 'nagham@mail.com', audience_type: 'admin', use_case: 'selection', validity_state: 'VALID', generated_at: day(20) },
  { id: 'r3c', session_id: 's3', subject_name: 'Omar Farouk', subject_email: 'omar@nw.co', audience_type: 'candidate', use_case: 'developmental', validity_state: 'VALID', generated_at: day(10) },
];

vi.mock('@/lib/http', () => ({
  default: {
    get: vi.fn((url) => Promise.resolve({ data: url === '/reports' ? ROWS : [] })),
    post: vi.fn(),
  },
}));

import ReportList from '../ReportList';

const bodyRows = () => screen.getAllByRole('row').slice(1);
const audienceOf = (row) => within(row).getAllByRole('cell')[1].textContent;

function renderList() {
  return render(<MemoryRouter initialEntries={['/reports']}><ReportList /></MemoryRouter>);
}

describe('Assessor Reports listing: one row per assessment', () => {
  beforeEach(() => { vi.clearAllMocks(); auth.role = 'assessor'; });

  it('shows only the admin row when an assessment has admin and candidate reports', async () => {
    renderList();
    await screen.findByText('Omar Farouk');
    const rows = bodyRows();
    // s1 and s2 once each (admin), s3 once (its only report)
    expect(rows).toHaveLength(3);
    expect(rows.map(audienceOf)).toEqual(['Admin', 'Admin', 'Candidate']);
    expect(screen.getAllByText('Nagham Essam')).toHaveLength(2);
  });

  it('keeps navigation to the assessor report', async () => {
    renderList();
    await screen.findByText('Omar Farouk');
    fireEvent.click(bodyRows()[1]);
    await waitFor(() => expect(navigateSpy).toHaveBeenCalledWith('/reports/s2/assessor'));
  });

  it('still lists every audience row for admins', async () => {
    auth.role = 'admin';
    renderList();
    await screen.findByText('Omar Farouk');
    expect(bodyRows()).toHaveLength(5);
  });
});
