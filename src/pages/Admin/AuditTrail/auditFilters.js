export const AUDIT_DEFAULTS = { since: '24', severity: 'all', action: 'all' };

const SINCE_BUCKETS = [['1', '1H'], ['6', '6H'], ['24', '24H'], ['168', '7D'], ['720', '30D']];
const SEVERITIES = ['info', 'warning', 'error', 'critical'];

/** Build the FilterBar schema; action options are dynamic (from /audit/actions). */
export function buildAuditSchema(actions) {
  return [
    {
      type: 'select', key: 'since', labelKey: 'auditTrail.filters.since', allValue: '24',
      options: SINCE_BUCKETS.map(([v, k]) => ({ value: v, i18nKey: `auditTrail.since.${k}` })),
    },
    {
      type: 'select', key: 'severity', labelKey: 'auditTrail.filters.severity', allValue: 'all',
      options: [
        { value: 'all', i18nKey: 'auditTrail.filters.allSeverities' },
        ...SEVERITIES.map((s) => ({ value: s, i18nKey: `auditTrail.severity.${s}` })),
      ],
    },
    {
      type: 'select', key: 'action', labelKey: 'auditTrail.filters.action', allValue: 'all',
      options: [
        { value: 'all', i18nKey: 'auditTrail.filters.allActions' },
        ...(actions || []).map((a) => ({ value: a.action, i18nKey: `${a.action} (${a.count})` })),
      ],
    },
  ];
}

/** Build the /audit query string. since_hours is ALWAYS sent (matches prior behavior). */
export function buildAuditQuery(values, { limit, offset }) {
  const p = new URLSearchParams();
  p.set('limit', String(limit));
  p.set('offset', String(offset));
  p.set('since_hours', values.since);
  if (values.severity !== 'all') p.set('severity', values.severity);
  if (values.action !== 'all') p.set('action', values.action);
  return p.toString();
}
