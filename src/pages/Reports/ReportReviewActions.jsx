import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import { reviewReports } from '@/api/reportReview';

/**
 * Approve / Reject a held report, with optional reviewer notes.
 *
 * `reportIds` may be a list, or a function resolving to one (the viewer looks
 * the session's held rows up only when the reviewer acts). `onDone(status)`
 * runs after at least one row was updated.
 *
 * `appearance="report"` uses the light report theme's buttons (ReportViewer);
 * the default uses the app's buttons (review queue).
 */
export default function ReportReviewActions({ reportIds, onDone, appearance = 'app' }) {
  const { t } = useTranslation('reports');
  const notesId = useId();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(null); // null | 'approved' | 'rejected'
  const [notes, setNotes] = useState('');

  const decide = async (status) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(status);
    try {
      const ids = typeof reportIds === 'function' ? await reportIds() : reportIds;
      if (!ids?.length) {
        toast.error(t('review.nothingPending'), { title: t('review.failedTitle') });
        return;
      }
      const { ok, failed } = await reviewReports(ids, status, notes);
      if (ok.length === 0) {
        const first = failed[0]?.error;
        const noRecord = failed.every((f) => f.error?.response?.data?.error_code === 'REVIEW_NOT_PENDING');
        // A held report with no review row (made before reviews were recorded) can't be decided here
        const msg = first?.response?.status === 403
          ? t('review.forbidden')
          : noRecord ? t('review.noRecord') : translateError(first);
        toast.error(msg, { title: t('review.failedTitle') });
        return;
      }
      toast.success(status === 'approved' ? t('review.approvedToast') : t('review.rejectedToast'));
      setNotes('');
      await onDone?.(status);
    } catch (err) {
      toast.error(translateError(err), { title: t('review.failedTitle') });
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  const isReport = appearance === 'report';
  const btn = isReport ? 'nr-btn' : 'inline-flex items-center justify-center rounded-md px-3 py-1.5 text-sm font-semibold disabled:opacity-50 max-sm:min-h-11';
  const approveCls = isReport ? `${btn} nr-btn-primary` : `${btn} rounded-full bg-sy-ink text-sy-on-ink hover:brightness-115 dark:hover:brightness-90`;
  const rejectCls = isReport ? `${btn} nr-btn-secondary` : `${btn} rounded-full border border-sy-line-2 bg-sy-glass text-sy-bad hover:bg-sy-tomato/10`;

  return (
    <div className="report-review-actions" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <label htmlFor={notesId} className={isReport ? 'nr-label' : 'text-xs text-[color-mix(in_srgb,var(--sy-muted)_68%,var(--sy-text))]'}>
        {t('review.notesLabel')}
      </label>
      <textarea
        id={notesId}
        rows={2}
        maxLength={2000}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder={t('review.notesPlaceholder')}
        disabled={!!busy}
        className={isReport ? 'nr-textarea' : 'w-full rounded-[14px] border border-sy-line-2 bg-sy-glass-2 px-3 py-2 text-sm text-sy-text focus:border-sy-text focus:outline-none'}
        style={isReport ? { width: '100%', padding: 10, borderRadius: 10, border: '1px solid var(--sy-line-2)', background: 'var(--nr-bg)', color: 'inherit', font: 'inherit' } : undefined}
      />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className={approveCls} onClick={() => decide('approved')} disabled={!!busy} aria-busy={busy === 'approved'}>
          {busy === 'approved' ? t('review.approving') : t('review.approve')}
        </button>
        <button type="button" className={rejectCls} onClick={() => decide('rejected')} disabled={!!busy} aria-busy={busy === 'rejected'}>
          {busy === 'rejected' ? t('review.rejecting') : t('review.reject')}
        </button>
      </div>
    </div>
  );
}
