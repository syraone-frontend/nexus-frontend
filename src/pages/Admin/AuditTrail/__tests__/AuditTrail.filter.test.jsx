import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import '@/i18n';
import AuditTrail from '../AuditTrail';

const getMock = vi.fn((url) => {
  if (!url || typeof url !== 'string') return Promise.resolve({ data: {} });
  if (url.startsWith('/audit/actions')) return Promise.resolve({ data: { actions: [{ action: 'login', count: 5 }] } });
  if (url.startsWith('/audit?')) {
    const p = new URLSearchParams(url.split('?')[1]);
    const ev = [{
      id: 'e1',
      action: 'login',
      severity: 'error',
      timestamp: new Date().toISOString(),
      resource_type: null,
      resource_id: null,
      status_code: null,
      request_id: null,
      user_id: null,
      ip_address: null,
      details: null,
    }];
    // simulate server severity filter
    const out = p.get('severity') && p.get('severity') !== 'error' ? [] : ev;
    return Promise.resolve({ data: { events: out, total: out.length } });
  }
  return Promise.resolve({ data: {} });
});
vi.mock('@/lib/http', () => ({ default: { get: (...a) => getMock(...a) }, translateError: (e) => e?.message || 'error' }));

function renderPage(entry = '/admin/audit') {
  return render(<MemoryRouter initialEntries={[entry]}><AuditTrail /></MemoryRouter>);
}

describe('AuditTrail filtering', () => {
  beforeEach(() => getMock.mockClear());
  it('sends since_hours from defaults and renders events', async () => {
    renderPage('/admin/audit');
    await waitFor(() => expect(screen.getByText('login')).toBeInTheDocument());
    const auditCall = getMock.mock.calls.find((c) => c[0].startsWith('/audit?'));
    expect(new URLSearchParams(auditCall[0].split('?')[1]).get('since_hours')).toBe('24');
  });
  it('hydrates severity from the URL into the server query', async () => {
    renderPage('/admin/audit?severity=warning');
    await waitFor(() => {
      const call = getMock.mock.calls.find((c) => c[0].startsWith('/audit?') && c[0].includes('severity=warning'));
      expect(call).toBeTruthy();
    });
  });
});
