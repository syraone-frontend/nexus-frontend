import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getPipelineStatus, getAssessmentBundle } from "@/api/sessions";
import { PipelineStatus } from "@/components/PipelineStatus";
import AssessmentBundleView from "./AssessmentBundleView";
import "./SessionDetail.css";

export default function SessionDetail() {
  const { sessionId } = useParams();

  const [pipelineStatus, setPipelineStatus] = useState(null);
  const [pipelineError, setPipelineError]   = useState(null); // "404" | "error" | null
  const [bundle, setBundle]                 = useState(null);
  const [bundleError, setBundleError]       = useState(null); // "404" | "error" | null
  const [loading, setLoading]               = useState(true);

  useEffect(() => {
    if (!sessionId) return;

    setLoading(true);
    setPipelineStatus(null);
    setPipelineError(null);
    setBundle(null);
    setBundleError(null);

    const fetchPipeline = getPipelineStatus(sessionId)
      .then((data) => setPipelineStatus(data))
      .catch((err) => {
        if (err?.response?.status === 404) {
          setPipelineError("404");
        } else {
          setPipelineError("error");
        }
      });

    const fetchBundle = getAssessmentBundle(sessionId)
      .then((data) => setBundle(data))
      .catch((err) => {
        if (err?.response?.status === 404) {
          setBundleError("404");
        } else {
          setBundleError("error");
        }
      });

    Promise.all([fetchPipeline, fetchBundle]).finally(() => setLoading(false));
  }, [sessionId]);

  return (
    <div className="sd-root">
      {/* Header */}
      <header className="sd-header">
        <h1 className="sd-title">Session Detail</h1>
        <span className="sd-session-id">{sessionId}</span>
      </header>

      {loading && <p className="sd-loading">Loading…</p>}

      {/* Pipeline Status section */}
      <section className="sd-section">
        <h2 className="sd-section-title">PIPELINE STATUS</h2>
        {pipelineStatus ? (
          <PipelineStatus status={pipelineStatus} />
        ) : pipelineError === "404" ? (
          <p className="sd-muted">
            Pipeline has not run yet — it triggers when the candidate submits.
          </p>
        ) : pipelineError === "error" ? (
          <p className="sd-error">Could not load pipeline status.</p>
        ) : null}
      </section>

      {/* Assessment Bundle section */}
      <section className="sd-section">
        <h2 className="sd-section-title">ASSESSMENT BUNDLE</h2>
        {bundle ? (
          <AssessmentBundleView bundle={bundle} />
        ) : bundleError === "404" ? (
          <p className="sd-muted">
            Bundle not available yet. The candidate may not have submitted, or the
            pipeline did not run.
          </p>
        ) : bundleError === "error" ? (
          <p className="sd-error">Could not load bundle.</p>
        ) : null}
      </section>
    </div>
  );
}
