import { describe, it, expect, vi, beforeEach } from 'vitest';
import api from '@/lib/http';
import { getSessionInsightFeed, visibleInsights } from '../insightFeed';
import { getForm, getFormPreview, startSelfSession } from '../forms';
import { getRoleTemplate } from '../roleTemplates';
import { getBankStats, fetchItemBankTemplate } from '../itemBanks';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

beforeEach(() => vi.clearAllMocks());

describe('visibleInsights', () => {
  it('drops the composite-derived projection and readiness entries and keeps the rest in order', () => {
    const payload = { feed: [
      { id: 'a', type: 'profile' },
      { id: 'b', type: 'projection', headline: '12-month optimized: 80/100' },
      { id: 'c', type: 'growth' },
      { id: 'd', type: 'readiness', headline: 'Ready Now · 0–6 months' },
    ] };
    expect(visibleInsights(payload).map((i) => i.id)).toEqual(['a', 'c']);
  });

  it('tolerates a missing or malformed payload', () => {
    expect(visibleInsights(null)).toEqual([]);
    expect(visibleInsights({ feed: 'x' })).toEqual([]);
    expect(visibleInsights({ feed: [null, { type: 'style' }] })).toEqual([{ type: 'style' }]);
  });
});

describe('API clients', () => {
  it('reads the staff insight feed for a session', async () => {
    api.get.mockResolvedValue({ data: { feed: [] } });
    await expect(getSessionInsightFeed('s1')).resolves.toEqual({ feed: [] });
    expect(api.get).toHaveBeenCalledWith('/insight-feed/admin/s1');
  });

  it('reads a form and its preview', async () => {
    api.get.mockResolvedValue({ data: { id: 'f1' } });
    await getForm('f1');
    await getFormPreview('f1');
    expect(api.get).toHaveBeenNthCalledWith(1, '/forms/f1');
    expect(api.get).toHaveBeenNthCalledWith(2, '/assessment-agent/preview/f1');
  });

  it('starts a self session with a valid use case', async () => {
    api.post.mockResolvedValue({ data: { id: 'sess-1' } });
    await expect(startSelfSession({ formId: 'f1' })).resolves.toEqual({ id: 'sess-1' });
    expect(api.post).toHaveBeenCalledWith('/sessions', { form_id: 'f1', use_case: 'self_reflection' });
  });

  it('url-encodes the role template id', async () => {
    api.get.mockResolvedValue({ data: {} });
    await getRoleTemplate('sales lead/v1');
    expect(api.get).toHaveBeenCalledWith('/role-templates/sales%20lead%2Fv1');
  });

  it('reads bank stats', async () => {
    api.get.mockResolvedValue({ data: { by_domain: {} } });
    await getBankStats('b1');
    expect(api.get).toHaveBeenCalledWith('/item-banks/b1/stats');
  });

  it('fetches the upload template as a blob', async () => {
    api.get.mockResolvedValue({ data: 'item_code,stem\n' });
    const blob = await fetchItemBankTemplate();
    expect(api.get).toHaveBeenCalledWith('/item-banks/template', { responseType: 'blob' });
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('text/csv');
  });
});
