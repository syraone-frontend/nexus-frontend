/**
 * BlueprintList.jsx
 * Lists all role blueprints with status, BQ score, filters, and action buttons.
 */

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, History, UserPlus, Send, CheckCircle2, ShieldCheck, Ban, Archive, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { nsLabel } from '@/i18n/enumLabel';
import { useAuth } from '@/hooks/useAuth';
import api, { translateError } from '@/lib/http';
import { transitionBlueprint } from '@/api/blueprints';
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
import ActionsMenu from '@/components/common/ActionsMenu';
import StatusBadgeShared from '@/components/common/StatusBadge';
import { ValidityTierPill } from '@/components/ValidityTierPill';

// ── BQ band helpers ─────────────────────────────────────────────────────────
// Blueprint quality is a workflow gate (not a judgement of a person):
// weak = failed gate (tomato), adequate = needs attention (butter),
// strong = ready (pine). Solid badges carry their matching --sy-on-* text.
const BQ_BANDS = [
  { max: 0.70, key: 'weak',     bg: 'var(--sy-tomato)', fg: 'var(--sy-on-tomato)' },
  { max: 0.85, key: 'adequate', bg: 'var(--sy-butter)', fg: 'var(--sy-on-butter)' },
  { max: 1.01, key: 'strong',   bg: 'var(--sy-pine)',   fg: 'var(--sy-on-pine)' },
];

function bqBand(bq) {
  if (bq == null) return null;
  return BQ_BANDS.find((b) => bq < b.max);
}

function revalidationWarning(dueAtIso, t) {
  if (!dueAtIso) return null;
  const due = new Date(dueAtIso);
  const days = Math.floor((due - Date.now()) / 86_400_000);
  if (days < 0) return { color: 'var(--sy-bad)', label: t('blueprintList.revalidation.overdueDays', { days: -days }) };
  if (days <= 30) return { color: 'var(--sy-butter-ink)', label: t('blueprintList.revalidation.dueInDays', { days }) };
  return null;
}

// Lifecycle endpoint -> its button label key under blueprintList.actions
const ACTION_LABEL_KEYS = { 'submit-review': 'submit', approve: 'approve', validate: 'validate', deprecate: 'deprecate', archive: 'archive' };
const ACTION_ICONS = { submit: Send, approve: CheckCircle2, validate: ShieldCheck, deprecate: Ban };

// ── Status / BQ dot colour maps (DESIGN §9.5 status pill: --sy-well + dot) ──
// draft / under review = needs a look (butter), approved / validated = pine,
// deprecated = winding down (tomato), archived = faint.
const STATUS_DOTS = {
  draft: 'bg-sy-butter',
  under_review: 'bg-sy-butter',
  approved: 'bg-sy-pine',
  validated: 'bg-sy-pine',
  deprecated: 'bg-sy-tomato',
  archived: 'bg-sy-faint',
};

const BQ_DOTS = {
  blocked: 'bg-sy-tomato',
  advisory_only: 'bg-sy-butter',
  selection_ready: 'bg-sy-pine',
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
    <span className={`inline-flex items-center gap-1.5 rounded-full bg-sy-well px-2.5 py-1 text-xs rtl:text-[13px] font-semibold ${status === 'archived' ? 'text-sy-muted' : 'text-sy-text'}`}>
      <span aria-hidden="true" className={`size-[7px] shrink-0 rounded-full ${STATUS_DOTS[status] || 'bg-sy-faint'}`} />
      {label}
    </span>
  );
}

