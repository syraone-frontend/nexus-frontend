/**
 * ContextForm.jsx
 * 17-field context form for Domain 6 analysis.
 */

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import PageHeader from '@/components/common/PageHeader';
import { ManualOverrideBanner } from '@/components/ManualOverrideBanner';

// NOTE(i18n): Job family / level option values are submitted as enum strings
// to the backend; only the visible label is translated via
// `t('contextForm.jobFamily.*' / '.jobLevel.*')`. Keep `value` exactly as the
// backend enum literal — translation only changes what the admin sees.
const JOB_FAMILIES = [
  { value: 'Strategy', labelKey: 'contextForm.jobFamily.strategy' },
  { value: 'Operations', labelKey: 'contextForm.jobFamily.operations' },
  { value: 'Sales', labelKey: 'contextForm.jobFamily.sales' },
  { value: 'Product', labelKey: 'contextForm.jobFamily.product' },
  { value: 'Engineering', labelKey: 'contextForm.jobFamily.engineering' },
  { value: 'People', labelKey: 'contextForm.jobFamily.people' },
  { value: 'Finance', labelKey: 'contextForm.jobFamily.finance' },
  { value: 'Risk', labelKey: 'contextForm.jobFamily.risk' },
  { value: 'General Management', labelKey: 'contextForm.jobFamily.generalManagement' },
  { value: 'Other', labelKey: 'contextForm.jobFamily.other' },
];

const JOB_LEVELS = [
  { value: 'IC', labelKey: 'contextForm.jobLevel.ic' },
  { value: 'Professional', labelKey: 'contextForm.jobLevel.professional' },
  { value: 'Manager', labelKey: 'contextForm.jobLevel.manager' },
  { value: 'Senior Manager', labelKey: 'contextForm.jobLevel.seniorManager' },
  { value: 'Director', labelKey: 'contextForm.jobLevel.director' },
  { value: 'Executive', labelKey: 'contextForm.jobLevel.executive' },
];

const SCALE_FIELD_KEYS = [
  'ambiguity_level',
  'decision_stakes',
  'time_pressure',
  'regulatory_constraint',
  'autonomy_level',
  'stakeholder_complexity',
  'interdependence_level',
  'innovation_demand',
  'execution_precision_demand',
  'customer_exposure',
  'conflict_load',
  'change_velocity',
  'failure_cost',
];

function ScaleInput({ fieldKey, value, onChange, t }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-medium text-[var(--text-muted)]">
          {t(`contextForm.scaleFields.${fieldKey}.label`)}
        </Label>
        <span className="rounded bg-transparent px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-cyan-400">
          {value}
        </span>
      </div>
      <p className="text-[11px] text-[var(--text-faint)]">
        {t(`contextForm.scaleFields.${fieldKey}.desc`)}
      </p>
      <input
        type="range"
        min={1}
        max={5}
        step={1}
        value={value}
        onChange={(e) => onChange(fieldKey, parseInt(e.target.value, 10))}
        className="w-full accent-cyan-400"
      />
      <div className="flex justify-between text-[10px] text-[var(--text-mute2)]">
        <span>{t('contextForm.scale.low')}</span>
        <span>{t('contextForm.scale.mid')}</span>
        <span>{t('contextForm.scale.high')}</span>
      </div>
    </div>
  );
}

