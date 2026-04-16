import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

const CONSENT_TEXT = {
  selection: {
    title: 'Consent for Selection Assessment',
    body: `You are about to complete an assessment as part of a selection process. This assessment measures various psychological attributes relevant to the role you have applied for.

Your responses will be used to evaluate your suitability for the position. The results will be shared with the hiring team and stored securely in accordance with applicable data protection regulations.

The assessment includes different types of questions. There are no right or wrong answers for personality-based items; please answer honestly. For cognitive items, select the best answer.

You may pause the assessment at any time and resume later. Your progress will be saved automatically.

By proceeding, you consent to:
- Your responses being collected and processed for selection purposes
- Your results being shared with authorized assessors and hiring managers
- Your data being stored securely for the duration required by policy`,
  },
  development: {
    title: 'Consent for Development Assessment',
    body: `You are about to complete a development assessment designed to support your professional growth. This assessment measures various competencies and personal attributes.

Your results will be used to create a personalized development plan. The detailed results are shared only with you and your designated coach or development facilitator.

The assessment includes different types of questions. There are no right or wrong answers for personality-based items; please respond as honestly as possible to get the most accurate development insights.

You may pause the assessment at any time and resume later.

By proceeding, you consent to:
- Your responses being collected for development purposes
- Your results being used to generate development recommendations
- Your data being stored securely in accordance with data protection regulations`,
  },
  default: {
    title: 'Assessment Consent',
    body: `You are about to begin an assessment. Your responses will be collected and processed in accordance with applicable data protection regulations.

Please answer all questions honestly. You may pause the assessment at any time and resume later.

By proceeding, you consent to your responses being collected and processed for the stated purpose.`,
  },
};

export default function ConsentScreen({ useCase, candidateName, onConsent, isSubmitting }) {
  const [accepted, setAccepted] = useState(false);
  const consent = CONSENT_TEXT[useCase] || CONSENT_TEXT.default;
  const greeting = candidateName ? `Hi ${candidateName},` : 'Welcome,';

  return (
    <div className="max-w-2xl mx-auto py-8 px-4">
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader>
          <div className="text-sm uppercase tracking-wider text-cyan-300/80 mb-2">{greeting}</div>
          <CardTitle className="text-xl text-[var(--text-primary)]">{consent.title}</CardTitle>
          {candidateName && (
            <p className="mt-2 text-sm text-[var(--text-muted)]">
              The questions ahead are about <span className="text-[var(--text-primary)] font-medium">you</span> — answer based on how you actually behave, not how you'd like to.
            </p>
          )}
        </CardHeader>
        <CardContent>
          <div className="prose prose-sm max-w-none">
            {consent.body.split('\n\n').map((paragraph, i) => (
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
              I have read and understand the above information, and I consent to proceed with the assessment.
            </span>
          </label>
        </CardContent>
        <CardFooter className="justify-end gap-3">
          <Button
            disabled={!accepted || isSubmitting}
            onClick={() => onConsent(true)}
            className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400"
          >
            {isSubmitting ? 'Processing...' : 'I Consent \u2014 Begin Assessment'}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
