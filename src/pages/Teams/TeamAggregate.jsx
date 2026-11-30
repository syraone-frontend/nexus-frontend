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

// Form field (DESIGN §9.2): 14px radius, --line-2 border, focus = --text border, no glow
const inputCls = 'w-full min-h-11 rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-4 py-2.5 text-sm text-sy-text placeholder:text-sy-muted focus:outline-none focus:border-sy-text';
const labelCls = 'block text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-muted mb-1.5';

// Team results are about people: neutral confidence scale, never red/green.
const TONE_STRENGTH = 'var(--sy-conf-high)';
const TONE_GAP = 'var(--sy-conf-low)';
const TONE_COMPLEMENTARY = 'var(--sy-butter-stroke)';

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
    <div className="glass-card p-[18px] space-y-2">
      <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-[-0.01em] text-sy-text">
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: tone }} />
        {t(titleKey)}
      </h3>
      {hint && <p className="text-[11px] text-sy-muted">{hint}</p>}
      {items.length === 0
        ? <p className="text-xs text-sy-muted">{t('w3Outcomes.teams.noneInGroup')}</p>
        : (
          <ul className="flex flex-wrap gap-2">
            {items.map((d) => (
              <li key={d.dimension_id} className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-sy-well text-sy-text">
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: tone }} />
                {dimName(d)}
              </li>
            ))}
          </ul>
        )}
    </div>
  );

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <PageHeader title={t('w3Outcomes.teams.title')} subtitle={t('w3Outcomes.teams.subtitle')} />

      <form onSubmit={submit} noValidate className="glass-card p-[18px] sm:p-6 space-y-4" aria-labelledby="w3t-members">
        <h2 id="w3t-members" className="text-base font-semibold text-sy-text">{t('w3Outcomes.teams.membersHeading')}</h2>
        {min > 1 && <p className="text-xs text-sy-muted" role="note">{t('w3Outcomes.teams.minGroupNote', { min })}</p>}

        <div>
          <label htmlFor="w3t-name" className={labelCls}>{t('w3Outcomes.teams.teamName')}</label>
          <input id="w3t-name" className={inputCls} maxLength={200} value={teamName}
            placeholder={t('w3Outcomes.teams.teamNamePlaceholder')} onChange={(e) => setTeamName(e.target.value)} />
        </div>

        {canPick ? (
          <div className="space-y-2">
            <input aria-label={t('w3Outcomes.teams.search')} className={inputCls} value={query}
              placeholder={t('w3Outcomes.teams.search')} onChange={(e) => setQuery(e.target.value)} />
            <p className="text-xs text-sy-muted tabular-nums">{t('w3Outcomes.teams.selectedCount', { count: picked.size })}</p>
            {peopleState === 'loading'
              ? <p className="text-xs text-sy-muted">{t('w3Outcomes.common.loading')}</p>
              : peopleState === 'error'
                ? <p role="alert" className="text-xs text-sy-bad">{t('w3Outcomes.teams.usersFailed')}</p>
                : shownPeople.length === 0
              ? <p className="text-xs text-sy-muted">{t('w3Outcomes.teams.noUsers')}</p>
              : (
                <ul className="max-h-64 overflow-y-auto space-y-1">
                  {shownPeople.map((u) => (
                    <li key={u.id}>
                      <label className="flex items-center gap-3 px-3 py-2 rounded-[12px] hover:bg-sy-well cursor-pointer text-sm">
                        <input type="checkbox" className="size-4 accent-[var(--sy-ink)]" checked={picked.has(u.id)} onChange={() => toggle(u.id)} />
                        <span className="font-semibold text-sy-text">{u.full_name || u.email}</span>
                        {u.full_name && <span className="text-xs text-sy-muted" dir="ltr">{u.email}</span>}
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
            <p className="text-[11px] text-sy-muted mt-1 tabular-nums">{t('w3Outcomes.teams.idsHint')} · {t('w3Outcomes.teams.idsCount', { count: ids.length })}</p>
          </div>
        )}

        {error && <p role="alert" className="text-sm text-sy-bad">{error}</p>}
        <button type="submit" disabled={busy}
          className="inline-flex items-center justify-center min-h-[42px] px-[18px] rounded-full text-[13.5px] font-semibold bg-sy-ink text-sy-on-ink hover:brightness-115 dark:hover:brightness-92 disabled:opacity-45 disabled:cursor-not-allowed">
          {busy ? t('w3Outcomes.teams.submitting') : t('w3Outcomes.teams.submit')}
        </button>
      </form>

      {view && (
        <section className="space-y-4" aria-labelledby="w3t-result">
          <div>
            <h2 id="w3t-result" className="text-base font-semibold tracking-[-0.01em] text-sy-text">
              {t('w3Outcomes.teams.resultHeading')}{shownName ? ` · ${shownName}` : ''}
            </h2>
            {!view.suppressed && view.reports_found > 0 && (
              <p className="text-xs text-sy-muted tabular-nums">{t('w3Outcomes.teams.reportsFound', { count: view.reports_found })}</p>
            )}
          </div>

          {view.suppressed ? (
            <p role="note" className="text-sm text-sy-muted rounded-[14px] bg-sy-well px-4 py-3">{t('w3Outcomes.teams.suppressed')}</p>
          ) : view.reports_found === 0 ? (
            <p role="note" className="text-sm text-sy-muted">{t('w3Outcomes.teams.noData')}</p>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {chipList('w3Outcomes.teams.strengths', view.strengths, TONE_STRENGTH)}
                {chipList('w3Outcomes.teams.gaps', view.gaps, TONE_GAP)}
                {view.showComplementary && chipList('w3Outcomes.teams.complementary', view.complementary, TONE_COMPLEMENTARY, t('w3Outcomes.teams.complementaryHint'))}
              </div>

              <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-sy-text">{t('w3Outcomes.teams.byDimension')}</h3>
              <div className="glass-card p-[18px] !overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs font-semibold text-sy-muted border-b border-sy-line">
                      <th className="py-2.5 px-3 text-start font-semibold">{t('w3Outcomes.teams.col.dimension')}</th>
                      <th className="py-2.5 px-3 text-start font-semibold">{t('w3Outcomes.teams.col.domain')}</th>
                      <th className="py-2.5 px-3 text-end font-semibold">{t('w3Outcomes.teams.col.mean')}</th>
                      {view.showRange && <th className="py-2.5 px-3 text-end font-semibold">{t('w3Outcomes.teams.col.range')}</th>}
                      <th className="py-2.5 px-3 text-end font-semibold">{t('w3Outcomes.teams.col.spread')}</th>
                      <th className="py-2.5 px-3 text-end font-semibold">{t('w3Outcomes.teams.col.n')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.dimensions.map((d) => (
                      <tr key={d.dimension_id} className="border-b border-sy-line last:border-b-0 hover:bg-sy-well">
                        <td className="py-3 px-3 font-semibold text-sy-text">{dimName(d)}</td>
                        <td className="py-3 px-3 text-sy-muted">{domainName(d.domain_id)}</td>
                        <td className="py-3 px-3 text-end tabular-nums text-sy-text" dir="ltr">{d.mean}</td>
                        {view.showRange && <td className="py-3 px-3 text-end tabular-nums text-sy-text" dir="ltr">{d.min}–{d.max}</td>}
                        <td className="py-3 px-3 text-end tabular-nums text-sy-text" dir="ltr">{d.spread}</td>
                        <td className="py-3 px-3 text-end tabular-nums text-sy-text" dir="ltr">{d.n}</td>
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
