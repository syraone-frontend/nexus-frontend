// admin/util.js — shared helpers for the cinematic admin report
import { useEffect, useState } from 'react';
import { getMeasuredDimensions, isMeasuredDimension, scoreValue } from '../dimensionVisibility';

export { isMeasuredDimension };

// ── Stats / data ───────────────────────────────────────────────

/** Measured dimensions eligible for score math, sorted as given. */
export function getVisibleDims(dimensions) {
  return getMeasuredDimensions(dimensions);
}

/** Count of dims by score band. Pure CTT-or-IRT-agnostic — uses standardized_score. */
export function computeBands(visibleDims) {
  let strong = 0, moderate = 0, developing = 0;
  const measuredDims = getMeasuredDimensions(visibleDims);
  measuredDims.forEach((d) => {
    const s = scoreValue(d);
    if (s >= 65) strong++;
    else if (s >= 40) moderate++;
    else developing++;
  });
  return { strong, moderate, developing, total: measuredDims.length };
}

/** Composite = mean of standardized_scores across measured dims; 0 if empty. */
export function computeComposite(visibleDims) {
  const measuredDims = getMeasuredDimensions(visibleDims);
  if (!measuredDims.length) return 0;
  const sum = measuredDims.reduce((acc, d) => acc + scoreValue(d), 0);
  return Math.round(sum / measuredDims.length);
}

const DOMAIN_LABELS = {
  D1: 'Character & Work Style',
  D2: 'Thinking & Problem Solving',
  D3: 'Drivers & Motivation',
  D4: 'Emotional Intelligence',
  D5: 'Workplace Effectiveness',
  D6: 'Contextual Alignment',
};

export function domainLabel(id) {
  return DOMAIN_LABELS[id] || id;
}

function domainKey(id) {
  return String(id || '').toLowerCase();
}

function dimensionKey(id) {
  const [domain, rawCode] = String(id || '').split('-');
  if (!domain || !rawCode) return '';
  const code = rawCode.toLowerCase();
  return `${domain.toLowerCase()}${code.charAt(0).toUpperCase()}${code.slice(1)}`;
}

export function localizedDomainLabel(id, t) {
  if (typeof t !== 'function') return domainLabel(id);
  const key = domainKey(id);
  return t(`glossary:domain.${key}`, {
    defaultValue: t(`glossary:domainGroup.${key}`, { defaultValue: domainLabel(id) }),
  });
}

/** Canonical display names + short descriptions for every dimension in the
 * Nexus bank. Names are sourced from nexus_master_bank.csv (the authoritative
 * item bank) — not from the backend's DIMENSION_DISPLAY map, which is
 * partially out of sync (e.g., bank says "Exploratory Openness" for D1-EO
 * but the backend map says "Emotional Orientation"). Descriptions are
 * one-sentence tooltips describing what the dimension measures. */
