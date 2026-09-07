import { useState, useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import * as api from '../../../api/agentIntake';
import { normalizeLanguage } from '../../../api/userPreferences';

function baseLanguage(language) {
  return language?.startsWith('ar') ? 'ar' : 'en';
}

function activeLanguage(language) {
  const stored = typeof localStorage !== 'undefined' ? localStorage.getItem('lang') : null;
  return normalizeLanguage(stored || language);
}

const ARABIC_RE = /[\u0600-\u06FF]/;
const ARABIC_OPENING = 'لنبدأ. ما اسم الدور أو المنصب الذي تريد بناء التقييم له؟';

const ARABIC_SUGGESTIONS = {
  job_purpose: 'الهدف الرئيسي من هذا الدور هو تحقيق النتائج الأساسية للقسم من خلال تنظيم الأولويات، ومتابعة التنفيذ، وتحسين جودة العمل والعلاقة مع أصحاب المصلحة.',
  key_duties: '1. تحديد الأولويات وخطة العمل (5)  2. متابعة الأداء وتحقيق المستهدفات (5)  3. التنسيق مع أصحاب المصلحة (4)  4. معالجة العوائق التشغيلية (4)  5. رفع تقارير واضحة عن التقدم والمخاطر (3)',
  decision_scope: 'يمتلك الدور استقلالية متوسطة إلى عالية في ترتيب الأولويات اليومية والقرارات التشغيلية، مع تصعيد القرارات عالية المخاطر عند الحاجة.',
  stakeholder_environment: 'يتعامل الدور مع فرق داخلية وأصحاب مصلحة متعددين، وقد يشمل عملاء أو شركاء. يتطلب النجاح تنسيقاً واضحاً وإدارة توقعات مهنية.',
  seniority: 'يناسب هذا الدور مستوى مهنياً أو إدارياً متوسطاً حسب نطاق المسؤولية، مع خبرة عملية كافية لقيادة التنفيذ واتخاذ قرارات مستقلة.',
  context: 'السياق يتطلب عملاً منظماً وسريع الاستجابة، مع متابعة مؤشرات الأداء والتكيف مع تغير الأولويات وضغط العمل.',
  success_indicators: '1. تحقيق المستهدفات المتفق عليها  2. تحسين رضا أصحاب المصلحة أو العملاء  3. تقليل التأخير أو العوائق المتكررة  4. وضوح التقارير والمتابعة  5. استقرار جودة التنفيذ.',
  failure_risks: '1. غموض الأولويات  2. ضعف المتابعة أو التصعيد المتأخر  3. وعود غير واقعية  4. ضعف التنسيق بين الفرق  5. التركيز على النشاط بدلاً من النتائج.',
  non_negotiables: '1. وضوح في التواصل والمتابعة  2. التزام بتحقيق النتائج  3. قدرة على ترتيب الأولويات  4. تعامل مهني مع أصحاب المصلحة  5. تحمل مسؤولية النطاق المتفق عليه.',
};

function localizeSession(session, language) {
  if (!session || activeLanguage(language) !== 'ar') return session;

  const turns = (session.turns || []).map((turn, index) => {
    const isOpening =
      index === 0 &&
      turn?.role === 'assistant' &&
      (!turn.content || !ARABIC_RE.test(turn.content));
    return isOpening ? { ...turn, content: ARABIC_OPENING } : turn;
  });

  const suggestions = Object.fromEntries(
    Object.entries(session.suggestions || {}).map(([key, value]) => [
      key,
      typeof value === 'string' && !ARABIC_RE.test(value)
        ? (ARABIC_SUGGESTIONS[key] || value)
        : value,
    ])
  );

  return { ...session, turns, suggestions };
}

/**
 * Hook that manages a single agent-intake session lifecycle.
 *
 * @returns {{
 *   session: object|null,
 *   error: Error|null,
 *   pending: boolean,
 *   start: () => Promise<void>,
 *   postTurn: (message: string) => Promise<void>,
 *   finalize: () => Promise<void>,
 * }}
 */
export function useIntakeSession() {
  const { i18n } = useTranslation();
  const [session, setSession] = useState(null);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  // Switching language mid-session used to leave the loaded transcript in the
  // old language: the UI chrome flipped but the agent's opening stayed English.
  // Re-run the localisation over the session already in state.
  useEffect(() => {
    setSession((prev) => (prev ? localizeSession(prev, i18n.language) : prev));
  }, [i18n.language]);

  const start = useCallback(async () => {
    setPending(true);
    setError(null);
    try {
      const created = await api.createSession(baseLanguage(i18n.language));
      setSession(localizeSession(created, i18n.language));
    } catch (e) {
      setError(e);
    } finally {
      setPending(false);
    }
  }, [i18n.language]);

  const postTurn = useCallback(
    async (message) => {
      if (!session) return;
      setPending(true);
      setError(null);
      // Optimistically append the user's turn so it shows in the transcript
      // immediately, rather than only appearing once the agent's reply returns.
      setSession((prev) => {
        if (!prev) return prev;
        const turns = prev.turns ?? [];
        const nextIndex = turns.reduce((max, tn) => Math.max(max, tn.turn_index ?? -1), -1) + 1;
        return {
          ...prev,
          turns: [...turns, { turn_index: nextIndex, role: 'user', content: message, _optimistic: true }],
        };
      });
      try {
        // Server returns the authoritative session (incl. the real user turn +
        // agent reply); this full replace clears the optimistic placeholder.
        const updated = await api.postTurn(session.id, message, i18n.language);
        setSession(localizeSession(updated, i18n.language));
      } catch (e) {
        setError(e);
        // Roll the optimistic turn back if the request failed.
        setSession((prev) =>
          prev ? { ...prev, turns: (prev.turns ?? []).filter((tn) => !tn._optimistic) } : prev
        );
      } finally {
        setPending(false);
      }
    },
    // i18n.language matters: without it this callback closes over the language
    // active when it was created, so a mid-chat switch never reached the agent.
    [session, i18n.language]
  );

  const fetchSuggestions = useCallback(async () => {
    if (!session) return;
    try {
      const data = await api.getSuggestions(session.id, i18n.language);
      setSession((prev) => localizeSession(prev ? { ...prev, suggestions: data.suggestions || {} } : prev, i18n.language));
    } catch {
      // suggestions are optional; ignore failures silently
    }
  }, [session, i18n.language]);

  const resume = useCallback(async (sessionId) => {
    setPending(true);
    setError(null);
    try {
      const loaded = await api.getSession(sessionId);
      setSession(localizeSession(loaded, i18n.language));
    } catch (e) {
      setError(e);
    } finally {
      setPending(false);
    }
  }, [i18n.language]);

  const finalize = useCallback(async () => {
    if (!session) return;
    setPending(true);
    setError(null);
    try {
      const finalized = await api.finalize(session.id);
      setSession(localizeSession(finalized, i18n.language));
    } catch (e) {
      setError(e);
    } finally {
      setPending(false);
    }
  }, [session, i18n.language]);

  return { session, error, pending, start, resume, postTurn, finalize, fetchSuggestions };
}
