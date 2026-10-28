import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const auth = vi.hoisted(() => ({ user: null }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('../Dashboard', () => ({ default: () => <div>ADMIN_DASH</div> }));
vi.mock('../CandidateDashboardHome', () => ({ default: () => <div>CANDIDATE_HOME</div> }));
vi.mock('../AssessorDashboard', () => ({ default: () => <div>ASSESSOR_DASH</div> }));
vi.mock('../ManagerDashboard', () => ({ default: () => <div>MANAGER_DASH</div> }));
vi.mock('../GovernanceDashboard', () => ({ default: () => <div>GOVERNANCE_DASH</div> }));
vi.mock('../AnalyticsDashboardMini', () => ({ default: () => <div>ANALYTICS_DASH</div> }));

import DashboardRouter from '../DashboardRouter';

// F-15: dashboards are now lazy-loaded per role; which one each role gets
// must not change.
describe('DashboardRouter', () => {
  it.each([
    ['admin', 'ADMIN_DASH'],
    ['candidate', 'CANDIDATE_HOME'],
    ['assessor', 'ASSESSOR_DASH'],
    ['manager', 'MANAGER_DASH'],
    ['governance', 'GOVERNANCE_DASH'],
    ['analytics', 'ANALYTICS_DASH'],
    ['user', 'CANDIDATE_HOME'],
    [undefined, 'CANDIDATE_HOME'],
  ])('role %s gets %s', async (role, label) => {
    auth.user = role ? { role } : null;
    render(<DashboardRouter />);
    expect(await screen.findByText(label)).toBeInTheDocument();
  });
});
