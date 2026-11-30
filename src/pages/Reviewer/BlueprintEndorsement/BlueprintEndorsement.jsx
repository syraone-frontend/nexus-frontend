// /home/rashash/assesment/assesment/frontend/src/pages/Reviewer/BlueprintEndorsement/BlueprintEndorsement.jsx
import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { translateError } from "@/lib/http";
import { confirmDialog } from "@/store/confirmStore";
import { nsLabel } from "@/i18n/enumLabel";
import * as sy from '../../Admin/common/syStyles';

const VOTE_KEYS = ["endorse", "reject", "abstain"];

export default function BlueprintEndorsement() {
  const { t } = useTranslation('reports');
  const { id } = useParams();
  const [bp, setBp] = useState(null);
  const [myReviewer, setMyReviewer] = useState(null);
  const [votes, setVotes] = useState({});  // {dim_id: {vote, rationale}}
  const [agreement, setAgreement] = useState(null);
  const [error, setError] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  async function load() {
    setError(null);
    try {
      const bpResp = await api.get(`/blueprints/${id}`);
      const blueprint = bpResp.data;
      setBp(blueprint);

      const [reviewersResp, meResp] = await Promise.all([
        api.get(`/blueprints/${id}/reviewers`),
        api.get("/auth/me"),
      ]);
      const reviewers = reviewersResp.data;
      const myUserId = String(meResp.data.id);
      const me = reviewers.find(
        r => String(r.user_id) === myUserId && r.status !== "withdrawn"
      );
      if (!me) {
        setError(t('reviewer.notInvited'));
        return;
      }
      setMyReviewer(me);
      if (me.status === "submitted") {
        setSubmitted(true);
        try {
          const a = await api.get(`/blueprints/${id}/agreement`);
          setAgreement(a.data);
        } catch {
          // agreement not yet available (needs >=2 reviewers); ignore and leave it null
        }
      }
      // Initialize vote state from existing endorsements (if any) or blank
      const init = {};
      for (const d of blueprint.dimensions || []) {
        if (d.excluded) continue;
        init[d.dimension_id] = { vote: "endorse", rationale: "" };
      }
      setVotes(init);
    } catch (e) {
      setError(translateError(e));
    }
  }

  // Intentional sync-on-mount/id-change: load() performs async API fetches and sets
  // state when they resolve (external-system synchronization, not a derivable value).
  // eslint-disable-next-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [id]);

  function setVote(dim, key, val) {
    setVotes(v => ({ ...v, [dim]: { ...v[dim], [key]: val } }));
  }

  async function submit() {
    setError(null);
    const endorsements = Object.entries(votes).map(([dim, v]) => ({
      dimension_id: dim,
      vote: v.vote,
      rationale: v.rationale || null,
    }));
    try {
      await api.post(`/reviewers/${myReviewer.id}/endorsements`, { endorsements });
      setSubmitted(true);
      const a = await api.get(`/blueprints/${id}/agreement`);
      setAgreement(a.data);
    } catch (e) {
      setError(translateError(e));
    }
  }

  async function withdraw() {
    if (!(await confirmDialog(t('reviewer.actions.withdrawConfirm'), { destructive: true }))) return;
    await api.post(`/reviewers/${myReviewer.id}/withdraw`);
    await load();
  }

  if (!bp) return <div className="p-6 text-[var(--sy-muted)]">{t('reviewer.loading')}</div>;

  const dims = (bp.dimensions || []).filter(d => !d.excluded);

  return (
    <div className="p-6 max-w-3xl mx-auto text-[var(--sy-text)]">
      <Link to="/" className={sy.BTN_GHOST_SM}>{t('reviewer.home')}</Link>
      <h1 className={`${sy.PAGE_TITLE} mt-5`}>{bp.role_title}</h1>
      <div className="text-[13.5px] text-[var(--sy-muted)] mt-2 mb-6">
        {bp.blueprint_code} · {nsLabel(t, 'admin', 'contextForm.jobFamily', bp.job_family)} · {nsLabel(t, 'admin', 'contextForm.jobLevel', bp.role_level)}
      </div>

      {!myReviewer && (
        <div className={sy.BANNER_ERR}>
          {error || t('reviewer.notInvited')}
        </div>
      )}

      {myReviewer && !submitted && (
        <>
          <div className="mb-4 text-sm text-[var(--sy-muted)]">
            {t('reviewer.instructions')}
          </div>
          <div className={`${sy.TABLE_WRAP} mb-5 overflow-x-auto`}>
          <table className="w-full text-[13.5px]">
            <thead className="text-[12px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)] border-b border-[color:var(--sy-line)]">
              <tr><th className="text-start px-3 py-2.5">{t('reviewer.table.dimension')}</th><th className="text-start px-3 py-2.5">{t('reviewer.table.vote')}</th><th className="text-start px-3 py-2.5">{t('reviewer.table.rationale')}</th></tr>
            </thead>
            <tbody>
              {dims.map(d => (
                <tr key={d.dimension_id} className="border-t border-[color:var(--sy-line)] hover:bg-[var(--sy-well)]">
                  <td className="px-3 py-3 text-[var(--sy-text)] font-mono">{d.dimension_id}</td>
                  <td className="px-3 py-3">
                    <select
                      value={votes[d.dimension_id]?.vote || "endorse"}
                      onChange={e => setVote(d.dimension_id, "vote", e.target.value)}
                      className="min-h-[38px] rounded-[12px] border border-[color:var(--sy-line-2)] bg-[var(--sy-glass-2)] px-3 text-sm text-[var(--sy-text)] outline-none focus:border-[color:var(--sy-text)]"
                    >
                      {VOTE_KEYS.map((k) => <option key={k} value={k}>{t(`reviewer.vote.${k}`)}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-3">
                    <input
                      value={votes[d.dimension_id]?.rationale || ""}
                      onChange={e => setVote(d.dimension_id, "rationale", e.target.value)}
                      className="w-full min-h-[38px] rounded-[12px] border border-[color:var(--sy-line-2)] bg-[var(--sy-glass-2)] px-3 text-sm text-[var(--sy-text)] outline-none focus:border-[color:var(--sy-text)]"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          {error && <div className={`mb-3 text-sm ${sy.TEXT_ERR}`}>{typeof error === 'string' ? error : JSON.stringify(error)}</div>}
          <button onClick={submit}
                  className={sy.BTN_INK}>
            {t('reviewer.actions.submit')}
          </button>
        </>
      )}

      {submitted && (
        <>
          <div className={`mb-4 ${sy.BANNER_OK}`}>
            {t('reviewer.submitted.thanks')}
          </div>
          {agreement && agreement.submitted_reviewer_count >= 2 ? (
            <>
              <h2 className={`${sy.SECTION_TITLE} mb-2`}>{t('reviewer.submitted.agreementHeading')}</h2>
              <div className="text-sm text-[var(--sy-muted)] mb-3">
                {t('reviewer.submitted.meanLabel')} <strong className="tabular-nums text-[var(--sy-text)]">{agreement.mean_A?.toFixed(3)}</strong>
                <span className="ms-2">{t('reviewer.submitted.reviewerCount', { count: agreement.submitted_reviewer_count })}</span>
              </div>
              <div className={`${sy.TABLE_WRAP} overflow-x-auto`}>
              <table className="w-full text-[13.5px]">
                <thead className="text-[12px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)] border-b border-[color:var(--sy-line)]">
                  <tr><th className="text-start px-3 py-2.5">{t('reviewer.agreement.dim')}</th><th className="px-3 py-2.5">{t('reviewer.agreement.ad')}</th><th className="px-3 py-2.5">{t('reviewer.agreement.endorse')}</th><th className="px-3 py-2.5">{t('reviewer.agreement.reject')}</th><th className="px-3 py-2.5">{t('reviewer.agreement.abstain')}</th></tr>
                </thead>
                <tbody>
                  {Object.entries(agreement.per_dimension).map(([dim, b]) => (
                    <tr key={dim} className="border-t border-[color:var(--sy-line)] hover:bg-[var(--sy-well)]">
                      <td className="px-3 py-3 font-mono">{dim}</td>
                      <td className="px-3 py-3 text-center tabular-nums">{b.A_d.toFixed(2)}</td>
                      <td className="px-3 py-3 text-center tabular-nums">{b.endorse}</td>
                      <td className="px-3 py-3 text-center tabular-nums">{b.reject}</td>
                      <td className="px-3 py-3 text-center tabular-nums">{b.abstain}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </>
          ) : (
            <p className="text-[var(--sy-muted)] text-sm">{t('reviewer.submitted.waitingForOthers')}</p>
          )}
          <button onClick={withdraw}
                  className={`mt-6 ${sy.BTN_GHOST_SM} text-[var(--sy-bad)] hover:text-[var(--sy-bad)]`}>
            {t('reviewer.actions.withdraw')}
          </button>
        </>
      )}
    </div>
  );
}
