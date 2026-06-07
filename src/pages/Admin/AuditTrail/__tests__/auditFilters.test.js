import { describe, it, expect } from 'vitest';
import { buildAuditQuery, buildAuditSchema, AUDIT_DEFAULTS } from '../auditFilters';

describe('buildAuditQuery', () => {
  it('always sends since_hours; omits severity/action when "all"', () => {
    const q = buildAuditQuery(AUDIT_DEFAULTS, { limit: 50, offset: 0 });
    const p = new URLSearchParams(q);
    expect(p.get('since_hours')).toBe('24');
    expect(p.get('limit')).toBe('50');
    expect(p.get('offset')).toBe('0');
    expect(p.get('severity')).toBe(null);
    expect(p.get('action')).toBe(null);
  });
  it('includes severity + action when set', () => {
    const q = buildAuditQuery({ since: '168', severity: 'error', action: 'login' }, { limit: 50, offset: 100 });
    const p = new URLSearchParams(q);
    expect(p.get('since_hours')).toBe('168');
    expect(p.get('severity')).toBe('error');
    expect(p.get('action')).toBe('login');
    expect(p.get('offset')).toBe('100');
  });
});

describe('buildAuditSchema', () => {
  it('injects dynamic action options after the "all" option', () => {
    const schema = buildAuditSchema([{ action: 'login', count: 5 }, { action: 'logout', count: 2 }]);
    const actionCtrl = schema.find((s) => s.key === 'action');
    expect(actionCtrl.options[0].value).toBe('all');
    expect(actionCtrl.options.map((o) => o.value)).toEqual(['all', 'login', 'logout']);
    expect(actionCtrl.options[1].i18nKey).toBe('login (5)');
  });
});
