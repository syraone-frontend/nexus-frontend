import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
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
const CONTEXT_FLAG_KEYS = [
  { key: 'regulated', i18nKey: 'regulatedShort' },
  { key: 'innovation_heavy', i18nKey: 'innovationHeavyShort' },
  { key: 'high_stakes', i18nKey: 'highStakesShort' },
  { key: 'customer_facing', i18nKey: 'customerFacingShort' },
];

function joinList(val) {
  return Array.isArray(val) ? val.join('\n') : (val || '');
}
function splitList(text) {
  return text.split('\n').map((s) => s.trim()).filter(Boolean);
}

/** critical_tasks may be structured {name, importance} objects (from intake) or
 *  legacy plain strings. Normalise to {name, importance} for editing. */
function normalizeTasks(val) {
  if (!Array.isArray(val)) return [];
  return val
    .map((t) =>
      t && typeof t === 'object'
        ? { name: String(t.name ?? '').trim(), importance: Number(t.importance) || 3 }
        : { name: String(t ?? '').trim(), importance: 3 }
    )
    .filter((t) => t.name);
}

/**
 * Validate the quick-edit form. Pure function so it's trivial to test.
 * Returns the first translation key that fails, or null if valid.
 */
function validateQuickEdit(form) {
  if (!form.role_title.trim()) return 'admin:blueprint.quickEdit.validation.roleTitleRequired';
  if (!form.role_level)        return 'admin:blueprint.quickEdit.validation.roleLevelRequired';
  if (!form.job_family)        return 'admin:blueprint.quickEdit.validation.jobFamilyRequired';
  return null;
}

