import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import PageHeader from '@/components/common/PageHeader';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import EmptyState from '@/components/common/EmptyState';

const STATUS_STYLES = {
  not_started: { label: 'Not Started', variant: 'secondary' },
  in_progress: { label: 'In Progress', variant: 'default' },
  paused: { label: 'Paused', variant: 'outline' },
  completed: { label: 'Completed', variant: 'secondary' },
  abandoned: { label: 'Abandoned', variant: 'destructive' },
};

export default function CandidateDashboard() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadSessions() {
      try {
        const resp = await api.get('/sessions/my/sessions');
        setSessions(resp.data || []);
      } catch (err) {
        setError(err.response?.data?.detail || 'Failed to load sessions');
      } finally {
        setLoading(false);
      }
    }
    loadSessions();
  }, []);

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getCompletionPercent = (session) => {
    if (session.completion_ratio != null) return Math.round(session.completion_ratio * 100);
    if (session.modules_completed != null && session.total_modules) {
      return Math.round((session.modules_completed / session.total_modules) * 100);
    }
    return 0;
  };

  if (loading) {
    return <LoadingSpinner text="Loading your assessments..." />;
  }

  if (error) {
    return (
      <div className="space-y-4 text-center py-16">
        <div className="p-3 rounded-lg bg-rose-400/10 border border-rose-400/20 text-sm text-rose-400 max-w-md mx-auto">
          {error}
        </div>
        <Button variant="outline" onClick={() => window.location.reload()} className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent">
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="My Assessments" subtitle="Track your assessment progress and view results." glowColor="emerald" />

      {/* Available Assessments placeholder */}
      {sessions.length === 0 && (
        <Card className="bg-transparent border-[var(--divider)]">
          <CardHeader className="border-b border-[var(--divider)]">
            <CardTitle className="text-[var(--text-primary)] text-base">Available Assessments</CardTitle>
          </CardHeader>
          <CardContent className="py-8">
            <div className="flex flex-col items-center text-center">
              <div className="w-12 h-12 rounded-xl bg-transparent border border-[var(--divider)] flex items-center justify-center mb-3">
                <span className="text-xl text-[var(--text-mute2)]">{"\u25C8"}</span>
              </div>
              <p className="text-sm text-[var(--text-faint)] max-w-md">
                Assessments will appear here when assigned by your administrator.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {sessions.length === 0 ? (
        <EmptyState icon="\u25C8" title="No assessments yet" description="No assessments assigned yet. Contact your administrator to get started." />
      ) : (
        <div className="grid gap-4">
          {sessions.map((session) => {
            const status = STATUS_STYLES[session.status] || STATUS_STYLES.not_started;
            const percent = getCompletionPercent(session);
            const canResume = ['in_progress', 'paused', 'not_started'].includes(session.status);

            return (
              <Card key={session.id || session.session_id}>
                <CardContent className="py-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-medium text-sm truncate">
                          {session.form_name || session.use_case || 'Assessment'}
                        </h3>
                        <Badge variant={status.variant}>{status.label}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mb-2">
                        {session.use_case && (
                          <span className="capitalize">{session.use_case}</span>
                        )}
                        {session.started_at && (
                          <span> — Started {formatDate(session.started_at)}</span>
                        )}
                      </p>
                      {/* Progress bar */}
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full bg-primary rounded-full transition-all"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground w-10 text-right">{percent}%</span>
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      {canResume && (
                        <Button
                          size="sm"
                          onClick={() => navigate(`/assessment/${session.id || session.session_id}`)}
                        >
                          {session.status === 'not_started' ? 'Start' : 'Resume'}
                        </Button>
                      )}
                      {session.status === 'completed' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(`/reports/${session.id || session.session_id}`)}
                        >
                          View Report
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
