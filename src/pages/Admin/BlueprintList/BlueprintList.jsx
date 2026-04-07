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
  draft: 'bg-slate-100 text-slate-700',
  under_review: 'bg-blue-100 text-blue-800',
  approved: 'bg-emerald-100 text-emerald-800',
  validated: 'bg-green-100 text-green-800',
  deprecated: 'bg-orange-100 text-orange-800',
  archived: 'bg-gray-100 text-gray-500',
};

const BQ_COLORS = {
  blocked: 'bg-red-100 text-red-700',
  exploratory: 'bg-yellow-100 text-yellow-800',
  operational: 'bg-green-100 text-green-800',
};

function StatusBadge({ status }) {
  const label = status.replace('_', ' ');
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_COLORS[status] || 'bg-gray-100 text-gray-800'}`}>
      {label}
    </span>
  );
}

function BQBadge({ score }) {
  if (score == null) return <span className="text-xs text-gray-400">--</span>;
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
          <h1 className="text-2xl font-bold text-gray-900">Role Blueprints</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage role blueprints, quality scores, and lifecycle status.
          </p>
        </div>
        <Button onClick={() => navigate('/admin/blueprints/new')}>
          + New Blueprint
        </Button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <label className="text-sm font-medium text-gray-700">Status:</label>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm shadow-sm focus:border-gray-500 focus:outline-none"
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
        <Card>
          <CardContent className="py-4 text-sm text-red-600">{error}</CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role Title</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Job Family</TableHead>
                <TableHead>Level</TableHead>
                <TableHead>Version</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>BQ Score</TableHead>
                <TableHead>Dimensions</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-8 text-center text-sm text-gray-400">
                    Loading...
                  </TableCell>
                </TableRow>
              ) : blueprints.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-8 text-center text-sm text-gray-400">
                    No blueprints found. Create one to get started.
                  </TableCell>
                </TableRow>
              ) : (
                blueprints.map((bp) => (
                  <TableRow
                    key={bp.id}
                    className="cursor-pointer hover:bg-gray-50"
                    onClick={() => navigate(`/admin/blueprints/${bp.id}`)}
                  >
                    <TableCell className="font-medium">{bp.role_title}</TableCell>
                    <TableCell className="font-mono text-xs text-gray-500">{bp.blueprint_code}</TableCell>
                    <TableCell>{bp.job_family}</TableCell>
                    <TableCell>{bp.role_level}</TableCell>
                    <TableCell className="font-mono text-xs">{bp.blueprint_version}</TableCell>
                    <TableCell><StatusBadge status={bp.approval_status} /></TableCell>
                    <TableCell><BQBadge score={bp.blueprint_quality_score} /></TableCell>
                    <TableCell className="text-center">{bp.dimensions?.length || 0}</TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-end gap-1">
                        {bp.approval_status === 'draft' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction(bp.id, 'submit-review')}
                          >
                            Submit
                          </Button>
                        )}
                        {bp.approval_status === 'under_review' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction(bp.id, 'approve')}
                          >
                            Approve
                          </Button>
                        )}
                        {bp.approval_status === 'approved' && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAction(bp.id, 'validate')}
                          >
                            Validate
                          </Button>
                        )}
                        {['approved', 'validated'].includes(bp.approval_status) && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-orange-600"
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
