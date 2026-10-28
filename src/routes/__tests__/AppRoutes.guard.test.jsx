import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Outlet } from 'react-router-dom';

// F-01: typing an admin URL used to render the page for any signed-in role.
vi.mock('@/hooks/useAuth', () => ({ useAuth: vi.fn() }));
vi.mock('@/components/layout/AppLayout', () => ({ default: () => <Outlet /> }));
vi.mock('@/pages/Login/Login', () => ({ default: () => <div>LOGIN</div> }));
vi.mock('@/pages/Unauthorized/Unauthorized', () => ({ default: () => <div>FORBIDDEN</div> }));
vi.mock('@/pages/Admin/UserManagement/UserManagement', () => ({ default: () => <div>USERS</div> }));
vi.mock('@/pages/Reports/ReportList', () => ({ default: () => <div>REPORTS</div> }));
vi.mock('@/pages/Dashboard/CandidateDashboard', () => ({ default: () => <div>ASSESSMENTS</div> }));
vi.mock('@/pages/Candidates/CreateCandidate', () => ({ default: () => <div>CREATE CANDIDATE</div> }));

import { useAuth } from '@/hooks/useAuth';
import AppRoutes from '../AppRoutes';

function visit(path, role) {
  useAuth.mockReturnValue({ isAuthenticated: true, user: { role } });
  window.history.pushState({}, '', path);
  render(<AppRoutes />);
}

beforeEach(() => useAuth.mockReset());

describe('AppRoutes role guard', () => {
  it('sends a candidate who types an admin URL to /unauthorized', async () => {
    visit('/admin/users', 'candidate');
    expect(await screen.findByText('FORBIDDEN')).toBeInTheDocument();
    expect(screen.queryByText('USERS')).not.toBeInTheDocument();
  });

  it('lets an admin open the admin page', async () => {
    visit('/admin/users', 'admin');
    expect(await screen.findByText('USERS')).toBeInTheDocument();
  });

  it('keeps analytics users out of individual reports', async () => {
    visit('/reports', 'analytics');
    expect(await screen.findByText('FORBIDDEN')).toBeInTheDocument();
  });

  it('gives a legacy "user" role candidate access', async () => {
    visit('/assessments', 'user');
    expect(await screen.findByText('ASSESSMENTS')).toBeInTheDocument();
  });

  it('still guards /candidates', async () => {
    visit('/candidates', 'manager');
    expect(await screen.findByText('FORBIDDEN')).toBeInTheDocument();
  });
});
