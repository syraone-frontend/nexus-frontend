/**
 * ContextForm.jsx
 * 17-field context form for Domain 6 analysis.
 * Creates a Context via POST /contexts.
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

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
        <Label className="text-xs font-medium">{field.label}</Label>
        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          {value}
        </span>
      </div>
      <p className="text-[11px] text-muted-foreground">{field.desc}</p>
      <input
        type="range"
        min={1}
        max={5}
        step={1}
        value={value}
        onChange={(e) => onChange(field.key, parseInt(e.target.value, 10))}
        className="w-full accent-slate-700 dark:accent-slate-400"
      />
      <div className="flex justify-between text-[10px] text-muted-foreground">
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
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Context Form</h1>
        <p className="text-sm text-muted-foreground">
          Define the role context for Domain 6 (Contextual Performance) analysis.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          {success}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Identity section */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-sm">Role Identity</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="context_name">Context Name</Label>
              <Input
                id="context_name"
                placeholder="e.g. Senior Product Manager - Platform"
                value={form.context_name}
                onChange={(e) => handleChange('context_name', e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="session_id">Session ID (optional)</Label>
              <Input
                id="session_id"
                placeholder="UUID of assessment session"
                value={form.session_id}
                onChange={(e) => handleChange('session_id', e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job_family">Job Family</Label>
              <select
                id="job_family"
                value={form.job_family}
                onChange={(e) => handleChange('job_family', e.target.value)}
                className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {JOB_FAMILIES.map((jf) => (
                  <option key={jf} value={jf}>{jf}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job_level">Job Level</Label>
              <select
                id="job_level"
                value={form.job_level}
                onChange={(e) => handleChange('job_level', e.target.value)}
                className="flex h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {JOB_LEVELS.map((jl) => (
                  <option key={jl} value={jl}>{jl}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="leadership_scope">Leadership Scope (0-4)</Label>
              <Input
                id="leadership_scope"
                type="number"
                min={0}
                max={4}
                value={form.leadership_scope}
                onChange={(e) => handleChange('leadership_scope', parseInt(e.target.value, 10) || 0)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Context scales section */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-sm">Context Dimensions (1-5 Scale)</CardTitle>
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

        {/* Notes section */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-sm">Success Profile Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <textarea
              value={form.success_profile_notes}
              onChange={(e) => handleChange('success_profile_notes', e.target.value)}
              placeholder="Optional notes about what success looks like in this role..."
              rows={4}
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
          </CardContent>
        </Card>

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={loading || !form.context_name}>
            {loading ? 'Creating...' : 'Create Context'}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate('/dashboard')}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
