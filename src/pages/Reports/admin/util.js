// admin/util.js — shared helpers for the cinematic admin report
import { useEffect, useRef, useState } from 'react';

// ── Stats / data ───────────────────────────────────────────────

/** Visible dimensions (everything not HIDDEN), sorted as given. */
export function getVisibleDims(dimensions) {
  if (!Array.isArray(dimensions)) return [];
  return dimensions.filter((d) => d.output_state !== 'HIDDEN');
}

/** Count of dims by score band. Pure CTT-or-IRT-agnostic — uses standardized_score. */
export function computeBands(visibleDims) {
  let strong = 0, moderate = 0, developing = 0;
  visibleDims.forEach((d) => {
    const s = d.standardized_score;
    if (s == null) return;
    if (s >= 65) strong++;
    else if (s >= 40) moderate++;
    else developing++;
  });
  return { strong, moderate, developing, total: visibleDims.length };
}

/** Composite = mean of standardized_scores across visible dims; 0 if empty. */
export function computeComposite(visibleDims) {
  if (!visibleDims.length) return 0;
  const sum = visibleDims.reduce((acc, d) => acc + (d.standardized_score || 0), 0);
  return Math.round(sum / visibleDims.length);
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

/** Group visible dims by domain_id; preserves insertion order; computes mean per domain. */
export function groupByDomain(visibleDims) {
  const map = new Map();
  visibleDims.forEach((d) => {
    const key = d.domain_id || 'D?';
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(d);
  });
  return Array.from(map.entries()).map(([id, dims]) => {
    const sum = dims.reduce((a, x) => a + (x.standardized_score || 0), 0);
    const itemCount = dims.reduce((a, x) => a + (x.item_count || 0), 0);
    const avgSe = dims.length
      ? dims.reduce((a, x) => a + (x.standard_error || 0), 0) / dims.length
      : 0;
    return {
      id,
      label: domainLabel(id),
      dims,
      mean: dims.length ? Math.round(sum / dims.length) : 0,
      itemCount,
      avgSe: Number(avgSe.toFixed(2)),
    };
  });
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
  return [...visibleDims]
    .filter((d) => d.standardized_score != null)
    .sort((a, b) => b.standardized_score - a.standardized_score)
    .slice(0, n);
}

/** Bottom-N visible dims sorted by standardized_score asc. */
export function bottomN(visibleDims, n) {
  return [...visibleDims]
    .filter((d) => d.standardized_score != null)
    .sort((a, b) => a.standardized_score - b.standardized_score)
    .slice(0, n);
}

// ── Motion preference ──────────────────────────────────────────

export function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

// ── Hooks ──────────────────────────────────────────────────────

/** Fire `cb()` once when `ref.current` enters the viewport (threshold default 0.18). */
export function useReveal(ref, cb, { threshold = 0.18, once = true } = {}) {
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            cb(e.target);
            if (once) obs.unobserve(e.target);
          }
        });
      },
      { threshold }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [ref, cb, threshold, once]);
}

/** Animated count-up. Returns the current displayed value. */
export function useCountUp(target, { trigger, duration = 1200 } = {}) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!trigger) return;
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
