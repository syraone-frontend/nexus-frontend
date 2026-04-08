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

const STATUS_COLORS = {
  draft: 'bg-white/[0.06] text-white/50',
  under_review: 'bg-sky-400/10 text-sky-400',
  approved: 'bg-emerald-400/10 text-emerald-400',
  validated: 'bg-emerald-400/10 text-emerald-400',
  deprecated: 'bg-orange-400/10 text-orange-400',
  archived: 'bg-white/[0.04] text-white/30',
};

const BQ_COLORS = {
  blocked: 'bg-rose-400/10 text-rose-400',
  exploratory: 'bg-amber-400/10 text-amber-400',
  operational: 'bg-emerald-400/10 text-emerald-400',
};

function StatusBadge({ status }) {
  const label = status.replace('_', ' ');
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_COLORS[status] || 'bg-white/[0.06] text-white/50'}`}>
      {label}
    </span>
  );
}

function BQBadge({ score }) {
  if (score == null) return <span className="text-xs text-white/20">--</span>;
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
        <div>
          <h1 className="text-2xl font-bold text-white">Role Blueprints</h1>
          <p className="mt-1 text-sm text-white/40">
            Manage role blueprints, quality scores, and lifecycle status.
          </p>
        </div>
        <Button onClick={() => navigate('/admin/blueprints/new')} className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400">
          + New Blueprint
        </Button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <label className="text-sm font-medium text-white/50">Status:</label>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-sm text-white shadow-sm focus:border-cyan-400/50 focus:outline-none"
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

      <Card className="bg-white/[0.03] border-white/[0.06]">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-white/[0.06] hover:bg-white/[0.02]">
                <TableHead className="text-white/50">Role Title</TableHead>
                <TableHead className="text-white/50">Code</TableHead>
                <TableHead className="text-white/50">Job Family</TableHead>
                <TableHead className="text-white/50">Level</TableHead>
                <TableHead className="text-white/50">Version</TableHead>
                <TableHead className="text-white/50">Status</TableHead>
                <TableHead className="text-white/50">BQ Score</TableHead>
                <TableHead className="text-white/50">Dimensions</TableHead>
                <TableHead className="text-right text-white/50">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-8 text-center text-sm text-white/30">
                    Loading...
                  </TableCell>
                </TableRow>
              ) : blueprints.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-16">
                    <div className="flex flex-col items-center justify-center text-center">
                      <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mb-4">
                        <span className="text-2xl text-white/20">&#9651;</span>
                      </div>
                      <p className="text-sm text-white/40 max-w-md">No role blueprints created yet. Click 'New Blueprint' to get started.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                blueprints.map((bp) => (
                  <TableRow
                    key={bp.id}
                    className="cursor-pointer hover:bg-purple-500/10 hover:shadow-[0_4px_20px_rgba(168,85,247,0.15)] hover:scale-[1.01] border-white/[0.06] transition-all duration-200"
                    onClick={() => navigate(`/admin/blueprints/${bp.id}`)}
                  >
                    <TableCell className="font-medium text-white">{bp.role_title}</TableCell>
                    <TableCell className="font-mono text-xs text-white/40">{bp.blueprint_code}</TableCell>
                    <TableCell className="text-white/60">{bp.job_family}</TableCell>
                    <TableCell className="text-white/60">{bp.role_level}</TableCell>
                    <TableCell className="font-mono text-xs text-white/50">{bp.blueprint_version}</TableCell>
                    <TableCell><StatusBadge status={bp.approval_status} /></TableCell>
                    <TableCell><BQBadge score={bp.blueprint_quality_score} /></TableCell>
                    <TableCell className="text-center text-white/60">{bp.dimensions?.length || 0}</TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1">
                        {bp.approval_status === 'draft' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction(bp.id, 'submit-review')}
                            className="border-white/[0.1] text-white/50 hover:text-white hover:bg-white/[0.05]"
                          >
                            Submit
                          </Button>
                        )}
                        {bp.approval_status === 'under_review' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction(bp.id, 'approve')}
                            className="border-white/[0.1] text-white/50 hover:text-white hover:bg-white/[0.05]"
                          >
                            Approve
                          </Button>
                        )}
                        {bp.approval_status === 'approved' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction(bp.id, 'validate')}
                            className="border-white/[0.1] text-white/50 hover:text-white hover:bg-white/[0.05]"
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
