import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn() } }));

import api from '@/lib/http';
import { getPdfDomains, fetchReportPdf, saveBlob, downloadReportPdf } from './reports.js';

beforeEach(() => {
  vi.clearAllMocks();
  window.URL.createObjectURL = vi.fn(() => 'blob:mock');
  window.URL.revokeObjectURL = vi.fn();
});

// F-21: six screens each had their own copy of this, two without encoding
// `domain`, one swallowing errors.
describe('report PDF helpers', () => {
  it('passes domain as an encoded query param', async () => {
    api.get.mockResolvedValue({ data: new Uint8Array([37, 80]) });
    await fetchReportPdf('r1', { domain: 'D1 & D2' });
    expect(api.get).toHaveBeenCalledWith('/reports/r1/pdf', { responseType: 'blob', params: { domain: 'D1 & D2' } });
  });

  it('sends no params without a domain', async () => {
    api.get.mockResolvedValue({ data: new Uint8Array([37]) });
    const blob = await fetchReportPdf('r1');
    expect(api.get).toHaveBeenCalledWith('/reports/r1/pdf', { responseType: 'blob' });
    expect(blob.type).toBe('application/pdf');
  });

  it('saves a blob under the given name and frees the URL', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    saveBlob(new Blob(['x']), 'report.pdf');
    expect(click).toHaveBeenCalledTimes(1);
    expect(click.mock.contexts[0].download).toBe('report.pdf');
    expect(window.URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock');
    expect(document.querySelector('a[download]')).toBeNull();
    click.mockRestore();
  });

  it('downloadReportPdf throws so callers can show the failure', async () => {
    api.get.mockRejectedValue(new Error('500'));
    await expect(downloadReportPdf('r1', { filename: 'x.pdf' })).rejects.toThrow('500');
  });

  it('getPdfDomains returns [] when the response has none', async () => {
    api.get.mockResolvedValue({ data: {} });
    expect(await getPdfDomains('r1')).toEqual([]);
    expect(api.get).toHaveBeenCalledWith('/reports/r1/pdf/domains');
  });
});
