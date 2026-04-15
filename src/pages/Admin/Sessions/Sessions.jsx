import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import api from '@/services/api';
import { getSessionForm } from '@/api/sessionForms';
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
  const [searchParams] = useSearchParams();
  const sessionFormId = searchParams.get('session_form_id');
  const formId = searchParams.get('form_id');
  const blueprintId = searchParams.get('blueprint_id');
  const assignDirectMode = !sessionFormId && !!formId;
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scoreSuccess, setScoreSuccess] = useState('');

  // Customized-form assign banner state (E-10)
  const [sessionFormMeta, setSessionFormMeta] = useState(null);
  const [assignEmail, setAssignEmail] = useState('');
  const [assignUseCase, setAssignUseCase] = useState('developmental');
  const [assigning, setAssigning] = useState(false);
  const [assignSuccess, setAssignSuccess] = useState('');
  const [assignError, setAssignError] = useState('');

  useEffect(() => {
    loadSessions();
  }, []);

  useEffect(() => {
    if (!sessionFormId) {
      setSessionFormMeta(null);
      return;
    }
    let cancelled = false;
    getSessionForm(sessionFormId)
      .then((sf) => { if (!cancelled) setSessionFormMeta(sf); })
      .catch(() => { if (!cancelled) setSessionFormMeta({ id: sessionFormId }); });
    return () => { cancelled = true; };
  }, [sessionFormId]);

  async function handleAssignSessionForm(e) {
    e?.preventDefault?.();
    setAssignError('');
    setAssignSuccess('');
    if (!assignEmail) {
      setAssignError('Candidate email is required');
      return;
    }
    setAssigning(true);
    try {
      const body = {
        candidate_email: assignEmail,
        use_case: assignUseCase,
      };
      if (sessionFormId) {
        body.session_form_id = sessionFormId;
      } else if (formId) {
        body.form_id = formId;
      }
      const res = await api.post('/sessions/assign', body);
      setAssignSuccess(`Assigned to ${res.data?.candidate_email || assignEmail} (session ${(res.data?.id || '').slice(0, 8)}...)`);
      setAssignEmail('');
      loadSessions();
    } catch (err) {
      setAssignError(err.response?.data?.detail || err.message || 'Assign failed');
    } finally {
      setAssigning(false);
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

      {(sessionFormId || assignDirectMode) && (
        <div className="p-4 rounded-lg bg-cyan-400/5 border border-cyan-400/20 space-y-3 animate-fade-in">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <div className="text-xs uppercase tracking-wider text-cyan-300/80">
                {assignDirectMode ? 'Assign default form from assessment' : 'Using customized form'}
              </div>
              <div className="text-sm text-[var(--text-primary)] font-medium mt-1">
                {assignDirectMode
                  ? 'Default base form (no customization)'
                  : (sessionFormMeta?.name || 'Customized session form')}
                <span className="ml-2 font-mono text-xs text-[var(--text-faint)]">
                  {(sessionFormId || formId).slice(0, 8)}...
                </span>
              </div>
              {assignDirectMode && blueprintId && (
                <div className="text-xs text-[var(--text-muted)] mt-1">
                  assessment {blueprintId.slice(0, 8)}...
                </div>
              )}
              {sessionFormMeta?.items && (
                <div className="text-xs text-[var(--text-muted)] mt-1">
                  {sessionFormMeta.items.length} items
                  {sessionFormMeta.blueprint_id ? ` · assessment ${String(sessionFormMeta.blueprint_id).slice(0, 8)}...` : ''}
                  {sessionFormMeta.locked_at ? ' · locked' : ''}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate('/admin/sessions', { replace: true })}
              className="text-xs text-[var(--text-faint)] hover:text-[var(--text-primary)] underline-offset-2 hover:underline"
            >
              Cancel
            </button>
          </div>
          <form onSubmit={handleAssignSessionForm} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[240px]">
              <label className="block text-xs text-[var(--text-faint)] mb-1">Candidate email</label>
              <input
                type="email"
                value={assignEmail}
                onChange={(e) => setAssignEmail(e.target.value)}
                placeholder="candidate@company.com"
                className="w-full px-3 py-2 rounded bg-[var(--surface-raised)] border border-[var(--divider-strong)] text-sm text-[var(--text-secondary)] outline-none focus:border-cyan-400/50"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-faint)] mb-1">Use case</label>
              <select
                value={assignUseCase}
                onChange={(e) => setAssignUseCase(e.target.value)}
                className="px-3 py-2 rounded bg-[var(--surface-raised)] border border-[var(--divider-strong)] text-sm text-[var(--text-secondary)] outline-none"
              >
                <option value="developmental">Developmental</option>
                <option value="hiring_support_validated_blueprint">Hiring Support</option>
              </select>
            </div>
            <Button
              type="submit"
              disabled={assigning || !assignEmail}
              className="bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/30"
            >
              {assigning ? 'Assigning...' : (assignDirectMode ? 'Assign default form' : 'Assign customized form')}
            </Button>
          </form>
          {assignSuccess && (
            <div className="text-xs text-emerald-400">{assignSuccess}</div>
          )}
          {assignError && (
            <div className="text-xs text-rose-400">{assignError}</div>
          )}
        </div>
      )}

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
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && sessions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <LoadingSpinner text="Loading sessions..." />
                </TableCell>
              </TableRow>
            ) : sessions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState icon="\u25CE" title="No sessions yet" description="Sessions appear here when candidates begin assessments." />
                </TableCell>
              </TableRow>
            ) : (
              sessions.map((s) => (
                <TableRow key={s.id} className="border-[var(--divider)] hover:bg-transparent">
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
                      <Link
                        to={`/admin/sessions/${s.id}`}
                        className="text-xs text-[var(--text-faint)] hover:text-[var(--text-primary)] transition-colors h-7 px-2 flex items-center"
                      >
                        View →
                      </Link>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
