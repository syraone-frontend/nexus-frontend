// Onboarding Wizard — honest first-time admin flow
// Only does work the backend actually supports atomically. Steps that
// require out-of-band actions (inviting reviewers, assigning candidate
// sessions) are surfaced as "next steps" instead of pretended-to-be-done.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const STEP_ORDER = ['welcome', 'workspace', 'blueprint', 'next', 'done'];

const WORKSPACE_KEY = 'nx-workspace-name';

// Syra look: ink for the current step, pine for completed ones, glass panes.
const INPUT = 'neu-input';
const LABEL = 'text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-muted';
const NEXT_CARD = 'glass-card p-5 group hover-float';
const NEXT_TITLE = 'text-sm font-semibold text-sy-text group-hover:underline underline-offset-4';

export default function OnboardingWizard() {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const [i, setI] = useState(0);
  const stepKey = STEP_ORDER[i];

  const [workspaceName, setWorkspaceName] = useState(() => localStorage.getItem(WORKSPACE_KEY) || '');
  const [roleTitle, setRoleTitle] = useState('');
  const [roleFamily, setRoleFamily] = useState('');
  const [blueprintCreated, setBlueprintCreated] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function createBlueprint() {
    setSubmitting(true);
    setError('');
    try {
      const r = await api.post('/blueprints', {
        role_title: roleTitle,
        job_family: roleFamily || null,
      });
      setBlueprintCreated(r.data);
      if (workspaceName.trim()) localStorage.setItem(WORKSPACE_KEY, workspaceName.trim());
      setI(i + 1);
    } catch (e) {
      setError(translateError(e) || t('onboarding.couldNotCreateBlueprint'));
    } finally {
      setSubmitting(false);
    }
  }

  const canNext =
    stepKey === 'welcome' ? true :
    stepKey === 'workspace' ? !!workspaceName.trim() :
    stepKey === 'blueprint' ? !!roleTitle.trim() :
    true;

  function goNext() {
    if (stepKey === 'blueprint') {
      createBlueprint();
      return;
    }
    if (stepKey === 'workspace') {
      localStorage.setItem(WORKSPACE_KEY, workspaceName.trim());
    }
    setI(i + 1);
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <PageHeader title={t('onboarding.title')} subtitle={t(`onboarding.steps.${stepKey}.lead`)} />

      {/* progress bar */}
      <div className="flex items-center gap-2">
        {STEP_ORDER.slice(0, -1).map((s, idx) => (
          <div key={s} className="flex-1 flex items-center gap-2">
            <div className={`flex-1 h-[6px] rounded-full transition-colors ${idx < i ? 'bg-sy-pine' : idx === i ? 'bg-sy-ink' : 'bg-sy-well'}`} />
            <span className={`inline-grid place-items-center w-6 h-6 rounded-full text-xs font-bold tabular-nums ${idx === i ? 'bg-sy-ink text-sy-on-ink' : idx < i ? 'bg-sy-pine text-sy-on-pine' : 'bg-sy-well text-sy-muted'}`}>
              {idx < i ? '✓' : idx + 1}
            </span>
          </div>
        ))}
      </div>

      <Card className="glass-card gap-0 py-0 ring-0">
        <CardContent className="p-7 space-y-6 min-h-[320px]">
          <h2 className="text-[22px] font-bold tracking-[-0.02em] text-sy-text">{t(`onboarding.steps.${stepKey}.title`)}</h2>

          {stepKey === 'welcome' && (
            <div className="space-y-4 text-sm text-sy-text leading-relaxed">
              <p>{t('onboarding.steps.welcome.p1')}</p>
              <p>{t('onboarding.steps.welcome.p2')}</p>
              <ul className="text-xs text-sy-muted space-y-1 ps-4 list-disc">
                <li>{t('onboarding.steps.welcome.bullet1')}</li>
                <li>{t('onboarding.steps.welcome.bullet2')}</li>
                <li>
                  {t('onboarding.steps.welcome.bullet3Pre')}{' '}
                  <strong>{t('onboarding.steps.welcome.bullet3Link')}</strong>
                  {t('onboarding.steps.welcome.bullet3Post')}
                </li>
              </ul>
            </div>
          )}

          {stepKey === 'workspace' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className={LABEL}>{t('onboarding.steps.workspace.label')}</Label>
                <Input value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} placeholder={t('onboarding.steps.workspace.placeholder')} className={INPUT} />
              </div>
              <p className="text-xs text-sy-muted">
                {t('onboarding.steps.workspace.helpPre')}{' '}
                <strong>{t('onboarding.steps.workspace.helpLink')}</strong>
                {t('onboarding.steps.workspace.helpPost')}
              </p>
            </div>
          )}

          {stepKey === 'blueprint' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className={LABEL}>{t('onboarding.steps.blueprint.roleTitleLabel')}</Label>
                <Input value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} placeholder={t('onboarding.steps.blueprint.roleTitlePlaceholder')} className={INPUT} />
              </div>
              <div className="space-y-2">
                <Label className={LABEL}>
                  {t('onboarding.steps.blueprint.jobFamilyLabel')}{' '}
                  <span className="text-sy-muted font-normal">{t('onboarding.steps.blueprint.jobFamilyOptional')}</span>
                </Label>
                <Input value={roleFamily} onChange={(e) => setRoleFamily(e.target.value)} placeholder={t('onboarding.steps.blueprint.jobFamilyPlaceholder')} className={INPUT} />
              </div>
              <p className="text-xs text-sy-muted">
                {t('onboarding.steps.blueprint.helpPre')}{' '}
                <strong>{t('onboarding.steps.blueprint.helpLink')}</strong>
                {t('onboarding.steps.blueprint.helpPost')}
              </p>
            </div>
          )}

          {stepKey === 'next' && (
            <div className="space-y-5 text-sm text-sy-text leading-relaxed">
              {blueprintCreated && (
                <div className="rounded-[14px] border border-[color-mix(in_srgb,var(--sy-good)_28%,transparent)] bg-[color-mix(in_srgb,var(--sy-good)_9%,transparent)] p-3 text-xs">
                  <strong className="text-sy-good">✓ {t('onboarding.steps.next.blueprintCreatedPre')}</strong>{' '}
                  {t('onboarding.steps.next.blueprintCreatedRolePrefix')} {blueprintCreated.role_title || roleTitle}.{' '}
                  {t('onboarding.steps.next.blueprintCreatedSuffix')}
                </div>
              )}

              <p>{t('onboarding.steps.next.intro')}</p>

              <ol className="space-y-3 text-sm">
                <li>
                  <strong className="text-sy-text">{t('onboarding.steps.next.step1Title')}</strong>{' '}
                  {t('onboarding.steps.next.step1Body')}
                </li>
                <li>
                  <strong className="text-sy-text">{t('onboarding.steps.next.step2Title')}</strong>{' '}
                  {t('onboarding.steps.next.step2Body')}
                </li>
                <li>
                  <strong className="text-sy-text">{t('onboarding.steps.next.step3Title')}</strong>{' '}
                  {t('onboarding.steps.next.step3Body')}
                </li>
              </ol>
            </div>
          )}

          {stepKey === 'done' && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-sy-pine text-sy-on-pine flex items-center justify-center text-lg" aria-hidden="true">✓</span>
                <p className="text-sm text-sy-text">{t('onboarding.steps.done.summary')}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Link to="/admin/blueprints" className={NEXT_CARD}>
                  <p className={NEXT_TITLE}>{t('onboarding.steps.done.refineTitle')} →</p>
                  <p className="text-xs text-sy-muted mt-1">{t('onboarding.steps.done.refineBody')}</p>
                </Link>
                <Link to="/admin/users" className={NEXT_CARD}>
                  <p className={NEXT_TITLE}>{t('onboarding.steps.done.inviteTitle')} →</p>
                  <p className="text-xs text-sy-muted mt-1">{t('onboarding.steps.done.inviteBody')}</p>
                </Link>
                <Link to="/admin/sessions" className={NEXT_CARD}>
                  <p className={NEXT_TITLE}>{t('onboarding.steps.done.assignTitle')} →</p>
                  <p className="text-xs text-sy-muted mt-1">{t('onboarding.steps.done.assignBody')}</p>
                </Link>
                <Link to="/help" className={NEXT_CARD}>
                  <p className={NEXT_TITLE}>{t('onboarding.steps.done.glossaryTitle')} →</p>
                  <p className="text-xs text-sy-muted mt-1">{t('onboarding.steps.done.glossaryBody')}</p>
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {error && <p className="text-[13px] font-semibold text-sy-bad">{error}</p>}

      {stepKey !== 'done' && (
        <div className="flex items-center justify-between">
          <Button variant="ghost" className="neu-btn" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0 || submitting}>← {t('onboarding.back')}</Button>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-muted hover:text-sy-text rounded-full px-3 min-h-[34px] pointer-coarse:min-h-11 hover:bg-sy-well"
            >
              {t('onboarding.skipForNow')}
            </button>
            {stepKey === 'next' ? (
              <Button onClick={() => setI(i + 1)} className="neu-btn neu-btn-primary">{t('onboarding.finish')} →</Button>
            ) : (
              <Button onClick={goNext} disabled={!canNext || submitting} className="neu-btn neu-btn-primary">
                {submitting ? t('onboarding.creating') : stepKey === 'blueprint' ? `${t('onboarding.createBlueprintCta')} →` : `${t('onboarding.next')} →`}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
