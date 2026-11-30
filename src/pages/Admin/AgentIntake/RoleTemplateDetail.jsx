import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getRoleTemplate } from '@/api/roleTemplates';
import { translateError } from '@/lib/http';
import { glossaryLabel } from '@/i18n/enumLabel';

// Context keys with a label outside contextForm.scaleFields.*
const FIELD_LABEL_KEYS = {
  job_family: 'contextForm.fields.jobFamilyLabel',
  job_level: 'contextForm.fields.jobLevelLabel',
  leadership_scope: 'contextForm.fields.leadershipScopeLabel',
};

function formatValue(value) {
  if (value === null || value === undefined || value === '') return null;
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/**
 * Full detail of one role template (GET /role-templates/{id}): the context
 * values it pre-fills and its dimension requirements. Shown inline in the
 * role-template picker before the user applies it.
 */
export default function RoleTemplateDetail({ templateId }) {
  const { t } = useTranslation(['admin', 'glossary']);
  const [result, setResult] = useState({ templateId: null, tpl: null, error: '' });

  useEffect(() => {
    let cancelled = false;
    getRoleTemplate(templateId)
      .then((data) => { if (!cancelled) setResult({ templateId, tpl: data, error: '' }); })
      .catch((err) => {
        if (!cancelled) setResult({ templateId, tpl: null, error: translateError(err) || t('w3Feed.roleTemplate.loadError') });
      });
    return () => { cancelled = true; };
  }, [templateId, t]);

  const current = result.templateId === templateId;
  const tpl = current ? result.tpl : null;
  const error = current ? result.error : '';

  if (error) return <p role="alert" className="role-template-picker__error">{error}</p>;
  if (!tpl) return <p className="role-template-picker__desc">{t('w3Feed.roleTemplate.loading')}</p>;

  const contextEntries = Object.entries(tpl.context_values || {});
  const contextLabel = (key) => t(FIELD_LABEL_KEYS[key] || `contextForm.scaleFields.${key}.label`, { defaultValue: key });
  const requirements = Array.isArray(tpl.dimension_requirements) ? tpl.dimension_requirements : [];

  return (
    <div className="role-template-detail space-y-3 text-xs rtl:text-[13px]" data-testid={`role-template-detail-${templateId}`}>
      <div>
        <p className="font-semibold">{t('w3Feed.roleTemplate.contextValues')}</p>
        {contextEntries.length === 0 ? (
          <p>{t('w3Feed.roleTemplate.noValue')}</p>
        ) : (
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1">
            {contextEntries.map(([key, value]) => (
              <div key={key} className="contents">
                <dt className="text-sy-muted">{contextLabel(key)}</dt>
                <dd dir="auto">{formatValue(value) ?? t('w3Feed.roleTemplate.noValue')}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <div>
        <p className="font-semibold">{t('w3Feed.roleTemplate.requirements')}</p>
        {requirements.length === 0 ? (
          <p>{t('w3Feed.roleTemplate.noValue')}</p>
        ) : (
          <table className="w-full text-start tabular-nums">
            <thead>
              <tr>
                <th className="text-start font-semibold text-sy-muted">{t('w3Feed.roleTemplate.columns.dimension')}</th>
                <th className="text-start font-semibold text-sy-muted">{t('w3Feed.roleTemplate.columns.requiredLevel')}</th>
                <th className="text-start font-semibold text-sy-muted">{t('w3Feed.roleTemplate.columns.weight')}</th>
                <th className="text-start font-semibold text-sy-muted">{t('w3Feed.roleTemplate.columns.critical')}</th>
              </tr>
            </thead>
            <tbody>
              {requirements.map((r) => (
                <tr key={r.dimension_id}>
                  <td>
                    {glossaryLabel(t, 'dimension.name', r.dimension_id)}{' '}
                    <span className="text-sy-muted" dir="ltr">{r.dimension_id}</span>
                  </td>
                  <td>{r.required_level}</td>
                  <td>{r.weight}</td>
                  <td>{r.critical_threshold ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {(tpl.provenance || tpl.notes) && (
        <div className="text-sy-muted space-y-1">
          {tpl.provenance && <p>{t('w3Feed.roleTemplate.provenance', { text: tpl.provenance })}</p>}
          {tpl.notes && <p>{t('w3Feed.roleTemplate.notes', { text: tpl.notes })}</p>}
        </div>
      )}
    </div>
  );
}
