import { describe, it, expect, vi, beforeEach } from 'vitest';
import api from '@/lib/http';
import { listItemBanks, banksFromResponse } from './itemBanks';

vi.mock('@/lib/http', () => ({ default: { get: vi.fn() } }));

beforeEach(() => vi.clearAllMocks());

describe('banksFromResponse', () => {
  it('reads both the old array shape and the new paginated object', () => {
    expect(banksFromResponse([{ id: 'a' }])).toEqual([{ id: 'a' }]);
    expect(banksFromResponse({ banks: [{ id: 'b' }], total: 1, page: 1, limit: 50, pages: 1 }))
      .toEqual([{ id: 'b' }]);
    expect(banksFromResponse(null)).toEqual([]);
    expect(banksFromResponse({ detail: 'x' })).toEqual([]);
  });
});

describe('listItemBanks', () => {
  it('asks for the largest page and fetches the rest, dropping duplicates', async () => {
    api.get.mockImplementation((_url, cfg) => Promise.resolve({ data: cfg?.params?.page === 2
      ? { banks: [{ id: '2' }, { id: '1' }], pages: 2 }
      : { banks: [{ id: '1' }], pages: 2 } }));
    expect((await listItemBanks()).map((b) => b.id)).toEqual(['1', '2']);
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(api.get).toHaveBeenNthCalledWith(1, '/item-banks', { params: { limit: 500, page: 1 } });
    expect(api.get).toHaveBeenLastCalledWith('/item-banks', { params: { limit: 500, page: 2 } });
  });

  it('makes a single request for the old array response', async () => {
    api.get.mockResolvedValue({ data: [{ id: 'x' }] });
    expect(await listItemBanks()).toEqual([{ id: 'x' }]);
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('returns an empty list for an empty page', async () => {
    api.get.mockResolvedValue({ data: { banks: [], total: 0, page: 1, limit: 500, pages: 0 } });
    expect(await listItemBanks()).toEqual([]);
    expect(api.get).toHaveBeenCalledTimes(1);
  });
});