export const DIM_DISPLAY = {
  // D1 — Character & Work Style
  'D1-CE':  { name: 'Conscientious Execution',   desc: 'Thorough follow-through on tasks and commitments.' },
  'D1-EO':  { name: 'Exploratory Openness',      desc: 'Curiosity toward new ideas, methods, and perspectives.' },
  'D1-ES':  { name: 'Emotional Steadiness',      desc: 'Consistency of emotional responses under pressure.' },
  'D1-IN':  { name: 'Integrity Orientation',     desc: 'Adherence to ethical principles and honest conduct.' },
  'D1-IO':  { name: 'Interpersonal Orientation', desc: 'Warmth and attentiveness to others in work relationships.' },
  'D1-SA':  { name: 'Social Assertiveness',      desc: 'Confidence in expressing views and taking interpersonal initiative.' },

  // D2 — Thinking & Problem Solving
  'D2-AR':  { name: 'Abstract Reasoning',        desc: 'Pattern recognition and logical problem-solving.' },
  'D2-DC':  { name: 'Decision Complexity',       desc: 'Handling multi-factor, ambiguous decisions.' },
  'D2-LA':  { name: 'Learning Agility',          desc: 'Speed and effectiveness of acquiring new skills.' },
  'D2-NR':  { name: 'Numerical Reasoning',       desc: 'Comfort and skill with quantitative information.' },
  'D2-SST': { name: 'Strategic Systems Thinking',desc: 'Seeing connections across complex, systemic situations.' },
  'D2-VR':  { name: 'Verbal Reasoning',          desc: 'Comprehension and nuanced use of language.' },

  // D3 — Drivers & Motivation
  'D3-AD':  { name: 'Achievement Drive',         desc: 'Internal push toward goal attainment and excellence.' },
  'D3-AF':  { name: 'Affiliation Drive',         desc: 'Need for close, supportive work relationships.' },
  'D3-AUD': { name: 'Autonomy Drive',            desc: 'Preference for independent control over one’s work.' },
  'D3-ID':  { name: 'Influence Drive',           desc: 'Motivation to shape outcomes and affect others.' },
  'D3-LD':  { name: 'Learning Drive',            desc: 'Intrinsic motivation to acquire new knowledge.' },
  'D3-PU':  { name: 'Purpose Drive',             desc: 'Sense of meaning and direction in professional work.' },
  'D3-RO':  { name: 'Reward Orientation',        desc: 'Importance of external recognition and tangible rewards.' },
  'D3-SD':  { name: 'Security Drive',            desc: 'Preference for stability and predictability.' },

  // D4 — Emotional Intelligence
  'D4-RC':  { name: 'Resilience Capacity',       desc: 'Recovery from setbacks and adverse events.' },
  'D4-RM':  { name: 'Relationship Management',   desc: 'Skill in navigating and sustaining relationships.' },
  'D4-SA':  { name: 'Self-Awareness',            desc: 'Accurate insight into one’s own emotions and patterns.' },
  'D4-SO':  { name: 'Social Awareness',          desc: 'Reading others’ emotions and interpersonal dynamics.' },
  'D4-SR':  { name: 'Self-Regulation',           desc: 'Managing impulses and emotional responses deliberately.' },
  'D4-TC':  { name: 'Team Collaboration Style',  desc: 'Effectiveness and comfort in collaborative work.' },

  // D5 — Workplace Effectiveness
  'D5-AD':  { name: 'Adaptability',              desc: 'Adjusting behaviour to changing situations and demands.' },
  'D5-CC':  { name: 'Culture Contribution',      desc: 'Active shaping of team and organisational culture.' },
  'D5-CI':  { name: 'Communication & Influence', desc: 'Clarity of expression and ability to persuade others.' },
  'D5-ED':  { name: 'Execution Discipline',      desc: 'Self-regulation and rigour under competing demands.' },
  'D5-JDQ': { name: 'Judgment & Decision Quality', desc: 'Soundness of choices under uncertainty and constraints.' },
  'D5-LE':  { name: 'Leadership Expression',     desc: 'Direction-setting and motivating others toward shared goals.' },
  'D5-TC':  { name: 'Team Contribution',         desc: 'Adding value to team outcomes beyond individual tasks.' },
  'D5-WS':  { name: 'Work Style',                desc: 'Characteristic approach to organising and executing work.' },
};

/** Resolve a dimension's display name. Prefers canonical map over backend name,
 *  falls back to whatever the backend sent, then the raw ID. */
export function dimName(dim) {
  if (!dim) return '';
  const id = dim.dimension_id;
  return DIM_DISPLAY[id]?.name || dim.name || id || '';
}

export function localizedDimName(dim, t) {
  if (!dim) return '';
  if (typeof t !== 'function') return dimName(dim);
  const key = dimensionKey(dim.dimension_id);
  return key
    ? t(`glossary:dimension.name.${key}`, { defaultValue: dimName(dim) })
    : dimName(dim);
}

/** Resolve a dimension's short description for tooltips. */
export function dimDesc(dim) {
  if (!dim) return '';
  return DIM_DISPLAY[dim.dimension_id]?.desc || dim.description || dim.explanation || '';
}

