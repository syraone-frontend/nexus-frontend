import "./ManualOverrideBanner.css";

const ENGINE_LABELS = {
  context: "Context form",
  domain6: "Domain 6 compute",
  rolefit: "Role-Fit compute",
};

export function ManualOverrideBanner({ engine }) {
  const label = ENGINE_LABELS[engine] || "This page";
  return (
    <div className="mo-banner" role="status">
      <strong>{label} is a manual override.</strong>{" "}
      The system runs Domain 6 and Role-Fit automatically on every assessment submission.
      Use this page only for ad-hoc recalculation or debugging.
    </div>
  );
}
