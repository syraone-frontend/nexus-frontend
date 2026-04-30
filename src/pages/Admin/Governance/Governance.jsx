import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageHeader from '@/components/common/PageHeader';

const LINKS = [
  { key: 'qcReview', path: '/admin/qc', icon: '⚐' },
  { key: 'assessments', path: '/admin/blueprints', icon: '⚒' },
  { key: 'scoringDashboard', path: '/admin/scoring', icon: '⚙' },
  { key: 'analytics', path: '/admin/analytics', icon: '☖' },
];

export default function Governance() {
  const { t } = useTranslation('admin');

  return (
    <div className="space-y-8">
      <PageHeader
        title={t('governance.title')}
        subtitle={t('governance.subtitle')}
        glowColor="rose"
      />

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
                  {t(`governance.links.${link.key}.title`)}
                </h3>
                <p className="text-xs text-[var(--text-faint)] mt-1 leading-relaxed">
                  {t(`governance.links.${link.key}.description`)}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* V1 use-case restrictions */}
      <div className="rounded-xl bg-transparent border border-[var(--divider)] p-6 space-y-4">
        <h2 className="text-sm font-semibold text-[var(--text-secondary)]">
          {t('governance.useCaseRestrictions.heading')}
        </h2>
        <div className="space-y-3 text-xs text-[var(--text-faint)] leading-relaxed">
          <div className="flex items-start gap-2">
            <span className="text-amber-400/60 mt-0.5">*</span>
            <p>
              <strong className="text-[var(--text-muted)]">
                {t('governance.useCaseRestrictions.developmentalLabel')}
              </strong>
              {' — '}
              {t('governance.useCaseRestrictions.developmentalDescription')}
            </p>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-amber-400/60 mt-0.5">*</span>
            <p>
              <strong className="text-[var(--text-muted)]">
                {t('governance.useCaseRestrictions.hiringLabel')}
              </strong>
              {' — '}
              {t('governance.useCaseRestrictions.hiringDescription')}
            </p>
          </div>
        </div>
      </div>

      {/* Governance status */}
      <div className="rounded-xl bg-transparent border border-[var(--divider)] p-6 space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-secondary)]">
          {t('governance.platformStatus.heading')}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { key: 'consentTracking' },
            { key: 'counterbalancing' },
            { key: 'responseQcFlags' },
            { key: 'auditLogging' },
          ].map((item) => (
            <div key={item.key} className="text-center">
              <div className="text-xs text-emerald-400/70 font-medium">
                {t('governance.platformStatus.active')}
              </div>
              <div className="text-[11px] text-[var(--text-faint)] mt-0.5">
                {t(`governance.platformStatus.${item.key}`)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
