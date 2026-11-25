import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import api, { translateError } from '@/lib/http';
import RoleTemplateDetail from './RoleTemplateDetail';

/**
 * RoleTemplatePicker — optional "Use a role template" link that opens a
 * modal listing every template returned by `GET /role-templates`. When
 * the user selects one the component POSTs
 * `/role-templates/{template_id}/apply-to-session/{session_id}` so
 * Domain 6 can use the pre-filled context.
 *
 * Props:
 *   sessionId UUID — the session to attach the generated Context to.
 *   onApplied fn(context, template) — called after a successful apply.
 *   triggerLabel override for the link text (string, optional).
 */
export default function RoleTemplatePicker({
  sessionId,
  onApplied,
  triggerLabel,
}) {
  const { t } = useTranslation('admin');
  const [open, setOpen] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [applying, setApplying] = useState(false);
  const [appliedId, setAppliedId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/role-templates');
      setTemplates(Array.isArray(res.data) ? res.data : []);
    } catch (e) {
      setError(translateError(e));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (open && templates.length === 0 && !loading && !error) {
      loadTemplates();
    }
  }, [open, templates.length, loading, error, loadTemplates]);

  const handleApply = async (templateId) => {
    if (!sessionId) {
      setError(t('agentIntake.roleTemplatePicker.errors.noSession'));
      return;
    }
    setApplying(true);
    setError(null);
    try {
      const res = await api.post(
        `/role-templates/${templateId}/apply-to-session/${sessionId}`,
      );
      const tpl = templates.find((t) => t.template_id === templateId) || null;
      setAppliedId(templateId);
      if (onApplied) onApplied(res.data, tpl);
      setOpen(false);
    } catch (e) {
      setError(translateError(e));
    } finally {
      setApplying(false);
    }
  };

  const triggerText = triggerLabel ?? t('agentIntake.roleTemplatePicker.trigger');

  return (
    <>
      <button
        type="button"
        className="role-template-picker__trigger"
        onClick={() => setOpen(true)}
        data-testid="role-template-picker-trigger"
      >
        {triggerText}
      </button>

      {open && (
        <div
          className="role-template-picker__backdrop"
          data-testid="role-template-picker-modal"
          onClick={() => setOpen(false)}
        >
          <div
            className="role-template-picker__modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label={t('agentIntake.roleTemplatePicker.modalAriaLabel')}
          >
            <div className="role-template-picker__header">
              <h3>{t('agentIntake.roleTemplatePicker.heading')}</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t('agentIntake.roleTemplatePicker.closeAriaLabel')}
                data-testid="role-template-picker-close"
              >
                ×
              </button>
            </div>

            {loading && <p data-testid="role-template-picker-loading">{t('agentIntake.roleTemplatePicker.loadingTemplates')}</p>}
            {error && (
              <p className="role-template-picker__error" data-testid="role-template-picker-error">
                {error}
              </p>
            )}

            {!loading && !error && templates.length === 0 && (
              <p data-testid="role-template-picker-empty">{t('agentIntake.roleTemplatePicker.noTemplates')}</p>
            )}

            <ul className="role-template-picker__list">
              {templates.map((tpl) => (
                <li key={tpl.template_id} className="role-template-picker__item">
                  <div className="role-template-picker__meta">
                    <strong>{tpl.context_name}</strong>
                    <span className="role-template-picker__version">
                      {t('agentIntake.roleTemplatePicker.versionPrefix', { version: tpl.template_version })}
                    </span>
                  </div>
                  {tpl.description && (
                    <p className="role-template-picker__desc">{tpl.description}</p>
                  )}
                  <button
                    type="button"
                    aria-expanded={expandedId === tpl.template_id}
                    onClick={() => setExpandedId((id) => (id === tpl.template_id ? null : tpl.template_id))}
                    data-testid={`role-template-picker-details-${tpl.template_id}`}
                  >
                    {expandedId === tpl.template_id
                      ? t('w3Feed.roleTemplate.hideDetails')
                      : t('w3Feed.roleTemplate.viewDetails')}
                  </button>
                  {expandedId === tpl.template_id && <RoleTemplateDetail templateId={tpl.template_id} />}
                  <button
                    type="button"
                    disabled={applying}
                    onClick={() => handleApply(tpl.template_id)}
                    data-testid={`role-template-picker-apply-${tpl.template_id}`}
                  >
                    {applying && appliedId === tpl.template_id
                      ? t('agentIntake.roleTemplatePicker.applying')
                      : t('agentIntake.roleTemplatePicker.useTemplate')}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
