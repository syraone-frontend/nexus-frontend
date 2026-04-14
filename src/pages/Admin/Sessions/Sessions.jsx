import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { Button } from '@/components/ui/button';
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
import StatusBadge from '@/components/common/StatusBadge';
import { PipelineStatus } from '@/components/PipelineStatus';
import { getPipelineStatus } from '@/api/sessions';

function truncateId(id) {
  return id ? id.slice(0, 8) + '...' : '—';
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function Sessions() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scoreSuccess, setScoreSuccess] = useState('');
  const [expandedId, setExpandedId] = useState(null);
  const [pipelineBySession, setPipelineBySession] = useState({});

  useEffect(() => {
    loadSessions();
  }, []);

  async function togglePipeline(sessionId) {
    if (expandedId === sessionId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(sessionId);
    if (pipelineBySession[sessionId] !== undefined) return; // already fetched
    try {
      const data = await getPipelineStatus(sessionId);
      setPipelineBySession((prev) => ({ ...prev, [sessionId]: { status: data, error: null } }));
    } catch (err) {
      const is404 = err?.response?.status === 404;
      const msg = is404
        ? 'Pipeline has not run yet — it triggers when the candidate submits.'
        : 'Could not load pipeline status.';
      setPipelineBySession((prev) => ({ ...prev, [sessionId]: { status: null, error: msg } }));
    }
  }

  async function loadSessions() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/sessions/admin/all');
      setSessions(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }

  async function triggerScoring(sessionId) {
    setScoreSuccess('');
    try {
      const res = await api.post(`/scoring/sessions/${sessionId}/score`);
      setScoreSuccess(`Scoring triggered for session ${sessionId.slice(0, 8)}... — Run ID: ${(res.data?.id || res.data?.run_id || 'N/A').toString().slice(0, 8)}`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Scoring failed');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader title="Assessment Sessions" subtitle={`All sessions across the platform (${sessions.length} total)`} glowColor="violet" />
        <Button
          variant="outline"
          size="sm"
          onClick={loadSessions}
          disabled={loading}
          className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent"
        >
          {loading ? 'Loading...' : 'Refresh'}
        </Button>
      </div>

      {scoreSuccess && (
        <div className="p-3 rounded-lg bg-emerald-400/10 border border-emerald-400/20 text-sm text-emerald-400 animate-fade-in">
          {scoreSuccess}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-lg bg-rose-400/10 border border-rose-400/20 text-sm text-rose-400">
          {error}
        </div>
      )}

      <div className="rounded-xl bg-transparent border border-[var(--divider)] overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-[var(--divider)] hover:bg-transparent">
              <TableHead className="text-[var(--text-faint)]">Session ID</TableHead>
              <TableHead className="text-[var(--text-faint)]">Use Case</TableHead>
              <TableHead className="text-[var(--text-faint)]">Status</TableHead>
              <TableHead className="text-[var(--text-faint)]">Completion</TableHead>
              <TableHead className="text-[var(--text-faint)]">CB Condition</TableHead>
              <TableHead className="text-[var(--text-faint)]">Created</TableHead>
              <TableHead className="text-[var(--text-faint)] text-right">Actions</TableHead>
              <TableHead className="text-[var(--text-faint)] w-8"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && sessions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8}>
                  <LoadingSpinner text="Loading sessions..." />
                </TableCell>
              </TableRow>
            ) : sessions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8}>
                  <EmptyState icon="\u25CE" title="No sessions yet" description="Sessions appear here when candidates begin assessments." />
                </TableCell>
              </TableRow>
            ) : (
              sessions.map((s) => (
                <React.Fragment key={s.id}>
                <TableRow className="border-[var(--divider)] hover:bg-transparent">
                  <TableCell className="font-mono text-xs text-[var(--text-muted)]">
                    {truncateId(s.id)}
                  </TableCell>
                  <TableCell className="text-sm text-[var(--text-secondary)]">
                    {s.use_case}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={s.status} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 bg-transparent rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 rounded-full transition-all"
                          style={{ width: `${(s.completion_ratio || 0) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs text-[var(--text-faint)]">
                        {Math.round((s.completion_ratio || 0) * 100)}%
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-muted)] font-mono">
                    {s.counterbalance_condition || '—'}
                  </TableCell>
                  <TableCell className="text-xs text-[var(--text-faint)]">
                    {formatDate(s.started_at)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      {s.status === 'completed' && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(`/reports/${s.id}/candidate`)}
                            className="text-xs text-cyan-400/70 hover:text-cyan-300 hover:bg-cyan-500/10 h-7 px-2"
                          >
                            Scores
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(`/admin/qc`)}
                            className="text-xs text-[var(--text-faint)] hover:text-[var(--text-primary)] hover:bg-transparent h-7 px-2"
                          >
                            QC
                          </Button>
                        </>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => triggerScoring(s.id)}
                        className="text-xs text-amber-400/70 hover:text-amber-300 hover:bg-amber-500/10 h-7 px-2"
                      >
                        Score
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell className="w-8 px-1">
                    <button
                      onClick={() => togglePipeline(s.id)}
                      title="Toggle pipeline status"
                      className="text-[var(--text-faint)] hover:text-[var(--text-primary)] text-xs w-6 h-6 flex items-center justify-center rounded transition-colors"
                    >
                      {expandedId === s.id ? '▲' : '▼'}
                    </button>
                  </TableCell>
                </TableRow>
                {expandedId === s.id && (
                  <TableRow className="border-[var(--divider)]">
                    <TableCell colSpan={8} className="py-3 px-4 bg-[var(--surface-raised,#111)]">
                      {pipelineBySession[s.id] === undefined ? (
                        <span className="text-xs text-[var(--text-faint)]">Loading pipeline status…</span>
                      ) : pipelineBySession[s.id].error ? (
                        <span className="text-xs text-[var(--text-faint)]">{pipelineBySession[s.id].error}</span>
                      ) : (
                        <PipelineStatus status={pipelineBySession[s.id].status} />
                      )}
                    </TableCell>
                  </TableRow>
                )}
                </React.Fragment>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
