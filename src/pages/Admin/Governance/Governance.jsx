import { Link } from 'react-router-dom';
import PageHeader from '@/components/common/PageHeader';

const LINKS = [
  {
    title: 'QC Review',
    description: 'Review governance flags, validity indicators, and response quality for scored sessions.',
    path: '/admin/qc',
    icon: '\u2690',
  },
  {
    title: 'Assessments',
    description: 'Manage assessment templates that define how constructs map to job requirements.',
    path: '/admin/blueprints',
    icon: '\u2692',
  },
  {
    title: 'Scoring Dashboard',
    description: 'Trigger scoring runs and review domain/facet-level results.',
    path: '/admin/scoring',
    icon: '\u2699',
  },
  {
    title: 'Analytics',
    description: 'Platform-wide analytics, item statistics, and reliability metrics.',
    path: '/admin/analytics',
    icon: '\u2616',
  },
];

export default function Governance() {
  return (
    <div className="space-y-8">
      <PageHeader title="Governance Overview" subtitle="Platform governance tools, quality controls, and compliance information." glowColor="rose" />

      {/* Quick links */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {LINKS.map((link) => (
          <Link
            key={link.path}
            to={link.path}
            className="group rounded-xl bg-transparent border border-[var(--divider)] p-5 hover:bg-transparent hover:border-[var(--divider)] transition-all"
          >
            <div className="flex items-start gap-3">
              <span className="text-xl opacity-40 group-hover:opacity-70 transition-opacity">
                {link.icon}
              </span>
              <div>
                <h3 className="text-sm font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">
                  {link.title}
                </h3>
                <p className="text-xs text-[var(--text-faint)] mt-1 leading-relaxed">
                  {link.description}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* V1 use-case restrictions */}
      <div className="rounded-xl bg-transparent border border-[var(--divider)] p-6 space-y-4">
        <h2 className="text-sm font-semibold text-[var(--text-secondary)]">V1 Use-Case Restrictions</h2>
        <div className="space-y-3 text-xs text-[var(--text-faint)] leading-relaxed">
          <div className="flex items-start gap-2">
            <span className="text-amber-400/60 mt-0.5">*</span>
            <p>
              <strong className="text-[var(--text-muted)]">Developmental</strong> — Full access to all
              domain scores, facet breakdowns, and narrative feedback. No cut-score gating.
            </p>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-amber-400/60 mt-0.5">*</span>
            <p>
              <strong className="text-[var(--text-muted)]">Hiring Support (Validated Blueprint)</strong> —
              Scores are gated through a validated blueprint. Role-fit indicators require an
              approved blueprint with established validity evidence.
            </p>
          </div>
        </div>
      </div>

      {/* Governance status */}
      <div className="rounded-xl bg-transparent border border-[var(--divider)] p-6 space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-secondary)]">Platform Governance Status</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Consent tracking', status: 'Active' },
            { label: 'Counterbalancing', status: 'Active' },
            { label: 'Response QC flags', status: 'Active' },
            { label: 'Audit logging', status: 'Active' },
          ].map((item) => (
            <div key={item.label} className="text-center">
              <div className="text-xs text-emerald-400/70 font-medium">{item.status}</div>
              <div className="text-[11px] text-[var(--text-faint)] mt-0.5">{item.label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