export function localizedDimDesc(dim, t) {
  if (!dim) return '';
  if (typeof t !== 'function') return dimDesc(dim);
  const key = dimensionKey(dim.dimension_id);
  return key
    ? t(`glossary:dimension.definition.${key}`, { defaultValue: dimDesc(dim) })
    : dimDesc(dim);
}

/** Group measured dims by domain_id; preserves insertion order; computes mean per domain. */
export function groupByDomain(visibleDims, t) {
  const map = new Map();
  getMeasuredDimensions(visibleDims).forEach((d) => {
    const key = d.domain_id || 'D?';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(d);
  });
  return Array.from(map.entries()).map(([id, dims]) => {
    const sum = dims.reduce((a, x) => a + scoreValue(x), 0);
    const itemCount = dims.reduce((a, x) => a + (x.item_count || 0), 0);
    const avgSe = dims.length
      ? dims.reduce((a, x) => a + (x.standard_error || 0), 0) / dims.length
      : 0;
    return {
      id,
      label: localizedDomainLabel(id, t),
      dims,
      mean: dims.length ? Math.round(sum / dims.length) : 0,
      itemCount,
      avgSe: Number(avgSe.toFixed(2)),
    };
  });
}

/** Human-readable interpretation of the composite score + distribution.
 *  Returns { band, headline, paragraph, pattern } suitable for rendering
 *  in the Executive Summary. No jargon, no SE talk — plain English.
 *
 *  Personalization: if subjectName is a non-empty string that's not
 *  "Subject", the narrative uses their first name. If topStrength is
 *  provided, its name anchors the strong-band narrative. */
export function interpretComposite(composite, bands, visibleDims, opts = {}) {
  const { subjectName, topStrength, bottomWatch } = opts;
  const first = (subjectName && subjectName !== 'Subject')
    ? String(subjectName).trim().split(/\s+/)[0]
    : null;
  const subj = first || 'This candidate';
  const theyAre = first ? `${first} is` : 'The candidate is';
  const theyShow = first ? `${first} shows` : 'The profile shows';

  if (!visibleDims || visibleDims.length === 0) {
    return {
      band: 'insufficient',
      headline: 'Insufficient data for a reliable profile',
      paragraph:
        'Not enough dimensions met the visibility threshold to produce a meaningful composite. This usually means the session ended before enough non-omitted responses were collected.',
      pattern: null,
    };
  }

  const topName = topStrength ? (DIM_DISPLAY[topStrength.dimension_id]?.name || topStrength.name || topStrength.dimension_id) : null;
  const topScore = topStrength ? Math.round(topStrength.standardized_score) : null;
  const watchName = bottomWatch ? (DIM_DISPLAY[bottomWatch.dimension_id]?.name || bottomWatch.name || bottomWatch.dimension_id) : null;

  let band, headline, paragraph;
  if (composite >= 65) {
    band = 'strong';
    headline = first ? `${first} — strong overall profile` : 'Strong overall profile';
    paragraph =
      `${theyAre} operating at or above typical benchmarks across most measured traits, with consistent performance suggesting broad readiness against the assessment model.` +
      (topName ? ` The standout signal is ${topName} at ${topScore}, anchoring the profile's strengths.` : '');
  } else if (composite >= 40) {
    band = 'moderate';
    headline = first ? `${first} — moderate, mixed profile` : 'Moderate, mixed profile';
    paragraph =
      `${theyShow} defined strengths alongside clear development areas. Expect notable peaks and troughs — strong performance in some traits balanced by softer scores in others worth examining.` +
      (topName && watchName
        ? ` ${topName} leads at ${topScore}; ${watchName} is the primary watchpoint.`
        : topName
          ? ` The clearest strength is ${topName} at ${topScore}.`
          : '');
  } else if (composite > 0) {
    band = 'developing';
    headline = first ? `${first} — developing profile with growth opportunities` : 'Developing profile with growth opportunities';
    paragraph =
      `${theyAre} below typical benchmarks across most measured traits. Specific strengths may exist, but overall performance points to broader development needs before a confident role-fit call.` +
      (topName ? ` Even here, ${topName} stands out at ${topScore} — a foothold to build from.` : '');
  } else {
    band = 'insufficient';
    headline = 'Insufficient data for a reliable profile';
    paragraph = `The measured dimensions produced a composite of zero for ${subj.toLowerCase()} — see the dimension profile to understand which traits lacked signal.`;
  }

  // Distribution pattern insight
  const total = visibleDims.length;
  const strongRatio = bands.strong / total;
  const devRatio = bands.developing / total;
  let pattern = null;
  if (strongRatio >= 0.6) {
    pattern = `${theyShow} a top-heavy profile — most dimensions land in the strong band, with limited spread in the middle.`;
  } else if (devRatio >= 0.6) {
    pattern = `${theyShow} a profile weighted toward the developing band — growth signals outnumber established strengths.`;
  } else if (bands.moderate / total >= 0.6) {
    pattern = `${theyShow} a profile tightly clustered in the moderate band — few extreme peaks or troughs to anchor the narrative.`;
  } else if (bands.strong > 0 && bands.developing > 0) {
    pattern = `A split profile: ${bands.strong} dimensions in the strong band, ${bands.developing} in developing — examine both poles when interpreting fit.`;
  }

  return { band, headline, paragraph, pattern };
}

