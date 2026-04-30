/**
 * BlueprintList.jsx
 * Lists all role blueprints with status, BQ score, filters, and action buttons.
 */

import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import { toast } from '@/store/toastStore';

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
  const { t } = useTranslation('admin');
  const navigate = useNavigate();
  const [blueprints, setBlueprints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [roleLevelFilter, setRoleLevelFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const fetchBlueprints = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (roleLevelFilter) params.role_level = roleLevelFilter;
      const res = await api.get('/blueprints', { params });
      setBlueprints(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || t('blueprintList.errors.loadFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlueprints();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, roleLevelFilter]);

  const handleAssign = async (id) => {
    try {
      const res = await api.get(`/blueprints/${id}/latest-session-form`);
      const params = new URLSearchParams();
      if (res.data.session_form_id) params.set('session_form_id', res.data.session_form_id);
      else if (res.data.base_form_id) params.set('form_id', res.data.base_form_id);
      params.set('blueprint_id', id);
      navigate(`/admin/sessions?${params.toString()}`);
    } catch (err) {
      toast.error(
        err.response?.data?.detail || t('blueprintList.toast.noFormForBlueprint'),
        { title: t('blueprintList.toast.cannotAssignTitle') }
      );
    }
  };

  const handleAction = async (id, action) => {
    const actionLabel = action.replace('-', ' ');
    try {
      await api.post(`/blueprints/${id}/${action}`);
      toast.success(t('blueprintList.toast.actionSucceeded', { action: actionLabel }));
      fetchBlueprints();
    } catch (err) {
      const fallback = t('blueprintList.toast.actionFailed', { action: actionLabel });
      toast.error(err.response?.data?.detail || translateError(err) || fallback, {
        title: t('blueprintList.toast.actionFailedTitle'),
      });
    }
  };

  const filteredRows = blueprints.filter((bp) => {
    if (roleLevelFilter && bp.role_level !== roleLevelFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (
        !(bp.role_title || '').toLowerCase().includes(q) &&
        !(bp.blueprint_code || '').toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title={t('blueprintList.title')} subtitle={t('blueprintList.subtitle')} glowColor="violet" />
        <Button onClick={() => navigate('/admin/agent-intake')} className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400">
          + {t('blueprintList.newBlueprint')}
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm font-medium text-[var(--text-muted)]">{t('blueprintList.filters.statusLabel')}</label>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-[var(--divider)] bg-transparent px-3 py-1.5 text-sm text-[var(--text-primary)] shadow-sm focus:border-cyan-400/50 focus:outline-none"
        >
          <option value="">{t('blueprintList.filters.all')}</option>
          <option value="draft">{t('blueprintList.status.draft')}</option>
          <option value="under_review">{t('blueprintList.status.underReview')}</option>
          <option value="approved">{t('blueprintList.status.approved')}</option>
          <option value="validated">{t('blueprintList.status.validated')}</option>
          <option value="deprecated">{t('blueprintList.status.deprecated')}</option>
          <option value="archived">{t('blueprintList.status.archived')}</option>
        </select>

        <label className="text-sm font-medium text-[var(--text-muted)]">{t('blueprintList.filters.levelLabel')}</label>
        <select
          value={roleLevelFilter}
          onChange={(e) => setRoleLevelFilter(e.target.value)}
          className="rounded-md border border-[var(--divider)] bg-transparent px-3 py-1.5 text-sm text-[var(--text-primary)] shadow-sm focus:border-cyan-400/50 focus:outline-none"
        >
          <option value="">{t('blueprintList.filters.allLevels')}</option>
          {['IC', 'Professional', 'Manager', 'Senior Manager', 'Director', 'Executive'].map((l) => (
            <option key={l} value={l}>{l}</option>
          ))}
        </select>

        <input
          type="text"
          placeholder={t('blueprintList.filters.searchPlaceholder')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="rounded-md border border-[var(--divider)] bg-transparent px-3 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-faint)] shadow-sm focus:border-cyan-400/50 focus:outline-none min-w-[220px]"
        />
      </div>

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
                <TableHead className="text-right text-[var(--text-muted)]">{t('blueprintList.table.actions')}</TableHead>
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
                filteredRows.map((bp) => (
                  <TableRow
                    key={bp.id}
                    className="cursor-pointer hover:bg-purple-500/10 hover:shadow-[0_4px_20px_rgba(168,85,247,0.15)] hover:scale-[1.01] border-[var(--divider)] transition-all duration-200"
                    onClick={() => navigate(`/admin/blueprints/${bp.id}`)}
                  >
                    <TableCell className="font-medium text-[var(--text-primary)]">{bp.role_title}</TableCell>
                    <TableCell className="font-mono text-xs text-[var(--text-faint)]">{bp.blueprint_code}</TableCell>
                    <TableCell className="text-[var(--text-muted)]">{bp.job_family}</TableCell>
                    <TableCell className="text-[var(--text-muted)]">{bp.role_level}</TableCell>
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
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1">
                        {bp.approval_status === 'draft' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction(bp.id, 'submit-review')}
                            className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
                          >
                            {t('blueprintList.actions.submit')}
                          </Button>
                        )}
                        {bp.approval_status === 'under_review' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction(bp.id, 'approve')}
                            className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
                          >
                            {t('blueprintList.actions.approve')}
                          </Button>
                        )}
                        {bp.approval_status === 'approved' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction(bp.id, 'validate')}
                            className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
                          >
                            {t('blueprintList.actions.validate')}
                          </Button>
                        )}
                        {['approved', 'validated'].includes(bp.approval_status) && (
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
