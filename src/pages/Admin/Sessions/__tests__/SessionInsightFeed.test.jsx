import { render, screen } from '@testing-library/react';
import { vi, describe, test, expect, beforeEach } from 'vitest';
import i18n from '@/i18n';

const mockGet = vi.fn();
vi.mock('@/lib/http', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, default: { get: (...a) => mockGet(...a) } };
});

import SessionInsightFeed from '../SessionInsightFeed';

beforeEach(async () => {
  mockGet.mockReset();
  await i18n.changeLanguage('en');
});

describe('SessionInsightFeed', () => {
  test('lists insights and never shows the composite projection', async () => {
    mockGet.mockResolvedValue({ data: {
      generated_at: '2026-11-20T09:00:00',
      feed: [
        { id: '1', type: 'profile', headline: 'Strongest cluster: Drive', body: 'Lean in.' },
        { id: '2', type: 'projection', headline: '12-month optimized: 82/100', body: 'Current 68.' },
        { id: '3', type: 'blind_spot', headline: 'Blind spot: Listening', body: '' },
        { id: '4', type: 'readiness', headline: 'Ready Now · 0–6 months', body: 'Profile indicates readiness.' },
      ],
    } });
    render(<SessionInsightFeed sessionId="s1" />);
    expect(await screen.findByText('Strongest cluster: Drive')).toBeInTheDocument();
    expect(screen.getByText('Blind spot: Listening')).toBeInTheDocument();
    expect(screen.queryByText(/12-month optimized/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Ready Now/)).not.toBeInTheDocument();
    expect(screen.getAllByTestId('insight-item')).toHaveLength(2);
    expect(screen.getByText('Blind spot')).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith('/insight-feed/admin/s1');
  });

  test('a 404 means no report yet', async () => {
    mockGet.mockRejectedValue({ response: { status: 404, data: { detail: 'No report' } } });
    render(<SessionInsightFeed sessionId="s1" />);
    expect(await screen.findByText(/No report has been generated/)).toBeInTheDocument();
  });

  test('other errors show the server message', async () => {
    mockGet.mockRejectedValue({ response: { status: 500, data: { detail: 'Engine failed' } } });
    render(<SessionInsightFeed sessionId="s1" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Engine failed');
  });

  test('labels are Arabic in Arabic mode', async () => {
    await i18n.changeLanguage('ar');
    mockGet.mockResolvedValue({ data: { feed: [] } });
    render(<SessionInsightFeed sessionId="s1" />);
    expect(await screen.findByText('موجز الرؤى')).toBeInTheDocument();
    expect(await screen.findByText('لم ينتج هذا التقرير أي رؤى لعرضها.')).toBeInTheDocument();
    await i18n.changeLanguage('en');
  });
});