export function bandClass(score) {
  if (score == null) return 'unknown';
  if (score >= 65) return 'strong';
  if (score >= 40) return 'mod';
  return 'dev';
}

export function bandLabel(score) {
  if (score == null) return '—';
  if (score >= 65) return 'STRONG';
  if (score >= 40) return 'MODERATE';
  return 'DEVELOPING';
}

/** Top-N visible dims sorted by standardized_score desc. */
export function topN(visibleDims, n) {
  return getMeasuredDimensions(visibleDims)
    .sort((a, b) => scoreValue(b) - scoreValue(a))
    .slice(0, n);
}

/** Bottom-N visible dims sorted by standardized_score asc. */
export function bottomN(visibleDims, n) {
  return getMeasuredDimensions(visibleDims)
    .sort((a, b) => scoreValue(a) - scoreValue(b))
    .slice(0, n);
}

// ── Motion preference ──────────────────────────────────────────

export function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

// ── Hooks ──────────────────────────────────────────────────────

/** Fire `cb()` once when `ref.current` enters the viewport (threshold default 0.18).
 *  Includes a small fallback timeout so sections never stay invisible if
 *  the observer misses during route transitions, restored scroll positions,
 *  or browser quirks. */
export function useReveal(ref, cb, { threshold = 0.18, once = true, fallbackMs = 250 } = {}) {
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let revealed = false;

    const reveal = (target = node) => {
      if (once && revealed) return;
      revealed = true;
      cb(target);
    };

    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      reveal();
      return;
    }

    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            reveal(e.target);
            if (once) obs.unobserve(e.target);
          }
        });
      },
      { threshold }
    );
    obs.observe(node);

    const timer = window.setTimeout(() => {
      reveal();
      if (once) obs.unobserve(node);
    }, fallbackMs);

    return () => {
      window.clearTimeout(timer);
      obs.disconnect();
    };
  }, [ref, cb, threshold, once, fallbackMs]);
}

/** Animated count-up. Returns the current displayed value. */
export function useCountUp(target, { trigger, duration = 1200 } = {}) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!trigger) return;
    // Intentional sync-on-dependency-change: seeds/finalizes the rAF count-up value; cannot be derived in render without losing the animation.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (target == null) { setVal(0); return; }
    if (prefersReducedMotion()) { setVal(Math.round(target)); return; }
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(eased * target));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, trigger, duration]);
  return val;
}

/** Update active-section state as the user scrolls past sections. */
export function useScrollSpy(sectionIds, { rootMargin = '-30% 0px -55% 0px' } = {}) {
  const [active, setActive] = useState(sectionIds[0] || '');
  useEffect(() => {
    const els = sectionIds
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (!els.length) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.id);
        });
      },
      { rootMargin }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [sectionIds, rootMargin]);
  return active;
}
