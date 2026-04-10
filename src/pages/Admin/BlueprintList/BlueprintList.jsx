/**
 * BlueprintList.jsx
 * Lists all role blueprints with status, BQ score, filters, and action buttons.
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';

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
  exploratory: 'bg-amber-400/10 text-amber-400',
  operational: 'bg-emerald-400/10 text-emerald-400',
};

function StatusBadge({ status }) {
  const label = status.replace('_', ' ');
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_COLORS[status] || 'bg-transparent text-[var(--text-muted)]'}`}>
      {label}
    </span>
  );
}

function BQBadge({ score }) {
  if (score == null) return <span className="text-xs text-[var(--text-mute2)]">--</span>;
  const gate = score < 0.70 ? 'blocked' : score < 0.85 ? 'exploratory' : 'operational';
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${BQ_COLORS[gate]}`}>
      {score.toFixed(2)}
    </span>
  );
}

export default function BlueprintList() {
  const navigate = useNavigate();
  const [blueprints, setBlueprints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');

  const fetchBlueprints = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      const res = await api.get('/blueprints', { params });
      setBlueprints(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load blueprints');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlueprints();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleAction = async (id, action) => {
    try {
      await api.post(`/blueprints/${id}/${action}`);
      fetchBlueprints();
    } catch (err) {
      alert(err.response?.data?.detail || `Failed to ${action}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title="Role Blueprints" subtitle="Manage role blueprints, quality scores, and lifecycle status." glowColor="violet" />
        <Button onClick={() => navigate('/admin/blueprints/new')} className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400">
          + New Blueprint
        </Button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <label className="text-sm font-medium text-[var(--text-muted)]">Status:</label>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-[var(--divider)] bg-transparent px-3 py-1.5 text-sm text-[var(--text-primary)] shadow-sm focus:border-cyan-400/50 focus:outline-none"
        >
          <option value="">All</option>
          <option value="draft">Draft</option>
          <option value="under_review">Under Review</option>
          <option value="approved">Approved</option>
          <option value="validated">Validated</option>
          <option value="deprecated">Deprecated</option>
          <option value="archived">Archived</option>
        </select>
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
                <TableHead className="text-[var(--text-muted)]">Role Title</TableHead>
                <TableHead className="text-[var(--text-muted)]">Code</TableHead>
                <TableHead className="text-[var(--text-muted)]">Job Family</TableHead>
                <TableHead className="text-[var(--text-muted)]">Level</TableHead>
                <TableHead className="text-[var(--text-muted)]">Version</TableHead>
                <TableHead className="text-[var(--text-muted)]">Status</TableHead>
                <TableHead className="text-[var(--text-muted)]">BQ Score</TableHead>
                <TableHead className="text-[var(--text-muted)]">Dimensions</TableHead>
                <TableHead className="text-right text-[var(--text-muted)]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={9}>
                    <LoadingSpinner text="Loading blueprints..." />
                  </TableCell>
                </TableRow>
              ) : blueprints.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9}>
                    <EmptyState icon="\u25B3" title="No blueprints yet" description="Click 'New Blueprint' to get started." />
                  </TableCell>
                </TableRow>
              ) : (
                blueprints.map((bp) => (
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
                    <TableCell><StatusBadge status={bp.approval_status} /></TableCell>
                    <TableCell><BQBadge score={bp.blueprint_quality_score} /></TableCell>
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
                            Submit
                          </Button>
                        )}
                        {bp.approval_status === 'under_review' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction(bp.id, 'approve')}
                            className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
                          >
                            Approve
                          </Button>
                        )}
                        {bp.approval_status === 'approved' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction(bp.id, 'validate')}
                            className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
                          >
                            Validate
                          </Button>
                        )}
                        {['approved', 'validated'].includes(bp.approval_status) && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-orange-400 border-orange-400/20 hover:bg-orange-400/10"
                            onClick={() => handleAction(bp.id, 'deprecate')}
                          >
                            Deprecate
                          </Button>
                        )}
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
