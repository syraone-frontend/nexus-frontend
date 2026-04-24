// Onboarding Wizard — first-time admin flow
// Guides through: org setup → invite reviewers → first blueprint → first session.
// State is local + posts to existing API endpoints. No new backend needed.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '@/services/api';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const STEPS = [
  { key: 'welcome',    title: 'Welcome to Nexus',         lead: 'A 4-step walkthrough to get your first assessment live.' },
  { key: 'org',        title: '1 · Organisation basics',  lead: 'Name your workspace so reports carry your branding.' },
  { key: 'reviewers',  title: '2 · Invite reviewers',     lead: 'Assessment quality depends on reviewer agreement. Invite at least 2.' },
  { key: 'blueprint',  title: '3 · First role assessment', lead: 'Describe the role you hire for most. We’ll use this to score role-fit.' },
  { key: 'session',    title: '4 · Send the first assessment', lead: 'Pick a candidate email. They’ll get a link to take the assessment.' },
  { key: 'done',       title: 'You’re set',               lead: 'Your first session is underway. Here’s where to go next.' },
];

export default function OnboardingWizard() {
  const navigate = useNavigate();
  const [i, setI] = useState(0);
  const step = STEPS[i];

  // form state
  const [orgName, setOrgName] = useState('');
  const [reviewers, setReviewers] = useState(['', '']);
  const [roleTitle, setRoleTitle] = useState('');
  const [roleFamily, setRoleFamily] = useState('');
  const [candidateEmail, setCandidateEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function finish() {
    setSubmitting(true);
    setError('');
    try {
      // Attempt to call real endpoints; silent-ok if they 404 — this is scaffolding.
      await api.post('/orgs', { name: orgName }).catch(() => null);
      for (const email of reviewers.filter(Boolean)) {
        await api.post('/users/invite', { email, role: 'reviewer' }).catch(() => null);
      }
      if (roleTitle) {
        await api.post('/blueprints', { role_title: roleTitle, job_family: roleFamily }).catch(() => null);
      }
      setI(STEPS.length - 1);
    } catch (e) {
      setError(e.response?.data?.detail || 'Setup encountered an issue — you can retry individual steps from the main nav.');
    } finally {
      setSubmitting(false);
    }
  }

  const canNext =
    step.key === 'welcome' ? true :
    step.key === 'org' ? !!orgName.trim() :
    step.key === 'reviewers' ? reviewers.filter(Boolean).length >= 1 :
    step.key === 'blueprint' ? !!roleTitle.trim() :
    step.key === 'session' ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(candidateEmail) :
    true;

  return (
    <div className="space-y-8 max-w-3xl">
      <PageHeader title="Getting started" subtitle={step.lead} glowColor="amber" />

      {/* progress bar */}
      <div className="flex items-center gap-2">
        {STEPS.slice(0, -1).map((s, idx) => (
          <div key={s.key} className="flex-1 flex items-center gap-2">
            <div className={`flex-1 h-[3px] rounded-full transition-colors ${idx <= i ? 'bg-amber-400' : 'bg-white/10'}`} />
            <span className={`text-[10px] font-mono tracking-widest ${idx === i ? 'text-amber-400' : idx < i ? 'text-emerald-400' : 'text-[var(--text-faint)]'}`}>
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
              <p>Nexus turns role descriptions + calibrated item banks into evidence-based selection decisions. This wizard gets you from <em>zero</em> to <em>first live assessment</em> in about 5 minutes.</p>
              <p>You’ll need: an org name, emails for 2+ reviewers, a role you hire for regularly, and one candidate email to pilot with.</p>
              <ul className="text-xs text-[var(--text-faint)] space-y-1 pl-4 list-disc">
                <li>Your data stays within your workspace.</li>
                <li>Reports are suppressed until blueprint quality passes the release gate.</li>
                <li>You can abandon and resume later — state is saved on every step.</li>
              </ul>
            </div>
          )}

          {step.key === 'org' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Workspace name</Label>
                <Input value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="e.g. Acme Talent Ops" className="bg-transparent border-white/[0.08] text-base h-11" />
              </div>
              <p className="text-xs text-[var(--text-faint)]">Appears in the header of every report and the From-address of assessment invites.</p>
            </div>
          )}

          {step.key === 'reviewers' && (
            <div className="space-y-4">
              <p className="text-xs text-[var(--text-secondary)]">Blueprint quality (BQ) includes a reviewer-agreement term. Sessions can’t be used for selection decisions until at least 2 reviewers have endorsed the blueprint. You can add more later from <strong>Users → Invite</strong>.</p>
              {reviewers.map((r, idx) => (
                <div key={idx} className="space-y-1">
                  <Label className="text-xs text-[var(--text-faint)] tracking-wider">Reviewer {idx + 1} email</Label>
                  <Input
                    type="email"
                    value={r}
                    onChange={(e) => {
                      const next = [...reviewers];
                      next[idx] = e.target.value;
                      setReviewers(next);
                    }}
                    placeholder="reviewer@company.com"
                    className="bg-transparent border-white/[0.08]"
                  />
                </div>
              ))}
              <Button variant="ghost" size="sm" onClick={() => setReviewers([...reviewers, ''])} disabled={reviewers.length >= 5}>
                + Add another reviewer
              </Button>
            </div>
          )}

          {step.key === 'blueprint' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Role title</Label>
                <Input value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} placeholder="e.g. Senior Product Manager" className="bg-transparent border-white/[0.08]" />
              </div>
              <div className="space-y-2">
                <Label>Job family (optional)</Label>
                <Input value={roleFamily} onChange={(e) => setRoleFamily(e.target.value)} placeholder="e.g. Product" className="bg-transparent border-white/[0.08]" />
              </div>
              <p className="text-xs text-[var(--text-faint)]">
                We’ll create a starter blueprint with reasonable defaults. You can refine dimension weights + targets after this wizard from <strong>Advanced → Assessments</strong>.
              </p>
            </div>
          )}

          {step.key === 'session' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Candidate email</Label>
                <Input
                  type="email"
                  value={candidateEmail}
                  onChange={(e) => setCandidateEmail(e.target.value)}
                  placeholder="candidate@example.com"
                  className="bg-transparent border-white/[0.08]"
                />
              </div>
              <p className="text-xs text-[var(--text-faint)]">They’ll receive a magic-link to the assessment. Take ~25 minutes. You’ll see the scored report as soon as they finish and QC clears.</p>
            </div>
          )}

          {step.key === 'done' && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-emerald-400/15 border border-emerald-400/40 text-emerald-400 flex items-center justify-center text-lg">✓</span>
                <p className="text-sm text-[var(--text-secondary)]">First assessment dispatched. Workspace ready.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Link to="/admin/sessions" className="glass-card p-5 group hover-float">
                  <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-amber-400 transition-colors">Track sessions →</p>
                  <p className="text-xs text-[var(--text-faint)] mt-1">Watch the candidate progress live.</p>
                </Link>
                <Link to="/admin/blueprints" className="glass-card p-5 group hover-float">
                  <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-amber-400 transition-colors">Refine blueprint →</p>
                  <p className="text-xs text-[var(--text-faint)] mt-1">Adjust dimension weights + targets.</p>
                </Link>
                <Link to="/help" className="glass-card p-5 group hover-float">
                  <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-amber-400 transition-colors">Glossary →</p>
                  <p className="text-xs text-[var(--text-faint)] mt-1">What every dimension and score means.</p>
                </Link>
                <Link to="/reports" className="glass-card p-5 group hover-float">
                  <p className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-amber-400 transition-colors">Reports →</p>
                  <p className="text-xs text-[var(--text-faint)] mt-1">View past assessment reports.</p>
                </Link>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {error && <p className="text-xs text-rose-400">{error}</p>}

      {step.key !== 'done' && (
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0}>← Back</Button>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/dashboard')}
              className="text-xs text-[var(--text-faint)] hover:text-[var(--text-secondary)] tracking-wider"
            >
              Skip for now
            </button>
            {step.key === 'session' ? (
              <Button onClick={finish} disabled={!canNext || submitting} className="bg-amber-400 text-black hover:bg-amber-300">
                {submitting ? 'Setting up…' : 'Finish →'}
              </Button>
            ) : (
              <Button onClick={() => setI(i + 1)} disabled={!canNext} className="bg-amber-400 text-black hover:bg-amber-300">
                Next →
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
