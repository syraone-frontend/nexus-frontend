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
        <Label className="text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">
          {t(`contextForm.scaleFields.${fieldKey}.label`)}
        </Label>
        <span className="rounded-full bg-sy-well px-2.5 py-0.5 text-[12px] rtl:text-[13.5px] font-bold tabular-nums text-sy-text">
          {value}
        </span>
      </div>
      <p className="text-[12px] rtl:text-[13.5px] text-sy-muted">
        {t(`contextForm.scaleFields.${fieldKey}.desc`)}
      </p>
      <input
        type="range"
        min={1}
        max={5}
        step={1}
        value={value}
        onChange={(e) => onChange(fieldKey, parseInt(e.target.value, 10))}
        className="w-full pointer-coarse:h-11 accent-[var(--sy-ink)]"
      />
      <div className="flex justify-between text-[11px] rtl:text-[12.5px] font-semibold tabular-nums text-sy-muted">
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
        <div className="rounded-[16px] border border-[color-mix(in_srgb,var(--sy-tomato)_28%,transparent)] bg-[color-mix(in_srgb,var(--sy-tomato)_10%,transparent)] px-4 py-3 text-[13.5px] text-sy-bad">
          {error}
        </div>
      )}
      {successId && (
        <div className="rounded-[16px] border border-[color-mix(in_srgb,var(--sy-good)_28%,transparent)] bg-[color-mix(in_srgb,var(--sy-good)_10%,transparent)] px-4 py-3 text-[13.5px] text-sy-good">
          {t('contextForm.result.success', { id: successId })}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="rounded-card border border-[var(--sy-rim)] bg-sy-glass shadow-[var(--sy-shadow)] ring-0">
          <CardHeader className="pb-4">
            <CardTitle className="text-[15px] font-semibold tracking-[-0.005em] text-sy-text">{t('contextForm.sections.roleIdentity')}</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="context_name" className="text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">{t('contextForm.fields.contextNameLabel')}</Label>
              <Input
                id="context_name"
                placeholder={t('contextForm.fields.contextNamePlaceholder')}
                value={form.context_name}
                onChange={(e) => handleChange('context_name', e.target.value)}
                required
                className="min-h-11 rounded-[14px] border-sy-line-2 bg-sy-glass-2 px-3.5 text-[13.5px] text-sy-text placeholder:text-sy-faint focus-visible:border-sy-text focus-visible:ring-0"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="session_id" className="text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">{t('contextForm.fields.sessionIdLabel')}</Label>
              <Input
                id="session_id"
                placeholder={t('contextForm.fields.sessionIdPlaceholder')}
                value={form.session_id}
                onChange={(e) => handleChange('session_id', e.target.value)}
                className="min-h-11 rounded-[14px] border-sy-line-2 bg-sy-glass-2 px-3.5 text-[13.5px] text-sy-text placeholder:text-sy-faint focus-visible:border-sy-text focus-visible:ring-0"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job_family" className="text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">{t('contextForm.fields.jobFamilyLabel')}</Label>
              <select
                id="job_family"
                value={form.job_family}
                onChange={(e) => handleChange('job_family', e.target.value)}
                className="flex min-h-11 w-full rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3.5 text-[13.5px] text-sy-text transition-colors focus-visible:border-sy-text focus-visible:outline-none"
              >
                {JOB_FAMILIES.map((jf) => (
                  <option key={jf.value} value={jf.value}>{t(jf.labelKey)}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job_level" className="text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">{t('contextForm.fields.jobLevelLabel')}</Label>
              <select
                id="job_level"
                value={form.job_level}
                onChange={(e) => handleChange('job_level', e.target.value)}
                className="flex min-h-11 w-full rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3.5 text-[13.5px] text-sy-text transition-colors focus-visible:border-sy-text focus-visible:outline-none"
              >
                {JOB_LEVELS.map((jl) => (
                  <option key={jl.value} value={jl.value}>{t(jl.labelKey)}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="leadership_scope" className="text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-muted">{t('contextForm.fields.leadershipScopeLabel')}</Label>
              <Input
                id="leadership_scope"
                type="number"
                min={0}
                max={4}
                value={form.leadership_scope}
                onChange={(e) => handleChange('leadership_scope', parseInt(e.target.value, 10) || 0)}
                className="min-h-11 rounded-[14px] border-sy-line-2 bg-sy-glass-2 px-3.5 text-[13.5px] text-sy-text placeholder:text-sy-faint focus-visible:border-sy-text focus-visible:ring-0"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-card border border-[var(--sy-rim)] bg-sy-glass shadow-[var(--sy-shadow)] ring-0">
          <CardHeader className="pb-4">
            <CardTitle className="text-[15px] font-semibold tracking-[-0.005em] text-sy-text">{t('contextForm.sections.contextDimensions')}</CardTitle>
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

        <Card className="rounded-card border border-[var(--sy-rim)] bg-sy-glass shadow-[var(--sy-shadow)] ring-0">
          <CardHeader className="pb-4">
            <CardTitle className="text-[15px] font-semibold tracking-[-0.005em] text-sy-text">{t('contextForm.sections.successProfileNotes')}</CardTitle>
          </CardHeader>
          <CardContent>
            <textarea
              value={form.success_profile_notes}
              onChange={(e) => handleChange('success_profile_notes', e.target.value)}
              placeholder={t('contextForm.fields.successNotesPlaceholder')}
              rows={4}
              className="w-full rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3.5 py-2.5 text-[13.5px] leading-[1.45] text-sy-text transition-colors focus-visible:border-sy-text focus-visible:outline-none placeholder:text-sy-faint"
            />
          </CardContent>
        </Card>

        <div className="flex items-center gap-3">
          <Button type="submit" disabled={loading || !form.context_name} className="h-[42px] pointer-coarse:h-11 rounded-full bg-sy-ink px-5 text-[13.5px] font-semibold text-sy-on-ink hover:bg-sy-ink hover:brightness-115 dark:hover:brightness-92">
            {loading ? t('contextForm.actions.creating') : t('contextForm.actions.create')}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate('/dashboard')} className="h-[42px] pointer-coarse:h-11 rounded-full border-sy-line-2 bg-sy-glass px-5 text-[13.5px] font-semibold text-sy-text hover:bg-sy-glass-2 hover:text-sy-text">
            {t('contextForm.actions.cancel')}
          </Button>
        </div>
      </form>
    </div>
  );
}
