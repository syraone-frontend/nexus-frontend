import api from '@/lib/http';

// The backend caps `limit` at 500 per page
const PAGE_LIMIT = 500;
// Safety stop if the backend ever reports a bogus page count
const MAX_PAGES = 20;

/** Banks from one GET /item-banks response, old shape (array) or new (`{ banks, pages }`). */
export function banksFromResponse(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.banks)) return data.banks;
  return [];
}

/**
 * Every item bank, newest first, across all pages.
 *
 * GET /item-banks used to return a plain array; it now returns
 * `{ banks, total, page, limit, pages }` (50 per page by default). Callers
 * that did `data.map(...)` crashed on the object.
 */
export async function listItemBanks() {
  const first = await api.get('/item-banks', { params: { limit: PAGE_LIMIT, page: 1 } });
  const banks = [...banksFromResponse(first.data)];
  const pages = Number(first.data?.pages) || 1;
  for (let page = 2; page <= Math.min(pages, MAX_PAGES); page += 1) {
    const res = await api.get('/item-banks', { params: { limit: PAGE_LIMIT, page } });
    banks.push(...banksFromResponse(res.data));
  }
  // Pages can shift while we read them; keep each bank once
  const seen = new Set();
  return banks.filter((b) => b?.id != null && !seen.has(String(b.id)) && seen.add(String(b.id)));
}

/**
 * Aggregate counts for one bank: by domain, method and governance state, plus
 * the DIF-flagged count. GET /item-banks/{bank_id}/stats (admin only).
 */
export async function getBankStats(bankId) {
  const { data } = await api.get(`/item-banks/${bankId}/stats`);
  return data;
}

export const ITEM_BANK_TEMPLATE_FILENAME = 'item_bank_template.csv';

/** The CSV template for POST /item-banks/upload, as a Blob. GET /item-banks/template (admin only). */
export async function fetchItemBankTemplate() {
  const { data } = await api.get('/item-banks/template', { responseType: 'blob' });
  return data instanceof Blob ? data : new Blob([data], { type: 'text/csv' });
}
