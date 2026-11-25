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
    <div className="max-w-2xl mx-auto py-8 px-4">
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader>
          <div className="text-sm uppercase tracking-wider text-cyan-300/80 mb-2">{greeting}</div>
          <CardTitle className="text-xl text-[var(--text-primary)]">{t(`${ns}.title`)}</CardTitle>
          {candidateName && (
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              <Trans
                i18nKey="consent.candidateSubline"
                ns="auth"
                components={{ em: <span className="text-[var(--text-primary)] font-medium" /> }}
              />
            </p>
          )}
        </CardHeader>
        <CardContent>
          <div className="prose prose-sm max-w-none">
            {body.split('\n\n').map((paragraph, i) => (
              <p key={i} className="text-sm leading-relaxed text-[var(--text-muted)] mb-3 whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>
          <label className="flex items-start gap-3 mt-6 p-3 rounded-lg border border-[var(--divider)] hover:bg-purple-500/10 hover:border-purple-400/20 hover:shadow-[0_4px_20px_rgba(168,85,247,0.15)] hover:-translate-y-0.5 cursor-pointer transition-all duration-300">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-cyan-400"
            />
            <span className="text-sm font-medium text-[var(--text-secondary)]">
              {t('consent.checkbox')}
            </span>
          </label>
        </CardContent>
        <CardFooter className="justify-end gap-3">
          <Button
            disabled={!accepted || isSubmitting}
            onClick={() => onConsent(true)}
            className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400"
          >
            {isSubmitting ? t('consent.submitting') : t('consent.submit')}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
