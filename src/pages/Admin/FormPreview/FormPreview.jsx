import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getForm, getFormPreview, startSelfSession } from '@/api/forms';
import { translateError } from '@/lib/http';
import { confirmDialog } from '@/store/confirmStore';
import { glossaryLabel } from '@/i18n/enumLabel';
import { formatDateTime } from '@/utils/formatDate';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import { groupByModule } from './groupByModule';

function Meta({ label, children }) {
  return (
    <div>
      <p className="text-[12px] rtl:text-[13.5px] font-semibold text-sy-muted">{label}</p>
      <p className="mt-0.5 text-[15px] font-semibold tracking-[-0.005em] tabular-nums text-sy-text break-words">{children}</p>
    </div>
  );
}

/**
 * Read-only preview of an assessment form: metadata from GET /forms/{id} and
 * the ordered items from GET /assessment-agent/preview/{id}. Admin and the
 * assessor who created the form (the backend 404s everyone else).
 */
export default function FormPreview() {
  const { formId } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation(['admin', 'glossary']);
  // Load result tagged with its form id; a different id reads as loading
  const [loaded, setLoaded] = useState({ formId: null, form: null, preview: null, error: '' });
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([getForm(formId), getFormPreview(formId)])
      .then(([f, p]) => {
        if (!cancelled) setLoaded({ formId, form: f, preview: p, error: '' });
      })
      .catch((err) => {
        if (!cancelled) {
          setLoaded({ formId, form: null, preview: null, error: translateError(err) || t('w3Feed.formPreview.loadError') });
        }
      });
    return () => { cancelled = true; };
  }, [formId, t]);

  const loading = loaded.formId !== formId;
  const form = loading ? null : loaded.form;
  const preview = loading ? null : loaded.preview;
  const error = loading ? '' : loaded.error;

  const groups = useMemo(
    () => groupByModule(preview?.items, preview?.modules || form?.module_order),
    [preview, form],
  );

  async function tryItYourself() {
    const ok = await confirmDialog(t('w3Feed.formPreview.tryIt.confirm'), {
      confirmLabel: t('w3Feed.formPreview.tryIt.confirmLabel'),
    });
    if (!ok) return;
    setStarting(true);
    setStartError('');
    try {
      const session = await startSelfSession({ formId });
      navigate(`/assessment/${session.id}`);
    } catch (err) {
      setStartError(translateError(err) || t('w3Feed.formPreview.tryIt.error'));
    } finally {
      setStarting(false);
    }
  }

  const domainLabel = (d) => glossaryLabel(t, 'domain', d);
  const methodLabel = (m) => (m ? glossaryLabel(t, 'method', m) : '—');

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        eyebrow={t('w3Feed.formPreview.eyebrow')}
        title={form?.name || preview?.form_name || t('w3Feed.formPreview.title')}
        subtitle={t('w3Feed.formPreview.subtitle')}
      />

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => navigate(-1)} className="inline-flex h-[34px] pointer-coarse:h-11 items-center rounded-full border border-sy-line-2 bg-sy-glass px-4 text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-text transition-colors hover:bg-sy-glass-2">
          {t('w3Feed.formPreview.back')}
        </button>
        {form && (
          <button
            type="button"
            onClick={tryItYourself}
            disabled={starting || !form.is_active || !(preview?.items?.length)}
            data-testid="form-preview-try"
            className="inline-flex h-[34px] pointer-coarse:h-11 items-center rounded-full bg-sy-ink px-4 text-[12.5px] rtl:text-[13.5px] font-semibold text-sy-on-ink transition-[filter] hover:brightness-115 dark:hover:brightness-92 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {starting ? t('w3Feed.formPreview.tryIt.starting') : t('w3Feed.formPreview.tryIt.button')}
          </button>
        )}
      </div>
      {form && (
        <p className="text-[12px] rtl:text-[13.5px] text-sy-muted">{t('w3Feed.formPreview.tryIt.hint')}</p>
      )}
      {startError && (
        <p role="alert" className="text-[13.5px] text-sy-bad">{startError}</p>
      )}

      {loading && <p className="text-[13.5px] text-sy-muted">{t('w3Feed.formPreview.loading')}</p>}
      {!loading && error && (
        <p role="alert" className="rounded-[16px] border border-[color-mix(in_srgb,var(--sy-tomato)_28%,transparent)] bg-[color-mix(in_srgb,var(--sy-tomato)_10%,transparent)] px-4 py-3 text-[13.5px] text-sy-bad">{error}</p>
      )}

      {form && (
        <section className="glass-card p-[18px] sm:p-6 grid grid-cols-2 md:grid-cols-4 gap-4" data-testid="form-preview-meta">
          <Meta label={t('w3Feed.formPreview.meta.version')}>{form.version}</Meta>
          <Meta label={t('w3Feed.formPreview.meta.items')}>{form.item_count}</Meta>
          <Meta label={t('w3Feed.formPreview.meta.status')}>
            {form.is_active ? t('w3Feed.formPreview.meta.active') : t('w3Feed.formPreview.meta.inactive')}
          </Meta>
          <Meta label={t('w3Feed.formPreview.meta.jobLevel')}>
            {t(`formBuilder.jobLevels.${form.target_job_level}`, { defaultValue: form.target_job_level })}
          </Meta>
          <Meta label={t('w3Feed.formPreview.meta.domains')}>
            {(form.target_domains || []).map(domainLabel).join(t('w3Feed.common.listSeparator')) || '—'}
          </Meta>
          <Meta label={t('w3Feed.formPreview.meta.condition')}>{form.counterbalance_condition}</Meta>
          <Meta label={t('w3Feed.formPreview.meta.modules')}>
            <span dir="ltr">{(form.module_order || []).join(' → ') || '—'}</span>
          </Meta>
          <Meta label={t('w3Feed.formPreview.meta.created')}>
            {formatDateTime(form.created_at, i18n.language) || '—'}
          </Meta>
        </section>
      )}

      {!loading && !error && groups.length === 0 && (
        <EmptyState title={t('w3Feed.formPreview.noItemsTitle')} description={t('w3Feed.formPreview.noItems')} />
      )}

      {groups.map(([module, items]) => (
        <section key={module} className="glass-card p-6 space-y-3" data-testid={`form-preview-module-${module}`}>
          <h2 className="text-[15px] font-semibold tracking-[-0.005em] text-sy-text">
            {t('w3Feed.formPreview.moduleHeading', { module, count: items.length })}
          </h2>
          <ol className="space-y-3">
            {items.map((item) => (
              <li key={`${item.item_id}-${item.sequence_order}`} className="border-t border-sy-line pt-3">
                <div className="flex flex-wrap items-center gap-2 text-[12px] rtl:text-[13.5px] text-sy-muted">
                  <span className="font-semibold tabular-nums text-sy-text">#{item.sequence_order}</span>
                  <span className="rounded-full bg-sy-well px-2 py-0.5 font-semibold tabular-nums">{item.item_code}</span>
                  <span>· {item.dimension_name || item.dimension_id}</span>
                  <span>· {domainLabel(item.domain_id)}</span>
                  <span>· {methodLabel(item.method_family)}</span>
                </div>
                <p className="mt-1.5 text-[13.5px] leading-[1.45] text-sy-text whitespace-pre-line">
                  {item.item_text || t('w3Feed.formPreview.noText')}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