export default function ContextForm() {
  const { t } = useTranslation('admin');
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Hold the created id, not the rendered sentence — a translated string frozen
  // into state cannot follow a later language change.
  const [successId, setSuccessId] = useState(null);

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
    setSuccessId(null);

    const payload = { ...form };
    if (!payload.session_id) delete payload.session_id;

    try {
      const res = await api.post('/contexts', payload);
      setSuccessId(res.data.id);
    } catch (err) {
      setError(translateError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <ManualOverrideBanner engine="context" />
      <PageHeader title={t('contextForm.title')} subtitle={t('contextForm.subtitle')} glowColor="emerald" />

      {error && (
        <div className="rounded-lg border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-400">
          {error}
        </div>
      )}
      {successId && (
        <div className="rounded-lg border border-emerald-400/20 bg-emerald-400/10 p-3 text-sm text-emerald-400">
          {t('contextForm.result.success', { id: successId })}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="bg-transparent border-[var(--divider)]">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm text-[var(--text-primary)]">{t('contextForm.sections.roleIdentity')}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="context_name" className="text-[var(--text-muted)]">{t('contextForm.fields.contextNameLabel')}</Label>
              <Input
                id="context_name"
                placeholder={t('contextForm.fields.contextNamePlaceholder')}
                value={form.context_name}
                onChange={(e) => handleChange('context_name', e.target.value)}
                required
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="session_id" className="text-[var(--text-muted)]">{t('contextForm.fields.sessionIdLabel')}</Label>
              <Input
                id="session_id"
                placeholder={t('contextForm.fields.sessionIdPlaceholder')}
                value={form.session_id}
                onChange={(e) => handleChange('session_id', e.target.value)}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job_family" className="text-[var(--text-muted)]">{t('contextForm.fields.jobFamilyLabel')}</Label>
              <select
                id="job_family"
                value={form.job_family}
                onChange={(e) => handleChange('job_family', e.target.value)}
                className="flex h-8 w-full rounded-lg border border-[var(--divider)] bg-transparent px-2.5 text-sm text-[var(--text-primary)] transition-colors focus-visible:border-cyan-400/50 focus-visible:outline-none"
              >
                {JOB_FAMILIES.map((jf) => (
                  <option key={jf.value} value={jf.value}>{t(jf.labelKey)}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job_level" className="text-[var(--text-muted)]">{t('contextForm.fields.jobLevelLabel')}</Label>
              <select
                id="job_level"
                value={form.job_level}
                onChange={(e) => handleChange('job_level', e.target.value)}
                className="flex h-8 w-full rounded-lg border border-[var(--divider)] bg-transparent px-2.5 text-sm text-[var(--text-primary)] transition-colors focus-visible:border-cyan-400/50 focus-visible:outline-none"
              >
                {JOB_LEVELS.map((jl) => (
                  <option key={jl.value} value={jl.value}>{t(jl.labelKey)}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="leadership_scope" className="text-[var(--text-muted)]">{t('contextForm.fields.leadershipScopeLabel')}</Label>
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
            <CardTitle className="text-sm text-[var(--text-primary)]">{t('contextForm.sections.contextDimensions')}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SCALE_FIELD_KEYS.map((key) => (
              <ScaleInput
                key={key}
                fieldKey={key}
                value={form[key]}
                onChange={handleChange}
                t={t}
              />
            ))}
          </CardContent>
        </Card>

        <Card className="bg-transparent border-[var(--divider)]">
          <CardHeader className="pb-4">
            <CardTitle className="text-sm text-[var(--text-primary)]">{t('contextForm.sections.successProfileNotes')}</CardTitle>
          </CardHeader>
          <CardContent>
            <textarea
              value={form.success_profile_notes}
              onChange={(e) => handleChange('success_profile_notes', e.target.value)}
              placeholder={t('contextForm.fields.successNotesPlaceholder')}
              rows={4}
              className="w-full rounded-lg border border-[var(--divider)] bg-transparent px-3 py-2 text-sm text-[var(--text-primary)] transition-colors focus-visible:border-cyan-400/50 focus-visible:outline-none placeholder:text-[var(--text-mute2)]"
            />
          </CardContent>
        </Card>

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={loading || !form.context_name} className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400">
            {loading ? t('contextForm.actions.creating') : t('contextForm.actions.create')}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate('/dashboard')} className="border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-transparent">
            {t('contextForm.actions.cancel')}
          </Button>
        </div>
      </form>
    </div>
  );
}
