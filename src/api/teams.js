import api from '@/lib/http';

/**
 * Team aggregate (POST /teams/aggregate — admin, manager, analytics).
 *
 * The backend also returns `team_composite`, a single overall number. The
 * product rule is "no overall/composite score anywhere", so it is stripped
 * here, before any component can render it.
 */
export async function aggregateTeam(userIds, teamName) {
  const body = { user_ids: userIds };
  const name = String(teamName || '').trim();
  if (name) body.team_name = name;
  const res = await api.post('/teams/aggregate', body);
  const data = { ...(res.data || {}) };
  delete data.team_composite;
  return data;
}

/** Split pasted IDs (commas, whitespace, new lines) into a de-duplicated list. */
export function parseIdList(text) {
  const seen = new Set();
  return String(text || '')
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => s && !seen.has(s) && seen.add(s));
}
