/**
 * Team view — aggregate the latest assessment results of a set of people into
 * one team profile (POST /teams/aggregate; admin, manager, analytics).
 *
 * Product rules applied here:
 *  - no overall/composite number: the client strips `team_composite`;
 *  - analytics and managers get an aggregate-only view (see teamVisibility).
 */
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateError } from '@/lib/http';
import { aggregateTeam, parseIdList } from '@/api/teams';
import { listUsers, isCandidateUser, matchesUserQuery } from '@/api/users';
import { useAuth } from '@/hooks/useAuth';
import PageHeader from '@/components/common/PageHeader';
import { minTeamSize, visibleAggregate } from './teamVisibility';

function dimKey(code) {
  const [domain, suffix] = String(code || '').split('-');
  if (!suffix) return String(code || '');
  return `${domain.toLowerCase()}${suffix.charAt(0).toUpperCase()}${suffix.slice(1).toLowerCase()}`;
}

const inputCls = 'w-full rounded-md border border-white/10 bg-transparent px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-faint)] focus:outline-none focus:border-[var(--primary)]/50';
const labelCls = 'block text-xs text-[var(--text-faint)] mb-1.5';

export default function TeamAggregate() {
  const { t } = useTranslation(['admin', 'glossary']);
  const { user } = useAuth();
  const role = user?.role;
  const min = minTeamSize(role);
  // Only admins can list people (GET /admin/users); other roles paste IDs
  const canPick = role === 'admin';

  const [people, setPeople] = useState([]);
  const [peopleState, setPeopleState] = useState('loading'); // loading | ready | error
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(() => new Set());
  const [idsText, setIdsText] = useState('');
  const [teamName, setTeamName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  // The backend's default team name is English; show only the name the user typed
  const [shownName, setShownName] = useState('');

  useEffect(() => {
    if (!canPick) return;
    listUsers()
      .then((us) => { setPeople(us.filter(isCandidateUser)); setPeopleState('ready'); })
      .catch(() => { setPeople([]); setPeopleState('error'); });
  }, [canPick]);

  const ids = canPick ? [...picked] : parseIdList(idsText);
  const shownPeople = useMemo(() => people.filter((u) => matchesUserQuery(u, query)).slice(0, 100), [people, query]);
  const view = useMemo(() => visibleAggregate(result, role), [result, role]);

  const dimName = (d) => t(`glossary:dimension.name.${dimKey(d.dimension_id)}`, { defaultValue: d.name || d.dimension_id });
  const domainName = (id) => t(`glossary:domain.${String(id || '').toLowerCase()}`, { defaultValue: id || '' });

  function toggle(id) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (ids.length < min) { setError(min > 1 ? t('w3Outcomes.teams.needMembers', { min }) : t('w3Outcomes.teams.needOneMember')); return; }
    setBusy(true);
    try {
      setResult(await aggregateTeam(ids, teamName));
      setShownName(teamName.trim());
    } catch (err) {
      setResult(null);
      setError(translateError(err));
    } finally {
      setBusy(false);
    }
  }

  const chipList = (titleKey, items, tone, hint) => (
    <div className="glass-card p-4 space-y-2">
      <h3 className="text-sm font-medium text-[var(--text-primary)]">{t(titleKey)}</h3>
      {hint && <p className="text-[11px] text-[var(--text-faint)]">{hint}</p>}
      {items.length === 0
        ? <p className="text-xs text-[var(--text-faint)]">{t('w3Outcomes.teams.noneInGroup')}</p>
        : (
          <ul className="flex flex-wrap gap-2">
            {items.map((d) => (
              <li key={d.dimension_id} className={`text-xs px-2.5 py-1 rounded-full border ${tone}`}>{dimName(d)}</li>
            ))}
          </ul>
        )}
    </div>
  );

  return (
    <div className="space-y-8 max-w-5xl">
      <PageHeader title={t('w3Outcomes.teams.title')} subtitle={t('w3Outcomes.teams.subtitle')} />

      <form onSubmit={submit} noValidate className="glass-card p-6 space-y-4" aria-labelledby="w3t-members">
        <h2 id="w3t-members" className="text-base font-medium text-[var(--text-primary)]">{t('w3Outcomes.teams.membersHeading')}</h2>
        {min > 1 && <p className="text-xs text-[var(--text-faint)]" role="note">{t('w3Outcomes.teams.minGroupNote', { min })}</p>}

        <div>
          <label htmlFor="w3t-name" className={labelCls}>{t('w3Outcomes.teams.teamName')}</label>
          <input id="w3t-name" className={inputCls} maxLength={200} value={teamName}
            placeholder={t('w3Outcomes.teams.teamNamePlaceholder')} onChange={(e) => setTeamName(e.target.value)} />
        </div>

        {canPick ? (
          <div className="space-y-2">
            <input aria-label={t('w3Outcomes.teams.search')} className={inputCls} value={query}
              placeholder={t('w3Outcomes.teams.search')} onChange={(e) => setQuery(e.target.value)} />
            <p className="text-xs text-[var(--text-faint)]">{t('w3Outcomes.teams.selectedCount', { count: picked.size })}</p>
            {peopleState === 'loading'
              ? <p className="text-xs text-[var(--text-faint)]">{t('w3Outcomes.common.loading')}</p>
              : peopleState === 'error'
                ? <p role="alert" className="text-xs text-rose-400">{t('w3Outcomes.teams.usersFailed')}</p>
                : shownPeople.length === 0
              ? <p className="text-xs text-[var(--text-faint)]">{t('w3Outcomes.teams.noUsers')}</p>
              : (
                <ul className="max-h-64 overflow-y-auto space-y-1">
                  {shownPeople.map((u) => (
                    <li key={u.id}>
                      <label className="flex items-center gap-3 px-2 py-1.5 rounded hover:bg-white/[0.03] cursor-pointer text-sm">
                        <input type="checkbox" checked={picked.has(u.id)} onChange={() => toggle(u.id)} />
                        <span className="text-[var(--text-primary)]">{u.full_name || u.email}</span>
                        {u.full_name && <span className="text-xs text-[var(--text-faint)]" dir="ltr">{u.email}</span>}
                      </label>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        ) : (
          <div>
            <label htmlFor="w3t-ids" className={labelCls}>{t('w3Outcomes.teams.idsLabel')}</label>
            <textarea id="w3t-ids" rows={4} dir="ltr" className={`${inputCls} font-mono text-xs`} value={idsText}
              onChange={(e) => setIdsText(e.target.value)} />
            <p className="text-[11px] text-[var(--text-faint)] mt-1">{t('w3Outcomes.teams.idsHint')} · {t('w3Outcomes.teams.idsCount', { count: ids.length })}</p>
          </div>
        )}

        {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
        <button type="submit" disabled={busy}
          className="px-4 py-2 text-sm rounded-md bg-[var(--primary)] text-white disabled:opacity-50">
          {busy ? t('w3Outcomes.teams.submitting') : t('w3Outcomes.teams.submit')}
        </button>
      </form>

      {view && (
        <section className="space-y-4" aria-labelledby="w3t-result">
          <div>
            <h2 id="w3t-result" className="text-base font-medium text-[var(--text-primary)]">
              {t('w3Outcomes.teams.resultHeading')}{shownName ? ` · ${shownName}` : ''}
            </h2>
            {!view.suppressed && view.reports_found > 0 && (
              <p className="text-xs text-[var(--text-faint)]">{t('w3Outcomes.teams.reportsFound', { count: view.reports_found })}</p>
            )}
          </div>

          {view.suppressed ? (
            <p role="note" className="text-sm text-amber-400">{t('w3Outcomes.teams.suppressed')}</p>
          ) : view.reports_found === 0 ? (
            <p role="note" className="text-sm text-[var(--text-faint)]">{t('w3Outcomes.teams.noData')}</p>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {chipList('w3Outcomes.teams.strengths', view.strengths, 'border-emerald-400/40 text-emerald-400')}
                {chipList('w3Outcomes.teams.gaps', view.gaps, 'border-rose-400/40 text-rose-400')}
                {view.showComplementary && chipList('w3Outcomes.teams.complementary', view.complementary, 'border-sky-400/40 text-sky-400', t('w3Outcomes.teams.complementaryHint'))}
              </div>

              <h3 className="text-sm font-medium text-[var(--text-primary)]">{t('w3Outcomes.teams.byDimension')}</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-[var(--text-faint)] border-b border-white/10">
                      <th className="py-2 pe-4 text-start font-normal">{t('w3Outcomes.teams.col.dimension')}</th>
                      <th className="py-2 pe-4 text-start font-normal">{t('w3Outcomes.teams.col.domain')}</th>
                      <th className="py-2 pe-4 text-end font-normal">{t('w3Outcomes.teams.col.mean')}</th>
                      {view.showRange && <th className="py-2 pe-4 text-end font-normal">{t('w3Outcomes.teams.col.range')}</th>}
                      <th className="py-2 pe-4 text-end font-normal">{t('w3Outcomes.teams.col.spread')}</th>
                      <th className="py-2 text-end font-normal">{t('w3Outcomes.teams.col.n')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.dimensions.map((d) => (
                      <tr key={d.dimension_id} className="border-b border-white/[0.05]">
                        <td className="py-2 pe-4">{dimName(d)}</td>
                        <td className="py-2 pe-4 text-[var(--text-secondary)]">{domainName(d.domain_id)}</td>
                        <td className="py-2 pe-4 text-end font-mono" dir="ltr">{d.mean}</td>
                        {view.showRange && <td className="py-2 pe-4 text-end font-mono" dir="ltr">{d.min}–{d.max}</td>}
                        <td className="py-2 pe-4 text-end font-mono" dir="ltr">{d.spread}</td>
                        <td className="py-2 text-end font-mono" dir="ltr">{d.n}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
