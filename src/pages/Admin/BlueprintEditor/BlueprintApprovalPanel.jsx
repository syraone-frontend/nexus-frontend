import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
import { errorDetail } from '@/lib/errorDetail';
import { toast } from '@/store/toastStore';
import { confirmDialog } from '@/store/confirmStore';
import { useAuth } from '@/hooks/useAuth';
import { gateCheck } from '@/api/blueprints';

/** Minimum BQ the backend requires for draft -> under_review. */
export const SUBMIT_MIN_BQ = 0.70;

/**
 * Roles offered the Submit / Approve actions.
 *
 * Assessors are included ahead of the backend: today the dev API gates
 * /approve to governance (and the list page found /submit-review 403s for
 * assessors too). Until docs/backend/blueprint-assessor-approval.md ships, an
 * assessor's attempt surfaces the server's 403 and the status is NOT changed
 * locally. Other roles (e.g. manager) see no lifecycle actions.
 */
const LIFECYCLE_ROLES = ['admin', 'governance', 'assessor'];
// Backend: POST /approve is governance + assessor (own blueprints); /validate is governance only
const APPROVE_ROLES = ['governance', 'assessor'];
const VALIDATE_ROLES = ['governance'];

/**
 * Dev backend: an assessor may approve a blueprint they created straight from
 * draft (owner approval; gates are advisory, the real validity tier is
 * recorded). Session forms need an APPROVED blueprint, and edits to an
 * approved blueprint version it into a new draft, so without this an assessor
 * whose draft is below the submit BQ gate could never build or assign a form.
 */
const OWNER_APPROVER_ROLES = ['assessor'];

const k = (key) => `admin:blueprint.quickEdit.lifecycle.${key}`;

/**
 * Two-step approval workflow for Blueprint Studio:
 *
 *   draft        --POST /submit-review-->  under_review   (BQ >= 0.70, gates pass)
 *   under_review --POST /approve {reason}-> approved
 *
 * Submit runs the gate-check dry run first so a failing blueprint shows WHY
 * instead of a bare 422. Both actions confirm, lock against double submits,
 * and hand the server's blueprint to `onTransitioned`; the page takes the new
 * status from that response (never assumed), so a rejected call changes nothing.
 */