function BQBadge({ score, t }) {
  if (score == null) return <span className="text-xs rtl:text-[13px] text-sy-muted">--</span>;
  const gate = score < 0.70 ? 'blocked' : score < 0.85 ? 'advisory_only' : 'selection_ready';
  const band = bqBand(score);
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-sy-well px-2.5 py-1 text-xs rtl:text-[13px] font-semibold tabular-nums text-sy-text">
        <span aria-hidden="true" className={`size-[7px] shrink-0 rounded-full ${BQ_DOTS[gate]}`} />
        {score.toFixed(2)}
      </span>
      {band && (
        <span style={{
          background: band.bg, color: band.fg,
          padding: '3px 9px', borderRadius: 999, fontSize: 11, fontWeight: 700,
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
  // Submit / Deprecate / Archive: admin, governance and the owning assessor
  // (the backend's submit-review, deprecate and transition roles; an assessor
  // only lists their own blueprints). Same as the History lifecycle panel.
  // Approve / Validate are handled by reasonAction below.
  const canManageLifecycle = ['admin', 'governance', 'assessor'].includes(user?.role);
  // Authoring (create / edit / assign / delete) follows the backend write roles.
  // The manager role is read-only (PRD §9.8), so it only gets History.
  const canAuthor = ['admin', 'governance', 'assessor'].includes(user?.role);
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

  // build-form can run the assessment-agent pipeline (slow); without a lock a
  // second Assign click while it runs could build a duplicate form.
  const assignInFlight = useRef(false);
  const handleAssign = async (id) => {
    if (assignInFlight.current) return;
    assignInFlight.current = true;
    try {
      let res;
      try {
        res = await api.get(`/blueprints/${id}/latest-session-form`);
      } catch (err) {
        // An approved blueprint with no live form yet (e.g. approved from the
        // editor, or its form was archived by an edit): build it, then assign.
        if (err?.response?.status !== 404) throw err;
        toast.info(t('blueprintList.toast.buildingForm'));
        res = await api.post(`/blueprints/${id}/build-form`);
      }
      const params = new URLSearchParams();
      if (res.data?.session_form_id) params.set('session_form_id', res.data.session_form_id);
      else if (res.data?.base_form_id) params.set('form_id', res.data.base_form_id);
      params.set('blueprint_id', id);
      navigate(`/admin/sessions?${params.toString()}`);
    } catch (err) {
      toast.error(translateError(err), {
        title: t('blueprintList.toast.cannotAssignTitle'),
      });
    } finally {
      assignInFlight.current = false;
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

  // Deprecating retires the blueprint from new assessments: confirm first.
  const handleDeprecate = async (id, roleTitle) => {
    if (!(await confirmDialog(t('w3Bp.lifecycle.confirm.deprecated', { title: roleTitle }), {
      destructive: true,
      confirmLabel: t('blueprintList.actions.deprecate'),
    }))) return;
    handleAction(id, 'deprecate');
  };

  const handleArchive = async (id, roleTitle) => {
    if (!(await confirmDialog(t('blueprintList.confirm.archive', { title: roleTitle }), {
      destructive: true,
      confirmLabel: t('blueprintList.actions.archive'),
    }))) return;
    // There is no POST /archive route: archiving is the deprecated -> archived
    // step of the unified transition endpoint.
    try {
      await transitionBlueprint(id, 'archived');
      toast.success(t('blueprintList.toast.actionSucceeded', {
        action: t('blueprintList.actions.archive').toLocaleLowerCase(i18n.language),
      }));
      fetchBlueprints();
    } catch (err) {
      toast.error(translateError(err), { title: t('blueprintList.toast.actionFailedTitle') });
    }
  };

  // Menu items for one row, filtered by role and lifecycle status.
  // Lifecycle transitions (incl. Archive) follow canManageLifecycle.
  const buildRowActions = (bp) => {
    const s = bp.approval_status;
    const isArchived = s === 'archived';
    const lifecycle = (key, action, show, tone) => show && canManageLifecycle && {
      key, label: t(`blueprintList.actions.${key}`), icon: ACTION_ICONS[key], tone,
      onSelect: action === 'deprecate'
        ? () => handleDeprecate(bp.id, bp.role_title || bp.blueprint_code)
        : () => handleAction(bp.id, action),
    };
    const reasonAction = (key, show) => show && user?.role === 'governance' && {
      key, label: t(`blueprintList.actions.${key}`), icon: ACTION_ICONS[key],
      onSelect: () => navigate(`/admin/blueprints/${bp.id}`),
    };
    return [
      !isArchived && canAuthor && { key: 'edit', label: t('blueprintList.actions.edit'), icon: Pencil,
        onSelect: () => navigate(`/admin/blueprints/${bp.id}`) },
      { key: 'history', label: t('blueprintList.actions.history'), icon: History,
        onSelect: () => navigate(`/admin/blueprints/${bp.id}/history`) },
      canAuthor && ['approved', 'validated'].includes(s) && { key: 'assign', label: t('blueprintList.actions.assign'),
        icon: UserPlus, tone: 'accent', onSelect: () => handleAssign(bp.id) },
      lifecycle('submit', 'submit-review', s === 'draft'),
      // Approve/Validate need a written reason (and /approve is governance +
      // owning assessor, /validate governance only): open the blueprint, whose
      // approval panel collects the reason, instead of posting an empty body.
      reasonAction('approve', s === 'under_review'),
      reasonAction('validate', s === 'approved'),
      lifecycle('deprecate', 'deprecate', ['approved', 'validated'].includes(s), 'warning'),
      s === 'deprecated' && canManageLifecycle && { key: 'archive', label: t('blueprintList.actions.archive'),
        icon: Archive, tone: 'warning', separatorBefore: true, onSelect: () => handleArchive(bp.id, bp.role_title) },
      canAuthor && { key: 'delete', label: t('blueprintList.actions.delete'), icon: Trash2, tone: 'danger',
        separatorBefore: !(s === 'deprecated' && canManageLifecycle),
        onSelect: () => handleDelete(bp.id, bp.role_title) },
    ].filter(Boolean);
  };

  const visibleRows = useMemo(() => filterBlueprintsClient(blueprints, filters.values), [blueprints, filters.values]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title={t('blueprintList.title')} subtitle={t('blueprintList.subtitle')} glowColor="violet" />
        {canAuthor && <Button onClick={() => navigate('/admin/agent-intake')} className="h-[42px] pointer-coarse:h-11 rounded-full bg-sy-ink px-5 text-[13.5px] font-semibold text-sy-on-ink hover:bg-sy-ink hover:brightness-115 dark:hover:brightness-92">
          + {t('blueprintList.newBlueprint')}
        </Button>}
      </div>

      <FilterBar schema={BLUEPRINT_FILTER_SCHEMA} filters={filters} t={t} shown={visibleRows.length} total={blueprints.length} />

      {error && (
        <Card className="rounded-tile bg-[color-mix(in_srgb,var(--sy-tomato)_10%,transparent)] ring-1 ring-[color-mix(in_srgb,var(--sy-tomato)_30%,transparent)]">
          <CardContent className="py-4 text-sm text-sy-bad">{error}</CardContent>
        </Card>
      )}

      <Card className="rounded-card border border-[var(--sy-rim)] bg-sy-glass py-0 shadow-[var(--sy-shadow)] ring-0">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-sy-line hover:scale-100 hover:bg-transparent">
                <TableHead className="h-auto px-3 pt-3.5 pb-2.5 text-start text-xs rtl:text-[13px] font-semibold text-sy-muted">{t('blueprintList.table.roleTitle')}</TableHead>
                <TableHead className="h-auto px-3 pt-3.5 pb-2.5 text-start text-xs rtl:text-[13px] font-semibold text-sy-muted">{t('blueprintList.table.code')}</TableHead>
                <TableHead className="h-auto px-3 pt-3.5 pb-2.5 text-start text-xs rtl:text-[13px] font-semibold text-sy-muted">{t('blueprintList.table.jobFamily')}</TableHead>
                <TableHead className="h-auto px-3 pt-3.5 pb-2.5 text-start text-xs rtl:text-[13px] font-semibold text-sy-muted">{t('blueprintList.table.level')}</TableHead>
                <TableHead className="h-auto px-3 pt-3.5 pb-2.5 text-start text-xs rtl:text-[13px] font-semibold text-sy-muted">{t('blueprintList.table.version')}</TableHead>
                <TableHead className="h-auto px-3 pt-3.5 pb-2.5 text-start text-xs rtl:text-[13px] font-semibold text-sy-muted">{t('blueprintList.table.status')}</TableHead>
                <TableHead className="h-auto px-3 pt-3.5 pb-2.5 text-start text-xs rtl:text-[13px] font-semibold text-sy-muted">{t('blueprintList.table.bqScore')}</TableHead>
                <TableHead className="h-auto px-3 pt-3.5 pb-2.5 text-start text-xs rtl:text-[13px] font-semibold text-sy-muted">{t('blueprintList.table.validity')}</TableHead>
                <TableHead className="h-auto px-3 pt-3.5 pb-2.5 text-start text-xs rtl:text-[13px] font-semibold text-sy-muted">{t('blueprintList.table.revalidation')}</TableHead>
                <TableHead className="h-auto px-3 pt-3.5 pb-2.5 text-start text-xs rtl:text-[13px] font-semibold text-sy-muted">{t('blueprintList.table.dimensions')}</TableHead>
                <TableHead className="h-auto px-3 pt-3.5 pb-2.5 text-end text-xs rtl:text-[13px] font-semibold text-sy-muted">{t('blueprintList.table.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow className="border-0 hover:scale-100 hover:bg-transparent">
                  <TableCell colSpan={12}>
                    <LoadingSpinner text={t('blueprintList.table.loading')} />
                  </TableCell>
                </TableRow>
              ) : blueprints.length === 0 ? (
                <TableRow className="border-0 hover:scale-100 hover:bg-transparent">
                  <TableCell colSpan={12}>
                    <EmptyState icon="\u25B3" title={t('blueprintList.table.emptyTitle')} description={t('blueprintList.table.emptyDescription')} />
                  </TableCell>
                </TableRow>
              ) : (
                visibleRows.map((bp) => (
                  <TableRow
                    key={bp.id}
                    className="cursor-pointer border-sy-line text-[13.5px] transition-colors duration-150 last:border-0 hover:scale-100 hover:bg-sy-well"
                    onClick={() => navigate(`/admin/blueprints/${bp.id}`)}
                  >
                    <TableCell className="px-3 py-3 font-semibold text-sy-text">{bp.role_title}</TableCell>
                    <TableCell className="px-3 py-3 font-mono text-xs rtl:text-[13px] text-sy-muted">{bp.blueprint_code}</TableCell>
                    <TableCell className="px-3 py-3 text-sy-muted">{nsLabel(t, 'admin', 'contextForm.jobFamily', bp.job_family)}</TableCell>
                    <TableCell className="px-3 py-3 text-sy-muted">{nsLabel(t, 'admin', 'contextForm.jobLevel', bp.role_level)}</TableCell>
                    <TableCell className="px-3 py-3 font-mono text-xs rtl:text-[13px] tabular-nums text-sy-muted">{bp.blueprint_version}</TableCell>
                    <TableCell className="px-3 py-3"><StatusBadge status={bp.approval_status} t={t} /></TableCell>
                    <TableCell className="px-3 py-3"><BQBadge score={bp.blueprint_quality_score} t={t} /></TableCell>
                    <TableCell className="px-3 py-3">
                      {bp.validity_tier
                        ? <ValidityTierPill tier={bp.validity_tier} />
                        : <span className="text-sy-muted">—</span>}
                    </TableCell>
                    <TableCell className="px-3 py-3">
                      {(() => {
                        const w = revalidationWarning(bp.revalidation_due_at, t);
                        return w
                          ? <span style={{ color: w.color, fontSize: 12, fontWeight: 600 }}>{w.label}</span>
                          : <span className="text-sy-muted">—</span>;
                      })()}
                    </TableCell>
                    <TableCell className="px-3 py-3 text-center tabular-nums text-sy-muted">{bp.dimensions?.length || 0}</TableCell>
                    <TableCell className="px-3 py-3 text-end" onClick={(e) => e.stopPropagation()}>
                      <ActionsMenu
                        label={t('blueprintList.table.actions')}
                        ariaLabel={t('blueprintList.actions.menuFor', { title: bp.role_title || bp.blueprint_code })}
                        items={buildRowActions(bp)}
                      />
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
