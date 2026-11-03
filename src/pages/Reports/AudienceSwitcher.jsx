import { useTranslation } from 'react-i18next';

const LABEL_KEYS = {
  admin: 'admin.viewer.audienceSwitcher.admin',
  candidate: 'admin.viewer.audienceSwitcher.candidate',
  assessor: 'admin.viewer.audienceSwitcher.assessor',
  hiring_manager: 'admin.viewer.audienceSwitcher.hiringManager',
};

/**
 * Report view switcher, shared by the standard and cinematic report layouts so
 * it never disappears when moving between views.
 *
 * `audiences` comes from the user's role (lib/reportAudience), not from the
 * view being shown. A role limited to one view gets a fixed label instead of
 * buttons, so the header keeps its shape and the limit is visible.
 */
export default function AudienceSwitcher({ audience, audiences, onChange }) {
  const { t } = useTranslation('reports');
  const ids = audiences?.length ? audiences : [audience];
  const label = (id) => (LABEL_KEYS[id] ? t(LABEL_KEYS[id]) : id);
  const groupLabel = t('admin.viewer.audienceSwitcher.label');

  if (ids.length < 2) {
    return (
      <div
        className="nr-segment is-locked"
        role="group"
        aria-label={groupLabel}
        title={t('admin.viewer.audienceSwitcher.lockedHint')}
        data-testid="audience-switcher"
      >
        <span className="nr-segment-btn is-active">{label(ids[0])}</span>
      </div>
    );
  }

  return (
    <div className="nr-segment" role="group" aria-label={groupLabel} data-testid="audience-switcher">
      {ids.map((id) => (
        <button
          key={id}
          type="button"
          className={`nr-segment-btn ${id === audience ? 'is-active' : ''}`}
          aria-pressed={id === audience}
          onClick={() => onChange(id)}
        >
          {label(id)}
        </button>
      ))}
    </div>
  );
}
