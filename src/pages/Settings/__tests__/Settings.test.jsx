import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import i18n from '@/i18n';
import Settings from '../Settings';
import api from '@/lib/http';

vi.mock('@/lib/http', () => ({
  default: { get: vi.fn(() => Promise.resolve({ data: {} })) },
  API_ROOT_URL: 'http://localhost:8000',
}));

const mockHealth = (body, status = 200) => {
  const fetchMock = vi.fn().mockResolvedValue({ ok: status < 400, status, json: () => Promise.resolve(body) });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('en');
});

test('translates the raw API/DB health status codes instead of printing them raw', async () => {
  const fetchMock = mockHealth({ status: 'ok', database: 'ok', version: '0.1.0' });
  render(<Settings />);
  expect(fetchMock).toHaveBeenCalledWith('http://localhost:8000/health');
  // Health goes through fetch; the only api call is /admin/v1-config.
  expect(api.get).not.toHaveBeenCalledWith(expect.stringContaining('health'));

  await waitFor(() => expect(screen.getAllByText('Operational')).toHaveLength(2));
  expect(screen.queryByText('ok')).not.toBeInTheDocument();
});

test('translates a degraded/error status instead of printing the raw code', async () => {
  // /health answers 503 with the body when degraded
  mockHealth({ status: 'degraded', database: 'error', version: '0.1.0' }, 503);
  render(<Settings />);

  await waitFor(() => expect(screen.getByText('Degraded')).toBeInTheDocument());
  expect(screen.getByText('Error')).toBeInTheDocument();
  expect(screen.queryByText('degraded')).not.toBeInTheDocument();
  expect(screen.queryByText('error')).not.toBeInTheDocument();
});

// BUG-29: the canonical enterprise names (glossary), as in reports and intake.
test('uses the canonical domain names and the V1 use cases', async () => {
  mockHealth({ status: 'ok', database: 'ok' });
  render(<Settings />);
  expect(await screen.findByText('Character & Work Style')).toBeInTheDocument();
  expect(screen.getByText('Emotional Intelligence')).toBeInTheDocument();
  expect(screen.queryByText('Personality Architecture')).not.toBeInTheDocument();
  expect(screen.queryByText('Interview')).not.toBeInTheDocument();
  expect(screen.getByText('Development')).toBeInTheDocument();
});

test('shows the 85% completion floor the backend validity resolver applies', async () => {
  mockHealth({ status: 'ok', database: 'ok' });
  render(<Settings />);
  expect(await screen.findByText('85%')).toBeInTheDocument();
  expect(screen.queryByText('70%')).not.toBeInTheDocument();
});

test('shows the completion floor and retention from /admin/v1-config', async () => {
  mockHealth({ status: 'ok', database: 'ok' });
  api.get.mockResolvedValueOnce({ data: {
    use_cases: ['developmental'], min_completion_ratio: 0.9,
    retention: { data_months: 12, audit_months: 36, deletion_request_days: 14 },
  } });
  render(<Settings />);
  expect(await screen.findByText('90%')).toBeInTheDocument();
  expect(api.get).toHaveBeenCalledWith('/admin/v1-config');
  expect(screen.getByText(/12 months/)).toBeInTheDocument();
});
