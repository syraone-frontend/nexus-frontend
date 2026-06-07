import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getPipelineStatus, getAssessmentBundle, getSessionDetail } from "@/api/sessions";
import { PipelineStatus } from "@/components/PipelineStatus";
import AssessmentBundleView from "./AssessmentBundleView";
import PageHeader from "@/components/common/PageHeader";
import "./SessionDetail.css";

function snakeToCamel(s) {
  return (s || "").replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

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

function fmtDate(iso, lang) {
  if (!iso) return null;
  const locale = lang && lang.startsWith("ar") ? "ar" : "en-US";
  return new Date(iso).toLocaleString(locale, {
    month: "short", day: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export default function SessionDetail() {
  const { sessionId } = useParams();
  const { t, i18n } = useTranslation(["admin", "glossary"]);

  const [detail, setDetail] = useState(null);
  const [pipelineStatus, setPipelineStatus] = useState(null);
  const [pipelineError, setPipelineError] = useState(null);
  const [bundle, setBundle] = useState(null);
  const [bundleError, setBundleError] = useState(null);
  const [loading, setLoading] = useState(true);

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
      .catch((err) => setPipelineError(err?.response?.status === 404 ? "404" : "error"));

    const fetchBundle = getAssessmentBundle(sessionId)
      .then((data) => setBundle(data))
      .catch((err) => setBundleError(err?.response?.status === 404 ? "404" : "error"));

    Promise.all([fetchDetail, fetchPipeline, fetchBundle]).finally(() => setLoading(false));
  }, [sessionId]);

  const statusRaw = (detail?.status || "").toLowerCase();
  const accent = STATUS_ACCENT[statusRaw] || "hsl(186 70% 56%)";
  const statusLabel = detail?.status
    ? t(`glossary:sessionStatus.${snakeToCamel(detail.status)}`, { defaultValue: detail.status.replace(/_/g, " ") })
    : "—";
  const useCaseLabel = detail?.use_case
    ? t(`glossary:useCase.${snakeToCamel(detail.use_case)}`, { defaultValue: detail.use_case.replace(/_/g, " ") })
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
            <TimeStat label={t("sessions.detail.started", { defaultValue: "Started" })} value={fmtDate(detail.started_at, i18n.language)} />
            <TimeStat label={t("sessions.detail.completed", { defaultValue: "Completed" })} value={fmtDate(detail.completed_at, i18n.language)} />
            <TimeStat label={t("sessions.detail.lastActivity", { defaultValue: "Last activity" })} value={fmtDate(detail.last_activity, i18n.language)} />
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
