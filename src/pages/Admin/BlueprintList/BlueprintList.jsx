/**
 * BlueprintList.jsx
 * Lists all role blueprints with status, BQ score, filters, and action buttons.
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { nsLabel } from '@/i18n/enumLabel';
import { useAuth } from '@/hooks/useAuth';
import api, { translateError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import { confirmDialog } from '@/store/confirmStore';
import FilterBar from '@/components/filters/FilterBar';
import { useFilters } from '@/hooks/useFilters';
import {
  BLUEPRINT_FILTER_SCHEMA,
  BLUEPRINT_DEFAULTS,
  BLUEPRINT_PARAM_MAP,
  filterBlueprintsClient,
} from './blueprintFilters';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import PageHeader from '@/components/common/PageHeader';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import EmptyState from '@/components/common/EmptyState';
import StatusBadgeShared from '@/components/common/StatusBadge';
import { ValidityTierPill } from '@/components/ValidityTierPill';

// ── BQ band helpers ─────────────────────────────────────────────────────────
const BQ_BANDS = [
  { max: 0.70, key: 'weak',     bg: '#c93f3f', fg: '#fff' },
  { max: 0.85, key: 'adequate', bg: '#d4a23c', fg: '#000' },
  { max: 1.01, key: 'strong',   bg: '#3fa46a', fg: '#fff' },
];

function bqBand(bq) {
  if (bq == null) return null;
  return BQ_BANDS.find((b) => bq < b.max);
}

function revalidationWarning(dueAtIso, t) {
  if (!dueAtIso) return null;
  const due = new Date(dueAtIso);
  const days = Math.floor((due - Date.now()) / 86_400_000);
  if (days < 0) return { color: '#c93f3f', label: t('blueprintList.revalidation.overdueDays', { days: -days }) };
  if (days <= 30) return { color: '#d4a23c', label: t('blueprintList.revalidation.dueInDays', { days }) };
  return null;
}

// Lifecycle endpoint -> its button label key under blueprintList.actions
const ACTION_LABEL_KEYS = { 'submit-review': 'submit', approve: 'approve', validate: 'validate', deprecate: 'deprecate' };

// ── Status / BQ badge colour maps ───────────────────────────────────────────
const STATUS_COLORS = {
  draft: 'bg-transparent text-[var(--text-muted)]',
  under_review: 'bg-sky-400/10 text-sky-400',
  approved: 'bg-emerald-400/10 text-emerald-400',
  validated: 'bg-emerald-400/10 text-emerald-400',
  deprecated: 'bg-orange-400/10 text-orange-400',
  archived: 'bg-transparent text-[var(--text-faint)]',
};

const BQ_COLORS = {
  blocked: 'bg-rose-400/10 text-rose-400',
  advisory_only: 'bg-amber-400/10 text-amber-400',
  selection_ready: 'bg-emerald-400/10 text-emerald-400',
};

// Map snake_case backend status to camelCase locale keys.
const STATUS_LABEL_KEYS = {
  draft: 'draft',
  under_review: 'underReview',
  approved: 'approved',
  validated: 'validated',
  deprecated: 'deprecated',
  archived: 'archived',
};

function StatusBadge({ status, t }) {
  const labelKey = STATUS_LABEL_KEYS[status];
  const label = labelKey ? t(`blueprintList.status.${labelKey}`) : status.replace('_', ' ');
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[status] || 'bg-transparent text-[var(--text-muted)]'}`}>
      {label}
    </span>
  );
}

function BQBadge({ score, t }) {
  if (score == null) return <span className="text-xs text-[var(--text-mute2)]">--</span>;
  const gate = score < 0.70 ? 'blocked' : score < 0.85 ? 'advisory_only' : 'selection_ready';
  const band = bqBand(score);
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${BQ_COLORS[gate]}`}>
        {score.toFixed(2)}
      </span>
      {band && (
        <span style={{
          background: band.bg, color: band.fg,
          padding: '2px 8px', borderRadius: 10, fontSize: 11, fontWeight: 600,
        }}>
          {t(`blueprintList.bq.${band.key}`)}
        </span>
      )}
    </span>
  );
}

export default function BlueprintList() {
  const { t, i18n } = useTranslation('admin');
  const navigate = useNavigate();
  const { user } = useAuth();
  // Submit/Approve/Validate/Deprecate are admin/governance-only on the backend —
  // hiding them from assessors avoids dead buttons that 403 ("not authorized").
  const canManageLifecycle = ['admin', 'governance'].includes(user?.role);
  const [blueprints, setBlueprints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const filters = useFilters({ defaults: BLUEPRINT_DEFAULTS, paramMap: BLUEPRINT_PARAM_MAP });

  // Depend on `filters.paramsKey` (a stable serialization of the SERVER params)
  // so client-only filters (search, roleLevel) don't trigger a refetch.
  const fetchBlueprints = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/blueprints', { params: filters.params });
      setBlueprints(Array.isArray(res.data) ? res.data : (res.data?.blueprints || []));
    } catch (err) {
      setError(translateError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- paramsKey is the stable proxy for filters.params
  }, [filters.paramsKey, t]);

  useEffect(() => {
    fetchBlueprints();
  }, [fetchBlueprints]);

  const handleAssign = async (id) => {
    try {
      const res = await api.get(`/blueprints/${id}/latest-session-form`);
      const params = new URLSearchParams();
      if (res.data.session_form_id) params.set('session_form_id', res.data.session_form_id);
      else if (res.data.base_form_id) params.set('form_id', res.data.base_form_id);
      params.set('blueprint_id', id);
      navigate(`/admin/sessions?${params.toString()}`);
    } catch (err) {
      toast.error(translateError(err), {
        title: t('blueprintList.toast.cannotAssignTitle'),
      });
    }
  };

  const handleAction = async (id, action) => {
    // Reuse the translated button label; the raw code ("submit review")
    // leaked English into the Arabic toast.
    const actionLabel = t(`blueprintList.actions.${ACTION_LABEL_KEYS[action] || action}`, {
      defaultValue: action.replace('-', ' '),
    }).toLocaleLowerCase(i18n.language);
    try {
      await api.post(`/blueprints/${id}/${action}`);
      toast.success(t('blueprintList.toast.actionSucceeded', { action: actionLabel }));
      fetchBlueprints();
    } catch (err) {
      toast.error(translateError(err), {
        title: t('blueprintList.toast.actionFailedTitle'),
      });
    }
  };

  const handleDelete = async (id, roleTitle) => {
    if (!(await confirmDialog(t('blueprintList.confirm.delete', { title: roleTitle }), { destructive: true }))) return;
    try {
      await api.delete(`/blueprints/${id}`);
      toast.success(t('blueprintList.toast.deleted'));
      fetchBlueprints();
    } catch (err) {
      // eslint-disable-next-line no-restricted-syntax -- structured 409 body; only string fields are rendered
      const detail = err.response?.data?.detail;
      // Structured 409 "in use": offer a second confirm to force-delete the
      // blueprint along with its dependent sessions and reports.
      if (err.response?.status === 409 && detail?.error === 'blueprint_in_use') {
        const count = detail.session_count ?? 0;
        if (!(await confirmDialog(t('blueprintList.confirm.deleteWithSessions', { count }), { destructive: true }))) return;
        try {
          await api.delete(`/blueprints/${id}`, { params: { force: true } });
          toast.success(t('blueprintList.toast.deleted'));
          fetchBlueprints();
        } catch (forceErr) {
          // eslint-disable-next-line no-restricted-syntax -- only fd.message or a string fd is rendered
          const fd = forceErr.response?.data?.detail;
          toast.error(fd?.message || (typeof fd === 'string' ? fd : null) || translateError(forceErr) || t('blueprintList.toast.deleteFailed'), {
            title: t('blueprintList.toast.deleteFailedTitle'),
          });
        }
        return;
      }
      // Other failures surface the backend detail (string) or a generic fallback.
      toast.error(detail?.message || (typeof detail === 'string' ? detail : null) || translateError(err) || t('blueprintList.toast.deleteFailed'), {
        title: t('blueprintList.toast.deleteFailedTitle'),
      });
    }
  };

  const visibleRows = useMemo(() => filterBlueprintsClient(blueprints, filters.values), [blueprints, filters.values]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title={t('blueprintList.title')} subtitle={t('blueprintList.subtitle')} glowColor="violet" />
        <Button onClick={() => navigate('/admin/agent-intake')} className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400">
          + {t('blueprintList.newBlueprint')}
        </Button>
      </div>

      <FilterBar schema={BLUEPRINT_FILTER_SCHEMA} filters={filters} t={t} shown={visibleRows.length} total={blueprints.length} />

      {error && (
        <Card className="bg-rose-400/10 border-rose-400/20">
          <CardContent className="py-4 text-sm text-rose-400">{error}</CardContent>
        </Card>
      )}

      <Card className="bg-transparent border-[var(--divider)]">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-[var(--divider)] hover:bg-transparent">
                <TableHead className="text-[var(--text-muted)]">{t('blueprintList.table.roleTitle')}</TableHead>
                <TableHead className="text-[var(--text-muted)]">{t('blueprintList.table.code')}</TableHead>
                <TableHead className="text-[var(--text-muted)]">{t('blueprintList.table.jobFamily')}</TableHead>
                <TableHead className="text-[var(--text-muted)]">{t('blueprintList.table.level')}</TableHead>
                <TableHead className="text-[var(--text-muted)]">{t('blueprintList.table.version')}</TableHead>
                <TableHead className="text-[var(--text-muted)]">{t('blueprintList.table.status')}</TableHead>
                <TableHead className="text-[var(--text-muted)]">{t('blueprintList.table.bqScore')}</TableHead>
                <TableHead className="text-[var(--text-muted)]">{t('blueprintList.table.validity')}</TableHead>
                <TableHead className="text-[var(--text-muted)]">{t('blueprintList.table.revalidation')}</TableHead>
                <TableHead className="text-[var(--text-muted)]">{t('blueprintList.table.dimensions')}</TableHead>
                <TableHead className="text-end text-[var(--text-muted)]">{t('blueprintList.table.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={12}>
                    <LoadingSpinner text={t('blueprintList.table.loading')} />
                  </TableCell>
                </TableRow>
              ) : blueprints.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={12}>
                    <EmptyState icon="\u25B3" title={t('blueprintList.table.emptyTitle')} description={t('blueprintList.table.emptyDescription')} />
                  </TableCell>
                </TableRow>
              ) : (
                visibleRows.map((bp) => (
                  <TableRow
                    key={bp.id}
                    className="cursor-pointer hover:bg-purple-500/10 hover:shadow-[0_4px_20px_rgba(168,85,247,0.15)] hover:scale-[1.01] border-[var(--divider)] transition-all duration-200"
                    onClick={() => navigate(`/admin/blueprints/${bp.id}`)}
                  >
                    <TableCell className="font-medium text-[var(--text-primary)]">{bp.role_title}</TableCell>
                    <TableCell className="font-mono text-xs text-[var(--text-faint)]">{bp.blueprint_code}</TableCell>
                    <TableCell className="text-[var(--text-muted)]">{nsLabel(t, 'admin', 'contextForm.jobFamily', bp.job_family)}</TableCell>
                    <TableCell className="text-[var(--text-muted)]">{nsLabel(t, 'admin', 'contextForm.jobLevel', bp.role_level)}</TableCell>
                    <TableCell className="font-mono text-xs text-[var(--text-muted)]">{bp.blueprint_version}</TableCell>
                    <TableCell><StatusBadge status={bp.approval_status} t={t} /></TableCell>
                    <TableCell><BQBadge score={bp.blueprint_quality_score} t={t} /></TableCell>
                    <TableCell>
                      {bp.validity_tier
                        ? <ValidityTierPill tier={bp.validity_tier} />
                        : <span className="text-[var(--text-faint)]">—</span>}
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const w = revalidationWarning(bp.revalidation_due_at, t);
                        return w
                          ? <span style={{ color: w.color, fontSize: 12, fontWeight: 600 }}>{w.label}</span>
                          : <span className="text-[var(--text-faint)]">—</span>;
                      })()}
                    </TableCell>
                    <TableCell className="text-center text-[var(--text-muted)]">{bp.dimensions?.length || 0}</TableCell>
                    <TableCell className="text-end" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1">
                        {canManageLifecycle && bp.approval_status === 'draft' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction(bp.id, 'submit-review')}
                            className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
                          >
                            {t('blueprintList.actions.submit')}
                          </Button>
                        )}
                        {canManageLifecycle && bp.approval_status === 'under_review' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction(bp.id, 'approve')}
                            className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
                          >
                            {t('blueprintList.actions.approve')}
                          </Button>
                        )}
                        {canManageLifecycle && bp.approval_status === 'approved' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction(bp.id, 'validate')}
                            className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
                          >
                            {t('blueprintList.actions.validate')}
                          </Button>
                        )}
                        {canManageLifecycle && ['approved', 'validated'].includes(bp.approval_status) && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-orange-400 border-orange-400/20 hover:bg-orange-400/10"
                            onClick={() => handleAction(bp.id, 'deprecate')}
                          >
                            {t('blueprintList.actions.deprecate')}
                          </Button>
                        )}
                        {['approved', 'validated'].includes(bp.approval_status) && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => { e.stopPropagation(); handleAssign(bp.id); }}
                            className="border-cyan-400/40 text-cyan-300 hover:bg-cyan-400/10"
                          >
                            {t('blueprintList.actions.assign')}
                          </Button>
                        )}
                        <Link
                          to={`/admin/blueprints/${bp.id}/history`}
                          className="inline-flex items-center rounded-md border border-[var(--divider)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-cyan-400/40 transition-colors"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {t('blueprintList.actions.history')}
                        </Link>
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-rose-400 border-rose-400/30 hover:bg-rose-400/10"
                          onClick={(e) => { e.stopPropagation(); handleDelete(bp.id, bp.role_title); }}
                        >
                          {t('blueprintList.actions.delete')}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
