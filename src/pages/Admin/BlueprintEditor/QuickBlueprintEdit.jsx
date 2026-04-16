import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '@/services/api';
import { toast } from '@/store/toastStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import PageHeader from '@/components/common/PageHeader';

const JOB_FAMILIES = [
  'Strategy', 'Operations', 'Sales', 'Product', 'Engineering',
  'People', 'Finance', 'Risk', 'General Management', 'Other',
];
const ROLE_LEVELS = [
  'IC', 'Professional', 'Manager', 'Senior Manager', 'Director', 'Executive',
];
const CONTEXT_FLAGS = [
  { key: 'regulated', label: 'Regulated environment' },
  { key: 'innovation_heavy', label: 'Innovation heavy' },
  { key: 'high_stakes', label: 'High-stakes decisions' },
  { key: 'customer_facing', label: 'Customer facing' },
];

function joinList(val) {
  return Array.isArray(val) ? val.join('\n') : (val || '');
}
function splitList(text) {
  return text.split('\n').map((s) => s.trim()).filter(Boolean);
}

export default function QuickBlueprintEdit() {
  const params = useParams();
  const blueprintId = params.id || params.blueprintId;
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    role_title: '',
    role_level: '',
    job_family: '',
    critical_outcomes: '',
    critical_tasks: '',
    context_flags: { regulated: false, innovation_heavy: false, high_stakes: false, customer_facing: false },
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.get(`/blueprints/${blueprintId}`);
        if (cancelled) return;
        const bp = res.data;
        setForm({
          role_title: bp.role_title || '',
          role_level: bp.role_level || '',
          job_family: bp.job_family || '',
          critical_outcomes: joinList(bp.critical_outcomes),
          critical_tasks: joinList(bp.critical_tasks),
          context_flags: {
            regulated: !!bp.context_flags?.regulated,
            innovation_heavy: !!bp.context_flags?.innovation_heavy,
            high_stakes: !!bp.context_flags?.high_stakes,
            customer_facing: !!bp.context_flags?.customer_facing,
          },
        });
      } catch (err) {
        toast.error(err.response?.data?.detail || 'Failed to load blueprint', { title: 'Load failed' });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [blueprintId]);

  const handleField = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const handleFlag = (k, v) =>
    setForm((p) => ({ ...p, context_flags: { ...p.context_flags, [k]: v } }));

  const handleSave = async () => {
    if (!form.role_title.trim()) { toast.warning('Role title is required'); return; }
    if (!form.role_level)        { toast.warning('Role level is required'); return; }
    if (!form.job_family)        { toast.warning('Job family is required'); return; }
    setSaving(true);
    try {
      await api.put(`/blueprints/${blueprintId}`, {
        role_title: form.role_title.trim(),
        role_level: form.role_level,
        job_family: form.job_family,
        critical_outcomes: splitList(form.critical_outcomes),
        critical_tasks: splitList(form.critical_tasks),
        context_flags: form.context_flags,
      });
      toast.success('Blueprint saved');
    } catch (err) {
      const detail = err.response?.data?.detail;
      const msg = Array.isArray(detail) ? detail.map((d) => d.msg || JSON.stringify(d)).join('; ') : (detail || err.message || 'Save failed');
      toast.error(msg, { title: 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-[var(--text-muted)]">Loading blueprint…</div>;
  }

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4">
        <PageHeader title="Edit assessment" subtitle="Quick edit — single page. Changes save as a new version if the blueprint isn't a draft." glowColor="cyan" />
        <button
          onClick={() => navigate(`/admin/blueprints/${blueprintId}/advanced`)}
          className="text-xs text-[var(--text-faint)] hover:text-[var(--text-primary)] underline underline-offset-4 shrink-0 mt-2"
        >
          Switch to advanced editor
        </button>
      </div>

      <Card className="bg-[var(--surface-raised)] border-[var(--divider)]">
        <CardHeader>
          <CardTitle>Role basics</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="role_title">Role title</Label>
            <Input id="role_title" value={form.role_title} onChange={(e) => handleField('role_title', e.target.value)} placeholder="e.g., Senior Product Manager" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Job family</Label>
              <select
                value={form.job_family}
                onChange={(e) => handleField('job_family', e.target.value)}
                className="w-full px-3 py-2 rounded bg-[var(--surface-base)] border border-[var(--divider-strong)] text-sm text-[var(--text-primary)] outline-none focus:border-cyan-400/50"
              >
                <option value="">Select…</option>
                {JOB_FAMILIES.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div>
              <Label>Role level</Label>
              <select
                value={form.role_level}
                onChange={(e) => handleField('role_level', e.target.value)}
                className="w-full px-3 py-2 rounded bg-[var(--surface-base)] border border-[var(--divider-strong)] text-sm text-[var(--text-primary)] outline-none focus:border-cyan-400/50"
              >
                <option value="">Select…</option>
                {ROLE_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-[var(--surface-raised)] border-[var(--divider)]">
        <CardHeader>
          <CardTitle>What matters in this role</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Critical outcomes (one per line)</Label>
            <textarea
              rows={4}
              value={form.critical_outcomes}
              onChange={(e) => handleField('critical_outcomes', e.target.value)}
              placeholder="e.g., Ship quarterly launches on time&#10;Keep churn under 3%"
              className="w-full px-3 py-2 rounded bg-[var(--surface-base)] border border-[var(--divider-strong)] text-sm text-[var(--text-primary)] outline-none focus:border-cyan-400/50"
            />
          </div>
          <div>
            <Label>Critical tasks (one per line)</Label>
            <textarea
              rows={4}
              value={form.critical_tasks}
              onChange={(e) => handleField('critical_tasks', e.target.value)}
              placeholder="e.g., Prioritise roadmap&#10;Coach product leads"
              className="w-full px-3 py-2 rounded bg-[var(--surface-base)] border border-[var(--divider-strong)] text-sm text-[var(--text-primary)] outline-none focus:border-cyan-400/50"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="bg-[var(--surface-raised)] border-[var(--divider)]">
        <CardHeader>
          <CardTitle>Context flags</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3">
            {CONTEXT_FLAGS.map((f) => (
              <label key={f.key} className="flex items-center gap-3 p-3 rounded border border-[var(--divider)] cursor-pointer hover:bg-[var(--surface-base)]">
                <input
                  type="checkbox"
                  checked={!!form.context_flags[f.key]}
                  onChange={(e) => handleFlag(f.key, e.target.checked)}
                />
                <span className="text-sm text-[var(--text-primary)]">{f.label}</span>
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3 pt-2">
        <Button variant="outline" onClick={() => navigate(-1)}>Cancel</Button>
        <Button onClick={handleSave} disabled={saving} className="bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/30">
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
      </div>
    </div>
  );
}
