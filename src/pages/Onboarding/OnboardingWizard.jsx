// Onboarding Wizard — honest first-time admin flow
// Only does work the backend actually supports atomically. Steps that
// require out-of-band actions (inviting reviewers, assigning candidate
// sessions) are surfaced as "next steps" instead of pretended-to-be-done.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const STEP_ORDER = ['welcome', 'workspace', 'blueprint', 'next', 'done'];

const WORKSPACE_KEY = 'nx-workspace-name';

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
      const detail = e.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : t('onboarding.couldNotCreateBlueprint'));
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
            <div className={`flex-1 h-[3px] rounded-full transition-colors ${idx <= i ? 'bg-teal-400' : 'bg-white/10'}`} />
            <span className={`text-[10px] font-mono tracking-widest ${idx === i ? 'text-teal-400' : idx < i ? 'text-emerald-400' : 'text-[var(--text-faint)]'}`}>
              {idx < i ? '✓' : idx + 1}
            </span>
          </div>
        ))}
      </div>

      <Card className="bg-transparent border-white/[0.08]">
        <CardContent className="p-8 space-y-6 min-h-[320px]">
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">{t(`onboarding.steps.${stepKey}.title`)}</h2>

          {stepKey === 'welcome' && (
            <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
              <p>{t('onboarding.steps.welcome.p1')}</p>
              <p>{t('onboarding.steps.welcome.p2')}</p>
              <ul className="text-xs text-[var(--text-faint)] space-y-1 pl-4 list-disc">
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
                <Label>{t('onboarding.steps.workspace.label')}</Label>
                <Input value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} placeholder={t('onboarding.steps.workspace.placeholder')} className="bg-transparent border-white/[0.08] text-base h-11" />
              </div>
              <p className="text-xs text-[var(--text-faint)]">
                {t('onboarding.steps.workspace.helpPre')}{' '}
                <strong>{t('onboarding.steps.workspace.helpLink')}</strong>
                {t('onboarding.steps.workspace.helpPost')}
              </p>
            </div>
          )}

          {stepKey === 'blueprint' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>{t('onboarding.steps.blueprint.roleTitleLabel')}</Label>
                <Input value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} placeholder={t('onboarding.steps.blueprint.roleTitlePlaceholder')} className="bg-transparent border-white/[0.08]" />
              </div>
              <div className="space-y-2">
                <Label>
                  {t('onboarding.steps.blueprint.jobFamilyLabel')}{' '}
                  <span className="text-[var(--text-faint)] font-normal">{t('onboarding.steps.blueprint.jobFamilyOptional')}</span>
                </Label>
                <Input value={roleFamily} onChange={(e) => setRoleFamily(e.target.value)} placeholder={t('onboarding.steps.blueprint.jobFamilyPlaceholder')} className="bg-transparent border-white/[0.08]" />
              </div>
              <p className="text-xs text-[var(--text-faint)]">
                {t('onboarding.steps.blueprint.helpPre')}{' '}
                <strong>{t('onboarding.steps.blueprint.helpLink')}</strong>
                {t('onboarding.steps.blueprint.helpPost')}
              </p>
            </div>
          )}

          {stepKey === 'next' && (
            <div className="space-y-5 text-sm text-[var(--text-secondary)] leading-relaxed">
              {blueprintCreated && (
                <div className="bg-emerald-400/[0.05] border border-emerald-400/20 rounded-lg p-3 text-xs">
                  <strong className="text-emerald-400">✓ {t('onboarding.steps.next.blueprintCreatedPre')}</strong>{' '}
                  {t('onboarding.steps.next.blueprintCreatedRolePrefix')} {blueprintCreated.role_title || roleTitle}.{' '}
                  {t('onboarding.steps.next.blueprintCreatedSuffix')}
                </div>
              )}

              <p>{t('onboarding.steps.next.intro')}</p>

              <ol className="space-y-3 text-sm">
                <li>
                  <strong className="text-[var(--text-primary)]">{t('onboarding.steps.next.step1Title')}</strong>{' '}
                  {t('onboarding.steps.next.step1Body')}
                </li>
                <li>
                  <strong className="text-[var(--text-primary)]">{t('onboarding.steps.next.step2Title')}</strong>{' '}
                  {t('onboarding.steps.next.step2Body')}
                </li>
                <li>
                  <strong className="text-[var(--text-primary)]">{t('onboarding.steps.next.step3Title')}</strong>{' '}
                  {t('onboarding.steps.next.step3Body')}
                </li>
              </ol>
            </div>
          )}

          {stepKey === 'done' && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-emerald-400/15 border border-emerald-400/40 text-emerald-400 flex items-center justify-center text-lg">✓</span>
                <p className="text-sm text-[var(--text-secondary)]">{t('onboarding.steps.done.summary')}</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Link to="/admin/blueprints" className="glass-card p-5 group hover-float">
                  <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-teal-400 transition-colors">{t('onboarding.steps.done.refineTitle')} →</p>
                  <p className="text-xs text-[var(--text-faint)] mt-1">{t('onboarding.steps.done.refineBody')}</p>
                </Link>
                <Link to="/admin/users" className="glass-card p-5 group hover-float">
                  <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-teal-400 transition-colors">{t('onboarding.steps.done.inviteTitle')} →</p>
                  <p className="text-xs text-[var(--text-faint)] mt-1">{t('onboarding.steps.done.inviteBody')}</p>
                </Link>
                <Link to="/admin/sessions" className="glass-card p-5 group hover-float">
                  <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-teal-400 transition-colors">{t('onboarding.steps.done.assignTitle')} →</p>
                  <p className="text-xs text-[var(--text-faint)] mt-1">{t('onboarding.steps.done.assignBody')}</p>
                </Link>
                <Link to="/help" className="glass-card p-5 group hover-float">
                  <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-teal-400 transition-colors">{t('onboarding.steps.done.glossaryTitle')} →</p>
                  <p className="text-xs text-[var(--text-faint)] mt-1">{t('onboarding.steps.done.glossaryBody')}</p>
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {error && <p className="text-xs text-rose-400">{error}</p>}

      {stepKey !== 'done' && (
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0 || submitting}>← {t('onboarding.back')}</Button>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="text-xs text-[var(--text-faint)] hover:text-[var(--text-secondary)] tracking-wider"
            >
              {t('onboarding.skipForNow')}
            </button>
            {stepKey === 'next' ? (
              <Button onClick={() => setI(i + 1)} className="bg-teal-400 text-black hover:bg-teal-300">{t('onboarding.finish')} →</Button>
            ) : (
              <Button onClick={goNext} disabled={!canNext || submitting} className="bg-teal-400 text-black hover:bg-teal-300">
                {submitting ? t('onboarding.creating') : stepKey === 'blueprint' ? `${t('onboarding.createBlueprintCta')} →` : `${t('onboarding.next')} →`}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
