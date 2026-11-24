/**
 * Completion funnel percentages for the admin dashboard.
 *
 * Created / Started / Completed come from the session list (all-time; real
 * SessionStatus values, "started" = in_progress + paused + completed).
 *
 * "Scored" is not a session status. /analytics/pipeline-status only gives
 * WINDOWED counts (default 7d): "Scoring Complete" = completed scoring runs
 * started in the window, "Completed" = sessions completed in the window.
 * Dividing the windowed run count by all-time sessions understated Scored
 * badly (near 0 on a quiet week). Instead take the share of recently
 * completed sessions that got scored (capped at 1: re-scores add runs) and
 * apply it to the all-time completed count. With no completions in the
 * window there is no rate, so fall back to the windowed count capped at
 * completed (a lower bound).
 */
function stageCount(pipelineStatus, name) {
  const stage = pipelineStatus?.stages?.find((st) => st.name === name);
  return stage ? Number(stage.count) || 0 : null;
}

export function computeFunnelCounts(allSessions, pipelineStatus) {
  if (!Array.isArray(allSessions) || allSessions.length === 0) return null;
  const total = allSessions.length;
  const statusOf = (s) => (s.status || '').toLowerCase();
  const started = allSessions.filter((s) =>
    ['in_progress', 'paused', 'completed'].includes(statusOf(s)),
  ).length;
  const completed = allSessions.filter((s) => statusOf(s) === 'completed').length;

  const windowScored = stageCount(pipelineStatus, 'Scoring Complete') ?? 0;
  const windowCompleted = stageCount(pipelineStatus, 'Completed') ?? 0;
  const scored = windowCompleted > 0
    ? Math.round(completed * Math.min(1, windowScored / windowCompleted))
    : Math.min(windowScored, completed);

  const pct = (n) => (total > 0 ? Math.round((n / total) * 100) : 0);
  return {
    total,
    started,
    completed,
    scored,
    pct: { created: 100, started: pct(started), completed: pct(completed), scored: pct(scored) },
  };
}
