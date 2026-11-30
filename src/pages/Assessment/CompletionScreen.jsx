import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
import { toast } from '@/store/toastStore';
import { normalizeLanguage } from '@/api/userPreferences';
import { useAuth } from '@/hooks/useAuth';
import { defaultAudienceForRole } from '@/lib/reportAudience';
import { fetchReportPdf, saveBlob } from '@/api/reports';
import { isHeldForReview } from '@/lib/reportRelease';
import { Button } from '@/components/ui/button';

export default function CompletionScreen({ sessionId }) {
  const { t, i18n } = useTranslation(['assessment', 'reports']);
  const navigate = useNavigate();
  const { user } = useAuth();
  // The candidate's own report, never the full admin one
  const audience = defaultAudienceForRole(user?.role);
  const [reportReady, setReportReady] = useState(false);
  const [reportId, setReportId] = useState(null);
  const [pdfBlob, setPdfBlob] = useState(null);
  const [checking, setChecking] = useState(true);
  // Held by the release gate: no PDF until a reviewer approves it
  const [underReview, setUnderReview] = useState(false);

  useEffect(() => {
    if (!sessionId) { setChecking(false); return; }

    // Poll for report availability (scoring may take a moment)
    let attempts = 0;
    const maxAttempts = 30;
    const reportLanguage = normalizeLanguage(localStorage.getItem('lang') || i18n.language);
    let cancelled = false;
    let timer;

    async function checkReport() {
      if (cancelled) return;
      try {
        const resp = await api.get(`/reports/session/${sessionId}?language=${reportLanguage}`);
        const reports = resp.data || [];
        const ownReport = reports.find(r => r.audience_type === audience);
        if (ownReport && isHeldForReview(ownReport)) {
          setUnderReview(true);
          setChecking(false);
          return;
        }
        if (ownReport) {
          const blob = await fetchReportPdf(ownReport.id);
          if (cancelled) return;
          setReportId(ownReport.id);
          setPdfBlob(blob);
          setReportReady(true);
          setChecking(false);
          return;
        }
      } catch { /* retry below */ }
      if (cancelled) return;

      attempts++;
      if (attempts < maxAttempts) {
        timer = setTimeout(checkReport, 2000); // retry every 2s
      } else {
        setChecking(false);
      }
    }

    // Wait 2s for scoring to complete, then start checking
    timer = setTimeout(checkReport, 2000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sessionId, i18n.language, audience]);

  async function handleDownloadPdf() {
    if (!reportId) return;
    try {
      const blob = pdfBlob || await fetchReportPdf(reportId);
      saveBlob(blob, `nexus-report-${new Date().toISOString().slice(0, 10)}.pdf`);
    } catch {
      toast.error(t('completion.pdfDownloadFailed'));
    }
  }

  return (
    <div className="max-w-lg mx-auto py-16 text-center px-4">
      <div className="glass-card p-8 space-y-6">
        {/* Success icon */}
        <div className="mx-auto w-16 h-16 rounded-full bg-[var(--sy-pine)] text-[var(--sy-on-pine)] shadow-[var(--sy-shadow-tile)] flex items-center justify-center">
          <svg aria-hidden="true" className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <h2 className="text-[clamp(24px,2.4vw,30px)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--sy-text)]">{t('completion.heading')}</h2>

        <p className="text-[15px] leading-relaxed text-[var(--sy-muted)]">
          {t('completion.body')}
        </p>

        {/* Report status */}
        {checking && (
          <div className="flex items-center justify-center gap-3 py-4">
            <svg aria-hidden="true" className="w-5 h-5 text-[var(--sy-muted)] animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" d="M12 3v3m0 12v3M3 12h3m12 0h3" />
            </svg>
            <p className="text-sm font-semibold text-[var(--sy-muted)]">{t('completion.generatingReport')}</p>
          </div>
        )}

        {reportReady && (
          <div className="space-y-4 py-2">
            {/* Released: pine (DESIGN state mapping) */}
            <div className="flex items-center justify-center gap-2 rounded-[22px] border border-[color-mix(in_srgb,var(--sy-pine-line)_35%,transparent)] bg-[color-mix(in_srgb,var(--sy-pine)_12%,transparent)] px-4 py-3 text-[var(--sy-pine-line)]">
              <svg aria-hidden="true" className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm font-semibold">{t('completion.reportReady')}</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                onClick={() => navigate(`/reports/${sessionId}/${audience}`)}
                className="h-11 rounded-full px-6 border-transparent bg-[var(--sy-ink)] text-[var(--sy-on-ink)] text-[13.5px] font-semibold hover:bg-[var(--sy-ink)] hover:brightness-[1.15] dark:hover:brightness-[.92]"
              >
                <svg aria-hidden="true" className="w-4 h-4 me-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                {t('completion.viewReport')}
              </Button>

              <Button
                onClick={handleDownloadPdf}
                variant="outline"
                className="h-11 rounded-full px-5 border border-[var(--sy-line-2)] bg-[var(--sy-glass)] text-[var(--sy-text)] text-[13.5px] font-semibold hover:bg-[var(--sy-glass-2)] hover:text-[var(--sy-text)]"
              >
                <svg aria-hidden="true" className="w-4 h-4 me-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                {t('completion.downloadPdf')}
              </Button>
            </div>
          </div>
        )}

        {underReview && (
          // Held for review: butter = needs attention, never a verdict
          <div
            className="rounded-[22px] border border-[color-mix(in_srgb,var(--sy-butter)_55%,transparent)] bg-[color-mix(in_srgb,var(--sy-butter)_22%,transparent)] px-5 py-4 space-y-1"
            role="status"
            data-testid="report-under-review"
          >
            <p className="flex items-center justify-center gap-2 text-sm font-semibold text-[var(--sy-text)]">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-[var(--sy-butter)]" />
              {t('reports:viewer.candidateHeld.underReview.title')}
            </p>
            <p className="text-sm text-[var(--sy-muted)]">{t('reports:viewer.candidateHeld.underReview.body')}</p>
          </div>
        )}

        {!checking && !reportReady && !underReview && (
          <div className="py-2">
            <p className="text-sm text-[var(--sy-muted)]">
              {t('completion.reportProcessing')}
            </p>
          </div>
        )}

        <div className="pt-2">
          <Button
            onClick={() => navigate('/dashboard')}
            variant="outline"
            className="h-11 rounded-full px-5 border border-[var(--sy-line-2)] bg-[var(--sy-glass)] text-[var(--sy-text)] text-[13.5px] font-semibold hover:bg-[var(--sy-glass-2)] hover:text-[var(--sy-text)]"
          >
            {t('completion.returnToDashboard')}
          </Button>
        </div>
      </div>
    </div>
  );
}
