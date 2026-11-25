import { useState, useCallback, useEffect, useRef } from 'react';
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

const ARABIC_RE = /[؀-ۿ]/;

const OPENING = {
  ar: 'لنبدأ. ما اسم الدور أو المنصب الذي تريد بناء التقييم له؟',
  en: "Let's begin. What role or job title should this assessment be built for?",
};

const SUGGESTIONS = {
  ar: {
    job_purpose: 'الهدف الرئيسي من هذا الدور هو تحقيق النتائج الأساسية للقسم من خلال تنظيم الأولويات، ومتابعة التنفيذ، وتحسين جودة العمل والعلاقة مع أصحاب المصلحة.',
    key_duties: '1. تحديد الأولويات وخطة العمل (5)  2. متابعة الأداء وتحقيق المستهدفات (5)  3. التنسيق مع أصحاب المصلحة (4)  4. معالجة العوائق التشغيلية (4)  5. رفع تقارير واضحة عن التقدم والمخاطر (3)',
    decision_scope: 'يمتلك الدور استقلالية متوسطة إلى عالية في ترتيب الأولويات اليومية والقرارات التشغيلية، مع تصعيد القرارات عالية المخاطر عند الحاجة.',
    stakeholder_environment: 'يتعامل الدور مع فرق داخلية وأصحاب مصلحة متعددين، وقد يشمل عملاء أو شركاء. يتطلب النجاح تنسيقاً واضحاً وإدارة توقعات مهنية.',
    seniority: 'يناسب هذا الدور مستوى مهنياً أو إدارياً متوسطاً حسب نطاق المسؤولية، مع خبرة عملية كافية لقيادة التنفيذ واتخاذ قرارات مستقلة.',
    context: 'السياق يتطلب عملاً منظماً وسريع الاستجابة، مع متابعة مؤشرات الأداء والتكيف مع تغير الأولويات وضغط العمل.',
    success_indicators: '1. تحقيق المستهدفات المتفق عليها  2. تحسين رضا أصحاب المصلحة أو العملاء  3. تقليل التأخير أو العوائق المتكررة  4. وضوح التقارير والمتابعة  5. استقرار جودة التنفيذ.',
    failure_risks: '1. غموض الأولويات  2. ضعف المتابعة أو التصعيد المتأخر  3. وعود غير واقعية  4. ضعف التنسيق بين الفرق  5. التركيز على النشاط بدلاً من النتائج.',
    non_negotiables: '1. وضوح في التواصل والمتابعة  2. التزام بتحقيق النتائج  3. قدرة على ترتيب الأولويات  4. تعامل مهني مع أصحاب المصلحة  5. تحمل مسؤولية النطاق المتفق عليه.',
  },
  en: {
    job_purpose: "The main purpose of this role is to deliver the department's core outcomes by organizing priorities, following through on execution, and improving both work quality and stakeholder relationships.",
    key_duties: '1. Setting priorities and the work plan (5)  2. Tracking performance and hitting targets (5)  3. Coordinating with stakeholders (4)  4. Resolving operational blockers (4)  5. Reporting clearly on progress and risks (3)',
    decision_scope: 'The role has moderate-to-high autonomy over day-to-day prioritization and operational decisions, escalating high-risk decisions when needed.',
    stakeholder_environment: 'The role works with internal teams and multiple stakeholders, and may include clients or partners. Success requires clear coordination and professional expectation management.',
    seniority: 'This role fits a mid-level professional or managerial level depending on the scope of responsibility, with enough hands-on experience to lead execution and make independent decisions.',
    context: 'The context calls for organized, responsive work — tracking performance indicators and adapting to shifting priorities and workload pressure.',
    success_indicators: '1. Hitting the agreed targets  2. Improving stakeholder or customer satisfaction  3. Reducing recurring delays or blockers  4. Clear reporting and follow-through  5. Consistent execution quality.',
    failure_risks: '1. Unclear priorities  2. Weak follow-through or late escalation  3. Unrealistic promises  4. Poor cross-team coordination  5. Focusing on activity instead of outcomes.',
    non_negotiables: '1. Clear communication and follow-through  2. Commitment to delivering results  3. Ability to prioritize  4. Professional stakeholder handling  5. Ownership of the agreed scope.',
  },
};

function isArabic(text) {
  return !!text && ARABIC_RE.test(text);
}

function localizeSession(session, language) {
  if (!session) return session;
  const target = activeLanguage(language);

  const turns = (session.turns || []).map((turn, index) => {
    const isOpening = index === 0 && turn?.role === 'assistant';
    if (!isOpening) return turn;
    const contentIsArabic = isArabic(turn.content);
    if (target === 'ar' && !contentIsArabic) return { ...turn, content: OPENING.ar };
    if (target === 'en' && contentIsArabic) return { ...turn, content: OPENING.en };
    return turn;
  });

  const fallback = SUGGESTIONS[target] || SUGGESTIONS.en;
  const suggestions = Object.fromEntries(
    Object.entries(session.suggestions || {}).map(([key, value]) => {
      if (typeof value !== 'string') return [key, value];
      const contentIsArabic = isArabic(value);
      const needsFallback = target === 'ar' ? !contentIsArabic : contentIsArabic;
      return [key, needsFallback ? (fallback[key] || value) : value];
    })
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
  // Mirrors `session` without being a hook dependency, so fetchSuggestions
  // can read the current id without taking on `session`'s identity. `session`
  // gets a new object on every update (including fetchSuggestions' own update
  // when suggestions come back empty), and AgentIntake's effect lists
  // fetchSuggestions in its deps, so depending on `session` re-fired that
  // effect, which re-fetched, which changed the identity again: an unbounded
  // fetch loop whenever the suggestions response came back empty.
  const sessionRef = useRef(null);
  sessionRef.current = session;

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
      if (!session) return false;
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
        return true;
      } catch (e) {
        setError(e);
        // Roll the optimistic turn back if the request failed.
        setSession((prev) =>
          prev ? { ...prev, turns: (prev.turns ?? []).filter((tn) => !tn._optimistic) } : prev
        );
        // false tells the composer to give the admin their text back.
        return false;
      } finally {
        setPending(false);
      }
    },
    // i18n.language matters: without it this callback closes over the language
    // active when it was created, so a mid-chat switch never reached the agent.
    [session, i18n.language]
  );

  const fetchSuggestions = useCallback(async () => {
    const current = sessionRef.current;
    if (!current) return;
    try {
      const data = await api.getSuggestions(current.id, i18n.language);
      setSession((prev) => localizeSession(prev ? { ...prev, suggestions: data.suggestions || {} } : prev, i18n.language));
    } catch {
      // suggestions are optional; ignore failures silently
    }
  }, [i18n.language]);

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
