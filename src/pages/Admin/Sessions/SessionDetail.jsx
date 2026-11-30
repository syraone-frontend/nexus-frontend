import { useEffect, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getPipelineStatus, getAssessmentBundle, getSessionDetail, voidSession, resetSession, reopenSession, updateSession, updateCandidate } from "@/api/sessions";
import { confirmDialog } from "@/store/confirmStore";
import { translateError } from "@/lib/http";
import { PipelineStatus } from "@/components/PipelineStatus";
import SessionScoringInternals from "@/components/scoring/SessionScoringInternals";
import AssessmentBundleView from "./AssessmentBundleView";
import SessionContexts from "./SessionContexts";
import SessionInsightFeed from "./SessionInsightFeed";
import PageHeader from "@/components/common/PageHeader";
import { glossaryLabel } from "@/i18n/enumLabel";
import { formatDateTime } from "@/utils/formatDate";
import "./SessionDetail.css";
import * as sy from "../common/syStyles";

// Status → Syra tone (DESIGN §9.5). Keys mirror SessionStatus enum.
const STATUS_ACCENT = {
  not_started: "var(--sy-butter)",  // butter — waiting / needs a look
  paused: "var(--sy-butter)",       // butter — held
  in_progress: "var(--sy-pine)",    // pine — in progress
  active: "var(--sy-pine)",
  started: "var(--sy-pine)",
  completed: "var(--sy-good)",      // good — done
  finished: "var(--sy-good)",
  scored: "var(--sy-good)",
  expired: "var(--sy-faint)",       // faint — expired / abandoned
  voided: "var(--sy-faint)",
  abandoned: "var(--sy-faint)",
  failed: "var(--sy-tomato)",       // tomato — error
  error: "var(--sy-tomato)",
};

