import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import i18n from '@/i18n';
import Settings from '../Settings';
import api from '@/lib/http';

vi.mock('@/lib/http', () => ({
  default: { get: vi.fn() },
  API_ROOT_URL: 'http://localhost:8000',
}));

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
});

test('translates the raw API/DB health status codes instead of printing them raw', async () => {
  api.get.mockResolvedValue({
    data: { status: 'ok', database: 'ok', version: '0.1.0' },
  });
  render(<Settings />);

  await waitFor(() => expect(screen.getAllByText('Operational')).toHaveLength(2));
  expect(screen.queryByText('ok')).not.toBeInTheDocument();
});

test('translates a degraded/error status instead of printing the raw code', async () => {
  api.get.mockResolvedValue({
    data: { status: 'degraded', database: 'error', version: '0.1.0' },
  });
  render(<Settings />);

  await waitFor(() => expect(screen.getByText('Degraded')).toBeInTheDocument());
  expect(screen.getByText('Error')).toBeInTheDocument();
  expect(screen.queryByText('degraded')).not.toBeInTheDocument();
  expect(screen.queryByText('error')).not.toBeInTheDocument();
});
