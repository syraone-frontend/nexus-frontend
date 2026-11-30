import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

// Keyed by the session's real use_case values (backend app/core/use_cases.py).
// It used to list only 'selection' / 'development', which no session carries,
// so every candidate got the generic text with no use-case disclosure.
const TEMPLATE_KEYS = {
  selection: 'selectionTemplate',
  hiring_support_validated_blueprint: 'selectionTemplate',
  promotion_readiness: 'selectionTemplate',
  succession_planning: 'selectionTemplate',
  development: 'developmentTemplate',
  developmental: 'developmentTemplate',
  coaching: 'developmentTemplate',
  team_development: 'developmentTemplate',
  onboarding: 'developmentTemplate',
  self_reflection: 'developmentTemplate',
  default: 'defaultTemplate',
};

export default function ConsentScreen({ useCase, candidateName, onConsent, isSubmitting }) {
  const { t } = useTranslation('auth');
  const [accepted, setAccepted] = useState(false);
  const templateKey = TEMPLATE_KEYS[useCase] || TEMPLATE_KEYS.default;
  const ns = `consent.${templateKey}`;
  const greeting = candidateName
    ? t('consent.greetingNamed', { name: candidateName })
    : t('consent.greetingAnon');
  const body = t(`${ns}.body`);

  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      <Card className="glass-card gap-0 rounded-[26px] border border-[var(--sy-rim)] bg-[var(--sy-glass)] py-0 shadow-[var(--sy-shadow)] ring-0">
        <CardHeader className="px-6 pt-7 sm:px-8">
          <div className="text-[13.5px] font-semibold text-[var(--sy-muted)] mb-1">{greeting}</div>
          <CardTitle className="text-[clamp(24px,2.4vw,30px)] font-semibold leading-[1.1] tracking-[-0.025em] text-[var(--sy-text)]">{t(`${ns}.title`)}</CardTitle>
          {candidateName && (
            <p className="mt-2 text-[13.5px] text-[var(--sy-muted)]">
              <Trans
                i18nKey="consent.candidateSubline"
                ns="auth"
                components={{ em: <span className="text-[var(--sy-text)] font-semibold" /> }}
              />
            </p>
          )}
        </CardHeader>
        <CardContent className="px-6 pt-5 sm:px-8">
          <div className="prose prose-sm max-w-none">
            {body.split('\n\n').map((paragraph, i) => (
              <p key={i} className="text-[15px] leading-[1.65] text-[var(--sy-muted)] mb-3 whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>
          <label className="flex min-h-11 items-start gap-3 mt-6 p-4 rounded-[14px] border border-[var(--sy-line-2)] bg-[var(--sy-glass-2)] hover:bg-[var(--sy-glass-3)] cursor-pointer transition-colors has-[:checked]:border-[var(--sy-pine-line)]">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 rounded-[7px] accent-[var(--sy-pine)] cursor-pointer"
            />
            <span className="text-[14px] font-semibold leading-snug text-[var(--sy-text)]">
              {t('consent.checkbox')}
            </span>
          </label>
        </CardContent>
        <CardFooter className="justify-end gap-3 border-t-0 bg-transparent px-6 pt-5 pb-7 sm:px-8">
          <Button
            disabled={!accepted || isSubmitting}
            onClick={() => onConsent(true)}
            className="h-11 rounded-full px-6 border-transparent bg-[var(--sy-ink)] text-[var(--sy-on-ink)] text-[13.5px] font-semibold hover:bg-[var(--sy-ink)] hover:brightness-[1.15] dark:hover:brightness-[.92] disabled:opacity-45"
          >
            {isSubmitting ? t('consent.submitting') : t('consent.submit')}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