export default function QuickBlueprintEdit() {
  const { t } = useTranslation(['admin']);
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
    critical_tasks: [],
    context_flags: { regulated: false, innovation_heavy: false, high_stakes: false, customer_facing: false },
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await api.get(`/blueprints/${blueprintId}`);
        if (cancelled) return;
        const bp = res.data;
        setForm({
          role_title: bp.role_title || '',
          role_level: bp.role_level || '',
          job_family: bp.job_family || '',
          critical_outcomes: joinList(bp.critical_outcomes),
          critical_tasks: normalizeTasks(bp.critical_tasks),
          context_flags: {
            regulated: !!bp.context_flags?.regulated,
            innovation_heavy: !!bp.context_flags?.innovation_heavy,
            high_stakes: !!bp.context_flags?.high_stakes,
            customer_facing: !!bp.context_flags?.customer_facing,
          },
        });
      } catch (err) {
        toast.error(
          err.response?.data?.detail || t('admin:blueprint.quickEdit.toast.loadFailed'),
          { title: t('admin:blueprint.quickEdit.toast.loadFailedTitle') }
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [blueprintId, t]);

  const handleField = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const handleFlag = (k, v) =>
    setForm((p) => ({ ...p, context_flags: { ...p.context_flags, [k]: v } }));
  const addTask = () =>
    setForm((p) => ({ ...p, critical_tasks: [...p.critical_tasks, { name: '', importance: 3 }] }));
  const updateTask = (i, patch) =>
    setForm((p) => ({
      ...p,
      critical_tasks: p.critical_tasks.map((t, idx) => (idx === i ? { ...t, ...patch } : t)),
    }));
  const removeTask = (i) =>
    setForm((p) => ({ ...p, critical_tasks: p.critical_tasks.filter((_, idx) => idx !== i) }));

  const handleSave = async () => {
    const validationKey = validateQuickEdit(form);
    if (validationKey) { toast.warning(t(validationKey)); return; }
    setSaving(true);
    try {
      await api.put(`/blueprints/${blueprintId}`, {
        role_title: form.role_title.trim(),
        role_level: form.role_level,
        job_family: form.job_family,
        critical_outcomes: splitList(form.critical_outcomes),
        critical_tasks: form.critical_tasks
          .map((t) => ({ name: t.name.trim(), importance: t.importance }))
          .filter((t) => t.name),
        context_flags: form.context_flags,
      });
      toast.success(t('admin:blueprint.quickEdit.toast.saved'));
    } catch (err) {
      const detail = err.response?.data?.detail;
      const fallback = t('admin:blueprint.quickEdit.toast.saveFailed');
      const msg = Array.isArray(detail)
        ? detail.map((d) => d.msg || JSON.stringify(d)).join('; ')
        : (detail || err.message || fallback);
      toast.error(msg, { title: t('admin:blueprint.quickEdit.toast.saveFailedTitle') });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-[var(--text-muted)]">{t('admin:blueprint.quickEdit.loading')}</div>;
  }

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4">
        <PageHeader
          title={t('admin:blueprint.quickEdit.pageTitle')}
          subtitle={t('admin:blueprint.quickEdit.pageSubtitle')}
          glowColor="cyan"
        />
        <button
          onClick={() => navigate(`/admin/blueprints/${blueprintId}/advanced`)}
          className="text-xs text-[var(--text-faint)] hover:text-[var(--text-primary)] underline underline-offset-4 shrink-0 mt-2"
        >
          {t('admin:blueprint.quickEdit.switchToAdvanced')}
        </button>
      </div>

      <Card className="bg-[var(--surface-raised)] border-[var(--divider)]">
        <CardHeader>
          <CardTitle>{t('admin:blueprint.quickEdit.sections.roleBasics')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="role_title">{t('admin:blueprint.quickEdit.roleTitleLabel')}</Label>
            <Input
              id="role_title"
              value={form.role_title}
              onChange={(e) => handleField('role_title', e.target.value)}
              placeholder={t('admin:blueprint.quickEdit.roleTitlePlaceholder')}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>{t('admin:blueprint.quickEdit.jobFamilyLabel')}</Label>
              <select
                value={form.job_family}
                onChange={(e) => handleField('job_family', e.target.value)}
                className="w-full px-3 py-2 rounded bg-[var(--surface-base)] border border-[var(--divider-strong)] text-sm text-[var(--text-primary)] outline-none focus:border-cyan-400/50"
              >
                <option value="">{t('admin:blueprint.quickEdit.selectPlaceholder')}</option>
                {JOB_FAMILIES.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div>
              <Label>{t('admin:blueprint.quickEdit.roleLevelLabel')}</Label>
              <select
                value={form.role_level}
                onChange={(e) => handleField('role_level', e.target.value)}
                className="w-full px-3 py-2 rounded bg-[var(--surface-base)] border border-[var(--divider-strong)] text-sm text-[var(--text-primary)] outline-none focus:border-cyan-400/50"
              >
                <option value="">{t('admin:blueprint.quickEdit.selectPlaceholder')}</option>
                {ROLE_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-[var(--surface-raised)] border-[var(--divider)]">
        <CardHeader>
          <CardTitle>{t('admin:blueprint.quickEdit.sections.whatMatters')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>{t('admin:blueprint.quickEdit.criticalOutcomesLabel')}</Label>
            <textarea
              rows={4}
              value={form.critical_outcomes}
              onChange={(e) => handleField('critical_outcomes', e.target.value)}
              placeholder={t('admin:blueprint.quickEdit.criticalOutcomesPlaceholder')}
              className="w-full px-3 py-2 rounded bg-[var(--surface-base)] border border-[var(--divider-strong)] text-sm text-[var(--text-primary)] outline-none focus:border-cyan-400/50"
            />
          </div>
          <div>
            <Label>{t('admin:blueprint.quickEdit.criticalTasksLabel')}</Label>
            <div className="space-y-2">
              {form.critical_tasks.length === 0 && (
                <p className="text-sm text-[var(--text-faint)]">
                  {t('admin:blueprint.quickEdit.noTasks')}
                </p>
              )}
              {form.critical_tasks.map((task, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={task.name}
                    onChange={(e) => updateTask(i, { name: e.target.value })}
                    placeholder={t('admin:blueprint.quickEdit.taskNamePlaceholder')}
                    className="flex-1 px-3 py-2 rounded bg-[var(--surface-base)] border border-[var(--divider-strong)] text-sm text-[var(--text-primary)] outline-none focus:border-cyan-400/50"
                  />
                  <select
                    value={task.importance}
                    onChange={(e) => updateTask(i, { importance: Number(e.target.value) })}
                    aria-label={t('admin:blueprint.quickEdit.taskImportanceLabel')}
                    className="px-2 py-2 rounded bg-[var(--surface-base)] border border-[var(--divider-strong)] text-sm text-[var(--text-primary)] outline-none focus:border-cyan-400/50"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>{'★'.repeat(n)}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => removeTask(i)}
                    aria-label={t('admin:blueprint.quickEdit.removeTask')}
                    className="px-2 py-2 text-[var(--text-faint)] hover:text-red-400"
                  >
                    {'✕'}
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={addTask}
                className="text-sm text-cyan-300 hover:text-cyan-200"
              >
                + {t('admin:blueprint.quickEdit.addTask')}
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-[var(--surface-raised)] border-[var(--divider)]">
        <CardHeader>
          <CardTitle>{t('admin:blueprint.quickEdit.sections.contextFlags')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3">
            {CONTEXT_FLAG_KEYS.map((f) => (
              <label key={f.key} className="flex items-center gap-3 p-3 rounded border border-[var(--divider)] cursor-pointer hover:bg-[var(--surface-base)]">
                <input
                  type="checkbox"
                  checked={!!form.context_flags[f.key]}
                  onChange={(e) => handleFlag(f.key, e.target.checked)}
                />
                <span className="text-sm text-[var(--text-primary)]">
                  {t(`admin:blueprint.common.flag.${f.i18nKey}`)}
                </span>
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3 pt-2">
        <Button variant="outline" onClick={() => navigate(-1)}>
          {t('admin:blueprint.common.cancel')}
        </Button>
        <Button
          onClick={handleSave}
          disabled={saving}
          className="bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/30"
        >
          {saving ? t('admin:blueprint.quickEdit.saving') : t('admin:blueprint.quickEdit.saveChanges')}
        </Button>
      </div>
    </div>
  );
}
