export const ITEM_EXPLORER_DEFAULTS = { domain: 'all', bankState: 'all', useStatus: 'all' };

const DOMAINS = ['D1', 'D2', 'D3', 'D4', 'D5'];
const BANK_STATES = ['production', 'pilot', 'research'];
const USE_STATUSES = ['active', 'retired', 'new'];

export const ITEM_EXPLORER_SCHEMA = [
  {
    type: 'select', key: 'domain', labelKey: 'itemExplorer.filters.domain', allValue: 'all',
    options: [{ value: 'all', i18nKey: 'itemExplorer.filters.all' }, ...DOMAINS.map((d) => ({ value: d, i18nKey: d }))],
  },
  {
    type: 'select', key: 'bankState', labelKey: 'itemExplorer.filters.bankState', allValue: 'all',
    options: [{ value: 'all', i18nKey: 'itemExplorer.filters.all' }, ...BANK_STATES.map((s) => ({ value: s, i18nKey: `itemExplorer.bankState.${s}` }))],
  },
  {
    type: 'select', key: 'useStatus', labelKey: 'itemExplorer.filters.useStatus', allValue: 'all',
    options: [{ value: 'all', i18nKey: 'itemExplorer.filters.all' }, ...USE_STATUSES.map((s) => ({ value: s, i18nKey: `itemExplorer.useStatus.${s}` }))],
  },
];

/** Build the /item-banks/:id/items query string. */
export function buildItemQuery(values, { limit, offset }) {
  const p = new URLSearchParams();
  if (values.domain !== 'all') p.set('domain', values.domain);
  if (values.bankState !== 'all') p.set('bank_state', values.bankState);
  if (values.useStatus !== 'all') p.set('use_status', values.useStatus);
  p.set('limit', String(limit));
  p.set('offset', String(offset));
  return p.toString();
}
