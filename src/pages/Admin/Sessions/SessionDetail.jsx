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

// Status → accent colour + lifecycle copy. Keys mirror SessionStatus enum.
const STATUS_ACCENT = {
  not_started: "hsl(42 95% 57%)",   // amber — waiting
  in_progress: "hsl(199 89% 60%)",  // sky — active
  active: "hsl(199 89% 60%)",
  started: "hsl(199 89% 60%)",
  completed: "hsl(152 72% 47%)",    // signal green — done
  finished: "hsl(152 72% 47%)",
  scored: "hsl(152 72% 47%)",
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
  const accent = STATUS_ACCENT[statusRaw] || "hsl(186 70% 56%)";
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
        <p className="text-sm text-[var(--text-faint)]">{t("sessions.detail.loading")}</p>
      )}

      {/* ── Overview ── */}
      {detail && (
        <section className="glass-card p-6 space-y-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono uppercase tracking-[0.18em]"
              style={{ color: accent, background: `${accent}1a`, border: `1px solid ${accent}55` }}
            >
              <span style={{ width: 7, height: 7, borderRadius: 999, background: accent, boxShadow: `0 0 8px ${accent}` }} />
              {statusLabel}
            </span>
            <Link to="/admin/sessions" className="text-xs text-cyan-400 hover:text-cyan-300 uppercase tracking-widest font-mono">
              {t("sessions.detail.allSessions", { defaultValue: "All sessions" })}
            </Link>
          </div>

          {banner && (
            <p className="text-sm leading-relaxed text-[var(--text-secondary)] border-l-2 pl-3" style={{ borderColor: accent }}>
              {banner}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
            <Meta label={t("sessions.detail.candidate", { defaultValue: "Candidate" })}>
              <p className="text-base text-[var(--text-primary)]">{detail.candidate_name || "—"}</p>
              {detail.candidate_email && (
                <p className="text-xs text-[var(--text-faint)] font-mono mt-0.5">{detail.candidate_email}</p>
              )}
            </Meta>
            <Meta label={t("sessions.detail.assessment", { defaultValue: "Assessment" })}>
              <p className="text-base text-[var(--text-primary)]">{detail.form_name || "—"}</p>
              {detail.form_version && (
                <p className="text-xs text-[var(--text-faint)] font-mono mt-0.5">v{detail.form_version}</p>
              )}
            </Meta>
            <Meta label={t("sessions.detail.useCaseLabel", { defaultValue: "Use case" })}>
              <p className="text-base text-[var(--text-primary)] capitalize">{useCaseLabel}</p>
            </Meta>
            <Meta label={t("sessions.detail.progress", { defaultValue: "Progress" })}>
              <div className="flex items-center gap-3">
                <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: accent, transition: "width 0.4s" }} />
                </div>
                <span className="text-sm font-mono tabular-nums text-[var(--text-secondary)]">{pct}%</span>
              </div>
              <p className="text-xs text-[var(--text-faint)] font-mono mt-1">
                {t("sessions.detail.itemsAnswered", { defaultValue: "{{answered}} of {{total}} items", answered, total })}
              </p>
            </Meta>
          </div>

          {/* Timeline — only the timestamps that exist */}
          <div className="flex flex-wrap gap-x-8 gap-y-2 pt-1 border-t border-[var(--divider)]">
            <TimeStat label={t("sessions.detail.started", { defaultValue: "Started" })} value={formatDateTime(detail.started_at, i18n.language)} />
            <TimeStat label={t("sessions.detail.completed", { defaultValue: "Completed" })} value={formatDateTime(detail.completed_at, i18n.language)} />
            <TimeStat label={t("sessions.detail.lastActivity", { defaultValue: "Last activity" })} value={formatDateTime(detail.last_activity, i18n.language)} />
          </div>
        </section>
      )}

      {detail && (
        <section className="glass-card p-6 space-y-4">
          <SectionLabel>{t('sessions.detail.manageHeading', { defaultValue: 'Manage' })}</SectionLabel>
          {actionError && <p className="text-sm text-rose-300">{actionError}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--text-faint)]">
                {t('sessions.detail.useCaseLabel', { defaultValue: 'Use case' })}
              </span>
              <select value={editUseCase} onChange={(e) => setEditUseCase(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded bg-[var(--surface-raised)] border border-[var(--divider-strong)] text-sm">
                {/* PRD §0.4 V1 use cases, plus the session's own value so a
                    legacy session still shows what it has. */}
                {[...new Set(['developmental', 'hiring_support_validated_blueprint', editUseCase].filter(Boolean))].map((u) => (
                  <option key={u} value={u}>{glossaryLabel(t, 'useCase', u)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--text-faint)]">
                {t('sessions.detail.candidate', { defaultValue: 'Candidate' })}
              </span>
              <input value={editName} onChange={(e) => setEditName(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded bg-[var(--surface-raised)] border border-[var(--divider-strong)] text-sm" />
              <input value={editEmail} onChange={(e) => setEditEmail(e.target.value)}
                className="mt-2 w-full px-3 py-2 rounded bg-[var(--surface-raised)] border border-[var(--divider-strong)] text-sm" />
              <span className="text-[10px] text-[var(--text-faint)]">
                {t('sessions.detail.candidateEditNote', { defaultValue: 'Editing the candidate changes them across every session.' })}
              </span>
            </label>
          </div>
          <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--divider)]">
            <button onClick={saveEdits} disabled={savingEdit}
              className="px-3 py-1.5 text-sm rounded bg-cyan-500/20 text-cyan-200 border border-cyan-400/30">
              {savingEdit ? t('sessions.detail.saving', { defaultValue: 'Saving…' }) : t('sessions.detail.saveEdits', { defaultValue: 'Save changes' })}
            </button>
            {['completed','voided','expired'].includes((detail.status || '').toLowerCase()) && (
              <button onClick={async () => { if (await confirmDialog(t('sessions.confirm.reopen', { defaultValue: 'Reopen this session back to in-progress?' }))) lifecycle('reopen'); }}
                className="px-3 py-1.5 text-sm rounded text-sky-300 border border-sky-400/30">
                {t('sessions.actions.reopen', { defaultValue: 'Reopen' })}
              </button>
            )}
            {['not_started','in_progress','paused'].includes((detail.status || '').toLowerCase()) && (
              <button onClick={async () => { if (await confirmDialog(t('sessions.confirm.reset', { defaultValue: 'Reset and erase all responses?' }), { destructive: true })) lifecycle('reset'); }}
                className="px-3 py-1.5 text-sm rounded text-amber-300 border border-amber-400/30">
                {t('sessions.actions.reset', { defaultValue: 'Reset' })}
              </button>
            )}
            <button onClick={async () => { if (await confirmDialog(t('sessions.confirm.void', { defaultValue: 'Permanently delete this session? This cannot be undone.' }), { destructive: true })) lifecycle('void'); }}
              className="px-3 py-1.5 text-sm rounded text-rose-300 border border-rose-400/30">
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
          <p className="text-sm text-rose-300">{t("sessions.detail.pipelineLoadError")}</p>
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
          <p className="text-sm text-rose-300">{t("sessions.detail.bundleLoadError")}</p>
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
      <p className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.2em] font-mono mb-1.5">{label}</p>
      {children}
    </div>
  );
}

function TimeStat({ label, value }) {
  if (!value) return null;
  return (
    <div>
      <span className="text-[10px] text-[var(--text-faint)] uppercase tracking-[0.18em] font-mono">{label}</span>
      <p className="text-sm text-[var(--text-secondary)]">{value}</p>
    </div>
  );
}

function SectionLabel({ children }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden style={{ width: 6, height: 6, borderRadius: 999, background: "hsl(185 90% 52%)", boxShadow: "0 0 10px hsl(185 90% 52%)" }} />
      <h2 className="text-[11px] text-[var(--text-secondary)] uppercase tracking-[0.24em] font-mono">{children}</h2>
      <span aria-hidden className="flex-1 h-px" style={{ background: "linear-gradient(90deg, rgba(148,163,184,0.28), transparent)" }} />
    </div>
  );
}

function EmptyNote({ children }) {
  return (
    <div className="glass-card p-4">
      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">{children}</p>
    </div>
  );
}
