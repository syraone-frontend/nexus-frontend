// Onboarding Wizard — honest first-time admin flow
// Only does work the backend actually supports atomically. Steps that
// require out-of-band actions (inviting reviewers, assigning candidate
// sessions) are surfaced as "next steps" instead of pretended-to-be-done.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '@/services/api';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const STEPS = [
  { key: 'welcome',   title: 'Welcome to NEXUS',           lead: 'A 3-step walkthrough to anchor your workspace in the platform.' },
  { key: 'workspace', title: '1 · Name your workspace',    lead: 'This is cosmetic — it appears in headers, not as a tenant ID.' },
  { key: 'blueprint', title: '2 · Your first blueprint',   lead: 'Blueprints are the role specs we score candidates against. Create one now; refine it later.' },
  { key: 'next',      title: '3 · What happens next',      lead: 'How to bring in reviewers, candidates, and start scoring.' },
  { key: 'done',      title: 'You’re set',                 lead: 'Workspace ready. Here’s where to go.' },
];

const WORKSPACE_KEY = 'nx-workspace-name';

export default function OnboardingWizard() {
  const navigate = useNavigate();
  const [i, setI] = useState(0);
  const step = STEPS[i];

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
      setError(typeof detail === 'string' ? detail : 'Could not create blueprint. Check your permissions and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  const canNext =
    step.key === 'welcome' ? true :
    step.key === 'workspace' ? !!workspaceName.trim() :
    step.key === 'blueprint' ? !!roleTitle.trim() :
    true;

  function goNext() {
    if (step.key === 'blueprint') {
      createBlueprint();
      return;
    }
    if (step.key === 'workspace') {
      localStorage.setItem(WORKSPACE_KEY, workspaceName.trim());
    }
    setI(i + 1);
  }

  return (
    <div className="space-y-8 max-w-3xl">
      <PageHeader title="Getting started" subtitle={step.lead} />

      {/* progress bar */}
      <div className="flex items-center gap-2">
        {STEPS.slice(0, -1).map((s, idx) => (
          <div key={s.key} className="flex-1 flex items-center gap-2">
            <div className={`flex-1 h-[3px] rounded-full transition-colors ${idx <= i ? 'bg-teal-400' : 'bg-white/10'}`} />
            <span className={`text-[10px] font-mono tracking-widest ${idx === i ? 'text-teal-400' : idx < i ? 'text-emerald-400' : 'text-[var(--text-faint)]'}`}>
              {idx < i ? '✓' : idx + 1}
            </span>
          </div>
        ))}
      </div>

      <Card className="bg-transparent border-white/[0.08]">
        <CardContent className="p-8 space-y-6 min-h-[320px]">
          <h2 className="text-2xl font-semibold text-[var(--text-primary)]">{step.title}</h2>

          {step.key === 'welcome' && (
            <div className="space-y-4 text-sm text-[var(--text-secondary)] leading-relaxed">
              <p>NEXUS turns role descriptions + calibrated item banks into evidence-based selection decisions. This wizard gets your workspace anchored in about 3 minutes.</p>
              <p>You’ll need: a workspace name and the job title of the role you hire for most. Everything else — reviewers, candidates, session assignment — happens from the main sidebar after this wizard.</p>
              <ul className="text-xs text-[var(--text-faint)] space-y-1 pl-4 list-disc">
                <li>Your workspace name is cosmetic; data stays in your tenant.</li>
                <li>Reports are suppressed until blueprint quality passes the release gate.</li>
                <li>You can skip or rerun this wizard any time from <strong>Reference → Help Center</strong>.</li>
              </ul>
            </div>
          )}

          {step.key === 'workspace' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Workspace name</Label>
                <Input value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} placeholder="e.g. Acme Talent Ops" className="bg-transparent border-white/[0.08] text-base h-11" />
              </div>
              <p className="text-xs text-[var(--text-faint)]">Appears in report headers and the browser tab. You can change it later from <strong>Settings</strong>.</p>
            </div>
          )}

          {step.key === 'blueprint' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Role title</Label>
                <Input value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} placeholder="e.g. Senior Product Manager" className="bg-transparent border-white/[0.08]" />
              </div>
              <div className="space-y-2">
                <Label>Job family <span className="text-[var(--text-faint)] font-normal">(optional)</span></Label>
                <Input value={roleFamily} onChange={(e) => setRoleFamily(e.target.value)} placeholder="e.g. Product" className="bg-transparent border-white/[0.08]" />
              </div>
              <p className="text-xs text-[var(--text-faint)]">
                We’ll create a starter blueprint with reasonable defaults. Refine dimension weights and target profile after this wizard from <strong>Advanced → Blueprints</strong>.
              </p>
            </div>
          )}

          {step.key === 'next' && (
            <div className="space-y-5 text-sm text-[var(--text-secondary)] leading-relaxed">
              {blueprintCreated && (
                <div className="bg-emerald-400/[0.05] border border-emerald-400/20 rounded-lg p-3 text-xs">
                  <strong className="text-emerald-400">✓ Blueprint created.</strong> Role: {blueprintCreated.role_title || roleTitle}. It’s in <em>draft</em> status — refine and submit for reviewer endorsement from <strong>Advanced → Blueprints</strong>.
                </div>
              )}

              <p>A real run from here needs three more moves — each one is its own tool in the sidebar:</p>

              <ol className="space-y-3 text-sm">
                <li>
                  <strong className="text-[var(--text-primary)]">Invite 2+ reviewers.</strong>{' '}
                  From <strong>Advanced → Users</strong>. Blueprint quality includes a reviewer-agreement term; sessions can’t be used for selection decisions until ≥2 reviewers have endorsed the blueprint.
                </li>
                <li>
                  <strong className="text-[var(--text-primary)]">Refine the blueprint.</strong>{' '}
                  From <strong>Advanced → Blueprints → {blueprintCreated?.role_title || 'your new blueprint'}</strong>. Set dimension weights and the target profile. Submit for reviewer endorsement when ready.
                </li>
                <li>
                  <strong className="text-[var(--text-primary)]">Send the first assessment.</strong>{' '}
                  From <strong>Sessions → Assign</strong>. Pick the candidate email + form, and they’ll receive a magic-link to take the assessment (takes ~25 min). The scored report appears as soon as QC clears.
                </li>
              </ol>
            </div>
          )}

          {step.key === 'done' && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-emerald-400/15 border border-emerald-400/40 text-emerald-400 flex items-center justify-center text-lg">✓</span>
                <p className="text-sm text-[var(--text-secondary)]">Workspace anchored. Blueprint created.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Link to="/admin/blueprints" className="glass-card p-5 group hover-float">
                  <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-teal-400 transition-colors">Refine blueprint →</p>
                  <p className="text-xs text-[var(--text-faint)] mt-1">Set dimension weights + target profile.</p>
                </Link>
                <Link to="/admin/users" className="glass-card p-5 group hover-float">
                  <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-teal-400 transition-colors">Invite reviewers →</p>
                  <p className="text-xs text-[var(--text-faint)] mt-1">Need ≥2 endorsements to unblock selection use.</p>
                </Link>
                <Link to="/admin/sessions" className="glass-card p-5 group hover-float">
                  <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-teal-400 transition-colors">Assign sessions →</p>
                  <p className="text-xs text-[var(--text-faint)] mt-1">Send the first assessment link.</p>
                </Link>
                <Link to="/help" className="glass-card p-5 group hover-float">
                  <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-teal-400 transition-colors">Glossary →</p>
                  <p className="text-xs text-[var(--text-faint)] mt-1">What every dimension and score means.</p>
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {error && <p className="text-xs text-rose-400">{error}</p>}

      {step.key !== 'done' && (
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0 || submitting}>← Back</Button>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="text-xs text-[var(--text-faint)] hover:text-[var(--text-secondary)] tracking-wider"
            >
              Skip for now
            </button>
            {step.key === 'next' ? (
              <Button onClick={() => setI(i + 1)} className="bg-teal-400 text-black hover:bg-teal-300">Finish →</Button>
            ) : (
              <Button onClick={goNext} disabled={!canNext || submitting} className="bg-teal-400 text-black hover:bg-teal-300">
                {submitting ? 'Creating…' : step.key === 'blueprint' ? 'Create blueprint →' : 'Next →'}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