export default function SessionDetail() {
  const { sessionId } = useParams();
  const { t, i18n } = useTranslation(["admin", "glossary"]);

  const navigate = useNavigate();
  const [detail, setDetail] = useState(null);
  const [pipelineStatus, setPipelineStatus] = useState(null);
  const [pipelineError, setPipelineError] = useState(null);
  const [bundle, setBundle] = useState(null);
  const [bundleError, setBundleError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editUseCase, setEditUseCase] = useState('');
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (detail) {
      setEditUseCase(detail.use_case || '');
      setEditName(detail.candidate_name || '');
      setEditEmail(detail.candidate_email || '');
    }
  }, [detail]);

  async function saveEdits() {
    setSavingEdit(true);
    setActionError('');
    try {
      if (editUseCase && editUseCase !== detail.use_case) {
        await updateSession(sessionId, { use_case: editUseCase });
      }
      if (detail.user_id &&
          (editName !== detail.candidate_name || editEmail !== detail.candidate_email)) {
        await updateCandidate(detail.user_id, { full_name: editName, email: editEmail });
      }
      navigate(0);
    } catch (err) {
      setActionError(translateError(err));
    } finally {
      setSavingEdit(false);
    }
  }

  async function lifecycle(action) {
    setActionError('');
    try {
      if (action === 'void') await voidSession(sessionId);
      else if (action === 'reset') await resetSession(sessionId);
      else if (action === 'reopen') await reopenSession(sessionId);
      navigate('/admin/sessions');
    } catch (err) {
      setActionError(translateError(err));
    }
  }

  useEffect(() => {
    if (!sessionId) return;
    // Intentional reset-on-id-change before re-fetching; clears prior session's
    // data so stale results never flash while the new fetches resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setDetail(null);
    setPipelineStatus(null);
    setPipelineError(null);
    setBundle(null);
    setBundleError(null);

    const fetchDetail = getSessionDetail(sessionId)
      .then((data) => setDetail(data))
      .catch(() => setDetail(null));

    const fetchPipeline = getPipelineStatus(sessionId)
      .then((data) => setPipelineStatus(data))
      .catch((err) => setPipelineError(
        err?.response?.data?.error_code === "PIPELINE_NOT_STARTED" || err?.response?.status === 404
          ? "404" : "error",
      ));

    const fetchBundle = getAssessmentBundle(sessionId)
      .then((data) => setBundle(data))
      .catch((err) => setBundleError(
        err?.response?.data?.error_code === "RESULTS_NOT_READY" || err?.response?.status === 404
          ? "404" : "error",
      ));

    Promise.all([fetchDetail, fetchPipeline, fetchBundle]).finally(() => setLoading(false));
  }, [sessionId]);

  const statusRaw = (detail?.status || "").toLowerCase();
  const accent = STATUS_ACCENT[statusRaw] || "var(--sy-faint)";
  const statusLabel = detail?.status
    ? glossaryLabel(t, "sessionStatus", detail.status)
    : "—";
  const useCaseLabel = detail?.use_case
    ? glossaryLabel(t, "useCase", detail.use_case)
    : "—";

  const total = detail?.total_items ?? 0;
  const answered = detail?.answered_items ?? 0;
  const pct = total > 0 ? Math.round((answered / total) * 100) : 0;

  const banner = {
    not_started: t("sessions.detail.bannerNotStarted", {
      defaultValue: "Waiting for the candidate to begin. They'll see this assessment the next time they sign in — results appear here once they submit.",
    }),
    in_progress: t("sessions.detail.bannerInProgress", {
      defaultValue: "The candidate is partway through. The pipeline and report generate automatically once they submit.",
    }),
  }[statusRaw];

  return (
    <div className="space-y-8 max-w-4xl">
      <PageHeader
        eyebrow={t("sessions.detail.eyebrow", { defaultValue: "Session" })}
        title={t("sessions.detail.title")}
        subtitle={sessionId}
      />

      {loading && (
        <p className="text-sm text-[var(--sy-muted)]">{t("sessions.detail.loading")}</p>
      )}

      {/* ── Overview ── */}
      {detail && (
        <section className="glass-card p-[22px] space-y-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <span
              className={sy.STATUS}
            >
              <span aria-hidden className={sy.DOT} style={{ background: accent }} />
              {statusLabel}
            </span>
            <Link to="/admin/sessions" className={sy.BTN_GHOST_SM}>
              {t("sessions.detail.allSessions", { defaultValue: "All sessions" })}
            </Link>
          </div>

          {banner && (
            <p className="text-sm leading-relaxed text-[var(--sy-text)] border-s-[3px] rounded-[4px] ps-3" style={{ borderColor: accent }}>
              {banner}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
            <Meta label={t("sessions.detail.candidate", { defaultValue: "Candidate" })}>
              <p className="text-base font-semibold text-[var(--sy-text)]">{detail.candidate_name || "—"}</p>
              {detail.candidate_email && (
                <p className="text-xs rtl:text-[13px] text-[var(--sy-muted)] mt-0.5">{detail.candidate_email}</p>
              )}
            </Meta>
            <Meta label={t("sessions.detail.assessment", { defaultValue: "Assessment" })}>
              <p className="text-base font-semibold text-[var(--sy-text)]">{detail.form_name || "—"}</p>
              {detail.form_version && (
                <p className="text-xs rtl:text-[13px] text-[var(--sy-muted)] tabular-nums mt-0.5">v{detail.form_version}</p>
              )}
            </Meta>
            <Meta label={t("sessions.detail.useCaseLabel", { defaultValue: "Use case" })}>
              <p className="text-base font-semibold text-[var(--sy-text)] capitalize">{useCaseLabel}</p>
            </Meta>
            <Meta label={t("sessions.detail.progress", { defaultValue: "Progress" })}>
              <div className="flex items-center gap-3">
                <div className={`flex-1 ${sy.METER_TRACK}`}>
                  <div className={sy.METER_FILL} style={{ width: `${pct}%`, background: accent }} />
                </div>
                <span className="text-sm font-semibold tabular-nums text-[var(--sy-text)]">{pct}%</span>
              </div>
              <p className="text-xs rtl:text-[13px] text-[var(--sy-muted)] tabular-nums mt-1">
                {t("sessions.detail.itemsAnswered", { defaultValue: "{{answered}} of {{total}} items", answered, total })}
              </p>
            </Meta>
          </div>

          {/* Timeline — only the timestamps that exist */}
          <div className="flex flex-wrap gap-x-8 gap-y-2 pt-4 border-t border-[color:var(--sy-line)]">
            <TimeStat label={t("sessions.detail.started", { defaultValue: "Started" })} value={formatDateTime(detail.started_at, i18n.language)} />
            <TimeStat label={t("sessions.detail.completed", { defaultValue: "Completed" })} value={formatDateTime(detail.completed_at, i18n.language)} />
            <TimeStat label={t("sessions.detail.lastActivity", { defaultValue: "Last activity" })} value={formatDateTime(detail.last_activity, i18n.language)} />
          </div>
        </section>
      )}

      {detail && (
        <section className="glass-card p-[22px] space-y-4">
          <SectionLabel>{t('sessions.detail.manageHeading', { defaultValue: 'Manage' })}</SectionLabel>
          {actionError && <p className={`text-sm ${sy.TEXT_ERR}`}>{actionError}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className={sy.LABEL}>
                {t('sessions.detail.useCaseLabel', { defaultValue: 'Use case' })}
              </span>
              <select value={editUseCase} onChange={(e) => setEditUseCase(e.target.value)}
                className={`mt-1.5 ${sy.INPUT}`}>
                {/* PRD §0.4 V1 use cases, plus the session's own value so a
                    legacy session still shows what it has. */}
                {[...new Set(['developmental', 'hiring_support_validated_blueprint', editUseCase].filter(Boolean))].map((u) => (
                  <option key={u} value={u}>{glossaryLabel(t, 'useCase', u)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className={sy.LABEL}>
                {t('sessions.detail.candidate', { defaultValue: 'Candidate' })}
              </span>
              <input value={editName} onChange={(e) => setEditName(e.target.value)}
                className={`mt-1.5 ${sy.INPUT}`} />
              <input value={editEmail} onChange={(e) => setEditEmail(e.target.value)}
                className={`mt-2 ${sy.INPUT}`} />
              <span className={`block mt-1.5 ${sy.HINT}`}>
                {t('sessions.detail.candidateEditNote', { defaultValue: 'Editing the candidate changes them across every session.' })}
              </span>
            </label>
          </div>
          <div className="flex flex-wrap gap-2 pt-4 border-t border-[color:var(--sy-line)]">
            <button onClick={saveEdits} disabled={savingEdit}
              className={sy.BTN_INK_SM}>
              {savingEdit ? t('sessions.detail.saving', { defaultValue: 'Saving…' }) : t('sessions.detail.saveEdits', { defaultValue: 'Save changes' })}
            </button>
            {['completed','voided','expired'].includes((detail.status || '').toLowerCase()) && (
              <button onClick={async () => { if (await confirmDialog(t('sessions.confirm.reopen', { defaultValue: 'Reopen this session back to in-progress?' }))) lifecycle('reopen'); }}
                className={sy.BTN_GHOST_SM}>
                {t('sessions.actions.reopen', { defaultValue: 'Reopen' })}
              </button>
            )}
            {['not_started','in_progress','paused'].includes((detail.status || '').toLowerCase()) && (
              <button onClick={async () => { if (await confirmDialog(t('sessions.confirm.reset', { defaultValue: 'Reset and erase all responses?' }), { destructive: true })) lifecycle('reset'); }}
                className={sy.BTN_GHOST_SM}>
                {t('sessions.actions.reset', { defaultValue: 'Reset' })}
              </button>
            )}
            <button onClick={async () => { if (await confirmDialog(t('sessions.confirm.void', { defaultValue: 'Permanently delete this session? This cannot be undone.' }), { destructive: true })) lifecycle('void'); }}
              className={`${sy.BTN_GHOST_SM} text-[var(--sy-bad)] hover:text-[var(--sy-bad)]`}>
              {t('sessions.actions.delete', { defaultValue: 'Delete' })}
            </button>
          </div>
        </section>
      )}

      {/* ── Pipeline status ── */}
      <section className="space-y-3">
        <SectionLabel>{t("sessions.detail.pipelineStatusHeading")}</SectionLabel>
        {pipelineStatus ? (
          <PipelineStatus status={pipelineStatus} />
        ) : pipelineError === "404" ? (
          <EmptyNote>{t("sessions.detail.pipelineNotRun")}</EmptyNote>
        ) : pipelineError === "error" ? (
          <p className={`text-sm ${sy.TEXT_ERR}`}>{t("sessions.detail.pipelineLoadError")}</p>
        ) : null}
      </section>

      {/* ── Role contexts ── */}
      <SessionContexts sessionId={sessionId} />
      <SessionScoringInternals
        sessionId={sessionId}
        pipelineStatus={pipelineStatus}
        onPipelineChanged={() => getPipelineStatus(sessionId).then(setPipelineStatus).catch(() => {})}
      />

      {/* ── Assessment bundle ── */}
      <section className="space-y-3">
        <SectionLabel>{t("sessions.detail.bundleHeading")}</SectionLabel>
        {bundle ? (
          <AssessmentBundleView bundle={bundle} />
        ) : bundleError === "404" ? (
          <EmptyNote>{t("sessions.detail.bundleNotAvailable")}</EmptyNote>
        ) : bundleError === "error" ? (
          <p className={`text-sm ${sy.TEXT_ERR}`}>{t("sessions.detail.bundleLoadError")}</p>
        ) : null}
      </section>

      {/* ── Insight feed (staff view of the latest report) ── */}
      <SessionInsightFeed sessionId={sessionId} />
    </div>
  );
}

function Meta({ label, children }) {
  return (
    <div>
      <p className="section-label rtl:!text-[13px] mb-1.5">{label}</p>
      {children}
    </div>
  );
}

function TimeStat({ label, value }) {
  if (!value) return null;
  return (
    <div>
      <span className="section-label rtl:!text-[13px]">{label}</span>
      <p className="text-sm text-[var(--sy-text)] tabular-nums">{value}</p>
    </div>
  );
}

function SectionLabel({ children }) {
  return (
    <div className="flex items-center gap-3">
      <h2 className={sy.SECTION_TITLE}>{children}</h2>
      <span aria-hidden className="flex-1 h-px bg-[var(--sy-line)]" />
    </div>
  );
}

function EmptyNote({ children }) {
  return (
    <div className="glass-card p-4">
      <p className="text-sm leading-relaxed text-[var(--sy-muted)]">{children}</p>
    </div>
  );
}
