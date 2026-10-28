// /home/rashash/assesment/assesment/frontend/src/pages/Reviewer/BlueprintEndorsement/BlueprintEndorsement.jsx
import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { translateError } from "@/lib/http";
import { confirmDialog } from "@/store/confirmStore";
import { nsLabel } from "@/i18n/enumLabel";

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

  if (!bp) return <div className="p-6 text-zinc-300">{t('reviewer.loading')}</div>;

  const dims = (bp.dimensions || []).filter(d => !d.excluded);

  return (
    <div className="p-6 max-w-3xl mx-auto text-zinc-200">
      <Link to="/" className="text-sm text-zinc-400">{t('reviewer.home')}</Link>
      <h1 className="text-2xl font-bold mt-2">{bp.role_title}</h1>
      <div className="text-sm text-zinc-400 mb-6">
        {bp.blueprint_code} · {nsLabel(t, 'admin', 'contextForm.jobFamily', bp.job_family)} · {nsLabel(t, 'admin', 'contextForm.jobLevel', bp.role_level)}
      </div>

      {!myReviewer && (
        <div className="p-4 rounded bg-rose-900/40 border border-rose-700">
          {error || t('reviewer.notInvited')}
        </div>
      )}

      {myReviewer && !submitted && (
        <>
          <div className="mb-4 text-sm text-zinc-300">
            {t('reviewer.instructions')}
          </div>
          <table className="w-full mb-4">
            <thead className="text-xs text-zinc-400 border-b border-zinc-700">
              <tr><th className="text-left py-2">{t('reviewer.table.dimension')}</th><th className="text-left">{t('reviewer.table.vote')}</th><th className="text-left">{t('reviewer.table.rationale')}</th></tr>
            </thead>
            <tbody>
              {dims.map(d => (
                <tr key={d.dimension_id} className="border-t border-zinc-800">
                  <td className="py-2 text-zinc-200 font-mono">{d.dimension_id}</td>
                  <td>
                    <select
                      value={votes[d.dimension_id]?.vote || "endorse"}
                      onChange={e => setVote(d.dimension_id, "vote", e.target.value)}
                      className="bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-sm"
                    >
                      {VOTE_KEYS.map((k) => <option key={k} value={k}>{t(`reviewer.vote.${k}`)}</option>)}
                    </select>
                  </td>
                  <td>
                    <input
                      value={votes[d.dimension_id]?.rationale || ""}
                      onChange={e => setVote(d.dimension_id, "rationale", e.target.value)}
                      className="w-full bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-sm"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {error && <div className="mb-3 text-rose-300 text-sm">{typeof error === 'string' ? error : JSON.stringify(error)}</div>}
          <button onClick={submit}
                  className="px-4 py-2 rounded bg-emerald-700 hover:bg-emerald-600">
            {t('reviewer.actions.submit')}
          </button>
        </>
      )}

      {submitted && (
        <>
          <div className="mb-4 p-3 rounded bg-emerald-900/40 border border-emerald-700">
            {t('reviewer.submitted.thanks')}
          </div>
          {agreement && agreement.submitted_reviewer_count >= 2 ? (
            <>
              <h2 className="text-lg font-semibold mb-2">{t('reviewer.submitted.agreementHeading')}</h2>
              <div className="text-sm text-zinc-400 mb-3">
                {t('reviewer.submitted.meanLabel')} <strong>{agreement.mean_A?.toFixed(3)}</strong>
                <span className="ml-2">{t('reviewer.submitted.reviewerCount', { count: agreement.submitted_reviewer_count })}</span>
              </div>
              <table className="w-full text-sm">
                <thead className="text-xs text-zinc-400 border-b border-zinc-700">
                  <tr><th className="text-left">{t('reviewer.agreement.dim')}</th><th>{t('reviewer.agreement.ad')}</th><th>{t('reviewer.agreement.endorse')}</th><th>{t('reviewer.agreement.reject')}</th><th>{t('reviewer.agreement.abstain')}</th></tr>
                </thead>
                <tbody>
                  {Object.entries(agreement.per_dimension).map(([dim, b]) => (
                    <tr key={dim} className="border-t border-zinc-800">
                      <td className="py-1 font-mono">{dim}</td>
                      <td className="text-center">{b.A_d.toFixed(2)}</td>
                      <td className="text-center">{b.endorse}</td>
                      <td className="text-center">{b.reject}</td>
                      <td className="text-center">{b.abstain}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : (
            <p className="text-zinc-400 text-sm">{t('reviewer.submitted.waitingForOthers')}</p>
          )}
          <button onClick={withdraw}
                  className="mt-6 px-3 py-1 rounded text-xs text-rose-300 border border-rose-700">
            {t('reviewer.actions.withdraw')}
          </button>
        </>
      )}
    </div>
  );
}
