import { useTranslation } from 'react-i18next';

/**
 * "Candidate Name – Assessment Name": the one format every Insights picker
 * uses so a person with several assessments has distinguishable rows.
 * Both parts wrap (never truncate) and are bidi-isolated so a Latin name
 * in an Arabic page — or the reverse — keeps its own direction.
 * A missing assessment name shows a muted placeholder, never the ID.
 */
export default function CandidateAssessmentName({ name, assessment, className = 'text-sm text-[var(--text-primary)]' }) {
  const { t } = useTranslation('reports');
  const fallback = t('insights.assessmentUnavailable', { defaultValue: 'Assessment name unavailable' });
  return (
    <span className={`${className} break-words leading-snug`} title={`${name} – ${assessment || fallback}`}>
      <bdi>{name}</bdi>
      <span className="text-[var(--text-faint)]"> – </span>
      {assessment
        ? <bdi data-testid="assessment-name" className="text-[var(--text-secondary)]">{assessment}</bdi>
        : <span data-testid="assessment-name-missing" className="text-[var(--text-faint)] italic">{fallback}</span>}
    </span>
  );
}
