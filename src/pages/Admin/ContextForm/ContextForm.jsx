/**
 * ContextForm.jsx
 * 17-field context form for Domain 6 analysis.
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PageHeader from '@/components/common/PageHeader';
import { ManualOverrideBanner } from '@/components/ManualOverrideBanner';

const JOB_FAMILIES = [
  'Strategy', 'Operations', 'Sales', 'Product', 'Engineering',
  'People', 'Finance', 'Risk', 'General Management', 'Other',
];

const JOB_LEVELS = [
  'IC', 'Professional', 'Manager', 'Senior Manager', 'Director', 'Executive',
];

const SCALE_FIELDS = [
  { key: 'ambiguity_level', label: 'Ambiguity Level', desc: 'How ambiguous is the work environment?' },
  { key: 'decision_stakes', label: 'Decision Stakes', desc: 'How consequential are decisions?' },
  { key: 'time_pressure', label: 'Time Pressure', desc: 'How tight are deadlines?' },
  { key: 'regulatory_constraint', label: 'Regulatory Constraint', desc: 'How regulated is the environment?' },
  { key: 'autonomy_level', label: 'Autonomy Level', desc: 'How independently does the person operate?' },
  { key: 'stakeholder_complexity', label: 'Stakeholder Complexity', desc: 'How many stakeholders are involved?' },
  { key: 'interdependence_level', label: 'Interdependence Level', desc: 'How cross-functional is the work?' },
  { key: 'innovation_demand', label: 'Innovation Demand', desc: 'How much innovation is required?' },
  { key: 'execution_precision_demand', label: 'Execution Precision', desc: 'How precise must execution be?' },
  { key: 'customer_exposure', label: 'Customer Exposure', desc: 'How much customer interaction?' },
  { key: 'conflict_load', label: 'Conflict Load', desc: 'How much conflict is typical?' },
  { key: 'change_velocity', label: 'Change Velocity', desc: 'How fast does the environment change?' },
  { key: 'failure_cost', label: 'Failure Cost', desc: 'What is the cost of failure?' },
];

function ScaleInput({ field, value, onChange }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-medium text-[var(--text-muted)]">{field.label}</Label>
        <span className="rounded bg-transparent px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-cyan-400">
          {value}
        </span>
      </div>
      <p className="text-[11px] text-[var(--text-faint)]">{field.desc}</p>
      <input
        type="range"
        min={1}
        max={5}
        step={1}
        value={value}
        onChange={(e) => onChange(field.key, parseInt(e.target.value, 10))}
        className="w-full accent-cyan-400"
      />
      <div className="flex justify-between text-[10px] text-[var(--text-mute2)]">
        <span>1 Low</span>
        <span>3 Mid</span>
        <span>5 High</span>
      </div>
    </div>
  );
}

export default function ContextForm() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [form, setForm] = useState({
    context_name: '',
    session_id: '',
    job_family: 'General Management',
    job_level: 'Manager',
    leadership_scope: 1,
    ambiguity_level: 3,
    decision_stakes: 3,
    time_pressure: 3,
    regulatory_constraint: 3,
    autonomy_level: 3,
    stakeholder_complexity: 3,
    interdependence_level: 3,
    innovation_demand: 3,
    execution_precision_demand: 3,
    customer_exposure: 3,
    conflict_load: 3,
    change_velocity: 3,
    failure_cost: 3,
    success_profile_notes: '',
  });

  const handleChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    const payload = { ...form };
    if (!payload.session_id) delete payload.session_id;

    try {
      const res = await api.post('/contexts', payload);
      setSuccess(`Context created: ${res.data.id}`);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Failed to create context');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <ManualOverrideBanner engine="context" />
      <PageHeader title="Context Form" subtitle="Define the role context for Domain 6 (Contextual Performance) analysis." glowColor="emerald" />

      {error && (
        <div className="rounded-lg border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-400">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-emerald-400/20 bg-emerald-400/10 p-3 text-sm text-emerald-400">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="bg-transparent border-[var(--divider)]">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm text-[var(--text-primary)]">Role Identity</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="context_name" className="text-[var(--text-muted)]">Context Name</Label>
              <Input
                id="context_name"
                placeholder="e.g. Senior Product Manager - Platform"
                value={form.context_name}
                onChange={(e) => handleChange('context_name', e.target.value)}
                required
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="session_id" className="text-[var(--text-muted)]">Session ID (optional)</Label>
              <Input
                id="session_id"
                placeholder="UUID of assessment session"
                value={form.session_id}
                onChange={(e) => handleChange('session_id', e.target.value)}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job_family" className="text-[var(--text-muted)]">Job Family</Label>
              <select
                id="job_family"
                value={form.job_family}
                onChange={(e) => handleChange('job_family', e.target.value)}
                className="flex h-8 w-full rounded-lg border border-[var(--divider)] bg-transparent px-2.5 text-sm text-[var(--text-primary)] transition-colors focus-visible:border-cyan-400/50 focus-visible:outline-none"
              >
                {JOB_FAMILIES.map((jf) => (
                  <option key={jf} value={jf}>{jf}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job_level" className="text-[var(--text-muted)]">Job Level</Label>
              <select
                id="job_level"
                value={form.job_level}
                onChange={(e) => handleChange('job_level', e.target.value)}
                className="flex h-8 w-full rounded-lg border border-[var(--divider)] bg-transparent px-2.5 text-sm text-[var(--text-primary)] transition-colors focus-visible:border-cyan-400/50 focus-visible:outline-none"
              >
                {JOB_LEVELS.map((jl) => (
                  <option key={jl} value={jl}>{jl}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="leadership_scope" className="text-[var(--text-muted)]">Leadership Scope (0-4)</Label>
              <Input
                id="leadership_scope"
                type="number"
                min={0}
                max={4}
                value={form.leadership_scope}
                onChange={(e) => handleChange('leadership_scope', parseInt(e.target.value, 10) || 0)}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)]"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-transparent border-[var(--divider)]">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm text-[var(--text-primary)]">Context Dimensions (1-5 Scale)</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SCALE_FIELDS.map((field) => (
              <ScaleInput
                key={field.key}
                field={field}
                value={form[field.key]}
                onChange={handleChange}
              />
            ))}
          </CardContent>
        </Card>

        <Card className="bg-transparent border-[var(--divider)]">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm text-[var(--text-primary)]">Success Profile Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <textarea
              value={form.success_profile_notes}
              onChange={(e) => handleChange('success_profile_notes', e.target.value)}
              placeholder="Optional notes about what success looks like in this role..."
              rows={4}
              className="w-full rounded-lg border border-[var(--divider)] bg-transparent px-3 py-2 text-sm text-[var(--text-primary)] transition-colors focus-visible:border-cyan-400/50 focus-visible:outline-none placeholder:text-[var(--text-mute2)]"
            />
          </CardContent>
        </Card>

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={loading || !form.context_name} className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400">
            {loading ? 'Creating...' : 'Create Context'}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate('/dashboard')} className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent">
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
