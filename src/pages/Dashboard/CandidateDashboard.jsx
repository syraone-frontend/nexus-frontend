import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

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
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-16">
        <p className="text-destructive mb-4">{error}</p>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Assessments</h1>
      </div>

      {sessions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mb-4">
            <span className="text-2xl text-white/20">&#9672;</span>
          </div>
          <p className="text-sm text-white/40 max-w-md">No assessments assigned yet. Contact your administrator to get started.</p>
        </div>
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
