import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageHeader from '@/components/common/PageHeader';
import * as sy from '../common/syStyles';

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
            className={`group ${sy.TILE} p-[18px] stat-tile hover:bg-[var(--sy-glass-2)] transition-colors`}
          >
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--sy-well)] text-lg text-[var(--sy-text)]">
                {link.icon}
              </span>
              <div>
                <h3 className={sy.CARD_TITLE}>
                  {t(`governance.links.${link.key}.title`)}
                </h3>
                <p className="text-[12.5px] rtl:text-[13.5px] text-[var(--sy-muted)] mt-1 leading-relaxed">
                  {t(`governance.links.${link.key}.description`)}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* V1 use-case restrictions */}
      <div className={`${sy.PANE} p-[22px] space-y-4`}>
        <h2 className={sy.CARD_TITLE}>
          {t('governance.useCaseRestrictions.heading')}
        </h2>
        <div className="space-y-3 text-[13px] rtl:text-[14px] text-[var(--sy-muted)] leading-relaxed">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 text-[var(--sy-butter-ink)]">*</span>
            <p>
              <strong className="font-semibold text-[var(--sy-text)]">
                {t('governance.useCaseRestrictions.developmentalLabel')}
              </strong>
              {' — '}
              {t('governance.useCaseRestrictions.developmentalDescription')}
            </p>
          </div>
          <div className="flex items-start gap-2">
            <span className="mt-0.5 text-[var(--sy-butter-ink)]">*</span>
            <p>
              <strong className="font-semibold text-[var(--sy-text)]">
                {t('governance.useCaseRestrictions.hiringLabel')}
              </strong>
              {' — '}
              {t('governance.useCaseRestrictions.hiringDescription')}
            </p>
          </div>
        </div>
      </div>

      {/* Governance status */}
      <div className={`${sy.PANE} p-[22px] space-y-4`}>
        <h2 className={sy.CARD_TITLE}>
          {t('governance.platformStatus.heading')}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { key: 'consentTracking' },
            { key: 'counterbalancing' },
            { key: 'responseQcFlags' },
            { key: 'auditLogging' },
          ].map((item) => (
            <div key={item.key} className="rounded-[16px] border border-[color:var(--sy-line)] p-3 text-center">
              <div className={sy.STATUS}>
                <span aria-hidden className={sy.DOT} style={sy.dot('pine')} />
                {t('governance.platformStatus.active')}
              </div>
              <div className="text-[12px] rtl:text-[13.5px] text-[var(--sy-muted)] mt-1.5">
                {t(`governance.platformStatus.${item.key}`)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