export default function BlueprintApprovalPanel({ blueprintId, status, bq, isDirty, onTransitioned }) {
  const { t } = useTranslation(['admin', 'errors']);
  const { user } = useAuth();
  const reasonId = useId();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(null); // null | 'submit' | 'approve' | 'validate'
  const [failedChecks, setFailedChecks] = useState(null);
  const [approving, setApproving] = useState(false); // reason form open
  const [reason, setReason] = useState('');

  const role = user?.role;
  if (status === 'approved') {
    if (!VALIDATE_ROLES.includes(role)) return null;
  } else if (status === 'under_review') {
    if (!APPROVE_ROLES.includes(role)) return null;
  } else if (status !== 'draft' || !LIFECYCLE_ROLES.includes(role)) {
    return null;
  }

  // Wraps a transition with a re-entrancy lock (state alone lags a fast double click).
  const run = async (kind, fn) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(kind);
    try {
      await fn();
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  const failToast = (err, fallbackKey) => {
    const fallback = errorDetail(err) || t(k(fallbackKey));
    const code = err?.response?.data?.error_code;
    // Coded errors (GATE_BLOCKED, REASON_REQUIRED, INSUFFICIENT_REVIEWERS…) carry dict details; show the translation
    const msg = err?.response?.status === 403
      ? t(k('forbidden'))
      : (code ? t(`errors:${code}`, { defaultValue: fallback }) : fallback);
    toast.error(msg, { title: t(k('failedTitle')) });
  };

  const handleSubmit = () => run('submit', async () => {
    setFailedChecks(null);
    let report;
    try {
      report = await gateCheck(blueprintId);
    } catch (err) {
      failToast(err, 'gateCheckFailed');
      return;
    }
    if (report && report.overall_passed === false) {
      setFailedChecks((report.checks || []).filter((c) => !c.passed));
      toast.error(t(k('gatesBlocked')), { title: t(k('failedTitle')) });
      return;
    }
    if (!(await confirmDialog(t(k('confirmSubmit')), { confirmLabel: t(k('submit')) }))) return;
    try {
      const { data } = await api.post(`/blueprints/${blueprintId}/submit-review`, {
        reason: t(k('submitReason')),
      });
      await onTransitioned?.(data);
      toast.success(t(k('submitted')));
    } catch (err) {
      // A 422 here is the server-side gate disagreeing with the dry run (e.g. BQ recomputed).
      failToast(err, 'submitFailed');
    }
  });

  // Approve (under_review -> approved) or Validate (approved -> validated); both need a reason
  const isValidate = status === 'approved';
  const handleApprove = () => run(isValidate ? 'validate' : 'approve', async () => {
    const trimmed = reason.trim();
    if (!trimmed) return;
    try {
      const { data } = await api.post(`/blueprints/${blueprintId}/${isValidate ? 'validate' : 'approve'}`, { reason: trimmed });
      await onTransitioned?.(data);
      setApproving(false);
      setReason('');
      toast.success(t(k(isValidate ? 'validated' : 'approved')));
    } catch (err) {
      failToast(err, isValidate ? 'validateFailed' : 'approveFailed');
    }
  });

  const approveBlock = (
    <>
      {!approving ? (
        <>
          <button
            type="button"
            className="qbe-btn qbe-btn--block qbe-btn--primary"
            onClick={() => setApproving(true)}
            disabled={isDirty}
          >
            {isValidate ? t(k('validate')) : t(k('approve'))}
          </button>
          <p className="qbe-approval__hint">{isDirty ? t(k('saveFirst')) : (isValidate ? t(k('validateHint')) : t(k('approveHint')))}</p>
        </>
      ) : (
        <form
          className="qbe-approval__form"
          onSubmit={(e) => { e.preventDefault(); handleApprove(); }}
        >
          <label htmlFor={reasonId}>{isValidate ? t(k('validateReasonLabel')) : t(k('reasonLabel'))}</label>
          <textarea
            id={reasonId}
            className="qbe-textarea"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t(k('reasonPlaceholder'))}
            disabled={!!busy}
            required
            autoFocus
          />
          <div className="qbe-approval__row">
            <button
              type="button"
              className="qbe-btn"
              onClick={() => { setApproving(false); setReason(''); }}
              disabled={!!busy}
            >
              {t(k('cancel'))}
            </button>
            <button
              type="submit"
              className="qbe-btn qbe-btn--primary"
              disabled={!!busy || !reason.trim()}
              aria-busy={busy === 'approve' || busy === 'validate'}
            >
              {busy ? (isValidate ? t(k('validating')) : t(k('approving'))) : (isValidate ? t(k('confirmValidate')) : t(k('confirmApprove')))}
            </button>
          </div>
        </form>
      )}
    </>
  );

  if (status === 'draft') {
    const bqTooLow = bq != null && bq < SUBMIT_MIN_BQ;
    const blockedHint = isDirty
      ? t(k('saveFirst'))
      : bqTooLow
        ? t(k('bqTooLow'), { min: Math.round(SUBMIT_MIN_BQ * 100) })
        : null;
    return (
      <div className="qbe-approval">
        <button
          type="button"
          className="qbe-btn qbe-btn--block qbe-btn--primary"
          onClick={handleSubmit}
          disabled={!!busy || isDirty || bqTooLow}
          aria-busy={busy === 'submit'}
        >
          {busy === 'submit' ? t(k('submitting')) : t(k('submit'))}
        </button>
        <p className="qbe-approval__hint">{blockedHint || t(k('submitHint'))}</p>
        {OWNER_APPROVER_ROLES.includes(user?.role) && (
          <div className="qbe-approval__owner">
            <p className="qbe-approval__hint">{t(k('ownerApproveHint'))}</p>
            {approveBlock}
          </div>
        )}
        {failedChecks?.length > 0 && (
          <div role="alert" className="qbe-approval__checks">
            <p>{t(k('gatesBlocked'))}</p>
            <ul>
              {failedChecks.map((c) => (
                <li key={c.name}>
                  <b>{c.name.replace(/_/g, ' ')}</b>
                  {c.remediation ? ` — ${c.remediation}` : ''}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  // under_review (approve) or approved (validate)
  return (
    <div className="qbe-approval">
      {approveBlock}
    </div>
  );
}
