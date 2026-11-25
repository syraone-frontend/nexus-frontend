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
      <div className="bg-[var(--surface-base)] border border-[var(--divider)] rounded-lg p-8 space-y-6">
        {/* Success icon */}
        <div className="mx-auto w-16 h-16 rounded-full bg-emerald-400/10 flex items-center justify-center">
          <svg className="w-8 h-8 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>

        <h2 className="text-xl font-bold text-[var(--text-primary)]">{t('completion.heading')}</h2>

        <p className="text-sm text-[var(--text-faint)]">
          {t('completion.body')}
        </p>

        {/* Report status */}
        {checking && (
          <div className="flex items-center justify-center gap-3 py-4">
            <svg className="w-5 h-5 text-[#2DB4A5] animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" d="M12 3v3m0 12v3M3 12h3m12 0h3" />
            </svg>
            <p className="text-sm text-[#2DB4A5]">{t('completion.generatingReport')}</p>
          </div>
        )}

        {reportReady && (
          <div className="space-y-4 py-2">
            <div className="flex items-center justify-center gap-2 text-emerald-400">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm font-medium">{t('completion.reportReady')}</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                onClick={() => navigate(`/reports/${sessionId}/${audience}`)}
                className="bg-[#2DB4A5] text-white hover:bg-[#1A968A] font-semibold"
              >
                <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                {t('completion.viewReport')}
              </Button>

              <Button
                onClick={handleDownloadPdf}
                variant="outline"
                className="border-[#2DB4A5]/30 text-[#2DB4A5] hover:bg-[#2DB4A5]/10"
              >
                <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                {t('completion.downloadPdf')}
              </Button>
            </div>
          </div>
        )}

        {underReview && (
          <div className="py-2 space-y-1" role="status" data-testid="report-under-review">
            <p className="text-sm font-medium text-[var(--text-primary)]">{t('reports:viewer.candidateHeld.underReview.title')}</p>
            <p className="text-sm text-[var(--text-faint)]">{t('reports:viewer.candidateHeld.underReview.body')}</p>
          </div>
        )}

        {!checking && !reportReady && !underReview && (
          <div className="py-2">
            <p className="text-sm text-[var(--text-faint)]">
              {t('completion.reportProcessing')}
            </p>
          </div>
        )}

        <div className="pt-2">
          <Button
            onClick={() => navigate('/dashboard')}
            variant="outline"
            className="border-[var(--divider)] text-[var(--text-faint)] hover:text-[var(--text-primary)]"
          >
            {t('completion.returnToDashboard')}
          </Button>
        </div>
      </div>
    </div>
  );
}
