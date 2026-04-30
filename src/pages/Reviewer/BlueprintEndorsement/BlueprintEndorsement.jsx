// /home/rashash/assesment/assesment/frontend/src/pages/Reviewer/BlueprintEndorsement/BlueprintEndorsement.jsx
import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api from "@/lib/http";

const VOTE_LABEL = { endorse: "Endorse", reject: "Reject", abstain: "Abstain" };

export default function BlueprintEndorsement() {
  const { t } = useTranslation('reports');
  // TODO(i18n): Reviewer voting UI, rationale fields, and dimension labels remain in English.
  // Reading t() keeps the import marked as used so build stays clean.
  void t;
  const { id } = useParams();
  const [bp, setBp] = useState(null);
  const [myReviewer, setMyReviewer] = useState(null);
  const [votes, setVotes] = useState({});  // {dim_id: {vote, rationale}}
  const [agreement, setAgreement] = useState(null);
  const [error, setError] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => { load(); }, [id]);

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
        setError("You are not invited to review this blueprint.");
        return;
      }
      setMyReviewer(me);
      if (me.status === "submitted") {
        setSubmitted(true);
        try {
          const a = await api.get(`/blueprints/${id}/agreement`);
          setAgreement(a.data);
        } catch (_) {}
      }
      // Initialize vote state from existing endorsements (if any) or blank
      const init = {};
      for (const d of blueprint.dimensions || []) {
        if (d.excluded) continue;
        init[d.dimension_id] = { vote: "endorse", rationale: "" };
      }
      setVotes(init);
    } catch (e) {
      setError(e.response?.data?.detail || e.message);
    }
  }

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
      setError(e.response?.data?.detail || e.message);
    }
  }

  async function withdraw() {
    if (!confirm("Withdraw your endorsement? This cannot be undone.")) return;
    await api.post(`/reviewers/${myReviewer.id}/withdraw`);
    await load();
  }

  if (!bp) return <div className="p-6 text-zinc-300">Loading…</div>;

  const dims = (bp.dimensions || []).filter(d => !d.excluded);

  return (
    <div className="p-6 max-w-3xl mx-auto text-zinc-200">
      <Link to="/" className="text-sm text-zinc-400">← Home</Link>
      <h1 className="text-2xl font-bold mt-2">{bp.role_title}</h1>
      <div className="text-sm text-zinc-400 mb-6">
        {bp.blueprint_code} · {bp.job_family} · {bp.role_level}
      </div>

      {!myReviewer && (
        <div className="p-4 rounded bg-rose-900/40 border border-rose-700">
          {error || "You are not invited to review this blueprint."}
        </div>
      )}

      {myReviewer && !submitted && (
        <>
          <div className="mb-4 text-sm text-zinc-300">
            For each dimension below, mark whether it is important for this role.
            Your endorsement is one-shot — once submitted, you cannot edit.
          </div>
          <table className="w-full mb-4">
            <thead className="text-xs text-zinc-400 border-b border-zinc-700">
              <tr><th className="text-left py-2">Dimension</th><th className="text-left">Vote</th><th className="text-left">Rationale (optional)</th></tr>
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
                      {Object.entries(VOTE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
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
          {error && <div className="mb-3 text-rose-300 text-sm">{JSON.stringify(error)}</div>}
          <button onClick={submit}
                  className="px-4 py-2 rounded bg-emerald-700 hover:bg-emerald-600">
            Submit endorsement
          </button>
        </>
      )}

      {submitted && (
        <>
          <div className="mb-4 p-3 rounded bg-emerald-900/40 border border-emerald-700">
            Your endorsement has been recorded. Thank you.
          </div>
          {agreement && agreement.submitted_reviewer_count >= 2 ? (
            <>
              <h2 className="text-lg font-semibold mb-2">Aggregated Agreement</h2>
              <div className="text-sm text-zinc-400 mb-3">
                Mean A̅: <strong>{agreement.mean_A?.toFixed(3)}</strong>
                <span className="ml-2">({agreement.submitted_reviewer_count} reviewers)</span>
              </div>
              <table className="w-full text-sm">
                <thead className="text-xs text-zinc-400 border-b border-zinc-700">
                  <tr><th className="text-left">Dim</th><th>A_d</th><th>Endorse</th><th>Reject</th><th>Abstain</th></tr>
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
            <p className="text-zinc-400 text-sm">Aggregate view will appear once another reviewer submits.</p>
          )}
          <button onClick={withdraw}
                  className="mt-6 px-3 py-1 rounded text-xs text-rose-300 border border-rose-700">
            Withdraw endorsement
          </button>
        </>
      )}
    </div>
  );
}
