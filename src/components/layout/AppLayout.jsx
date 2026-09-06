import { useState, useCallback, useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Toaster from '@/components/common/Toaster';
import NotificationBell from '@/components/common/NotificationBell';
import LanguageSwitcher from '@/components/common/LanguageSwitcher.jsx';
import { useAuth } from '@/hooks/useAuth';
import { localizeDigits } from '@/utils/localizeDigits';
import { useTheme } from '@/hooks/useTheme';
import Starfield from '@/components/layout/Starfield';

// ══════════════════════════════════════════════════════════════════
// Neumorphic chrome — light soft UI, teal accents
//
// Nav items use `labelKey` — a translation key under
// `admin:appLayout.nav.*` — instead of inline strings. Resolution at
// render time via the `useTranslation('admin')` hook.
// ══════════════════════════════════════════════════════════════════

const ADMIN_NAV = [
  // ── Primary actions: the everyday Create → Assign loop ──
  { type: 'link', labelKey: 'createAssessment', path: '/admin/agent-intake', code: '01' },
  { type: 'link', labelKey: 'sessions', path: '/admin/sessions', code: '02' },
  { type: 'link', labelKey: 'dashboard', path: '/dashboard', code: '03' },
  { type: 'link', labelKey: 'reports', path: '/reports', code: '04' },

  // ── Insights — decision-support layer on top of reports ──
  {
    type: 'group', labelKey: 'insights', code: '05',
    children: [
      { labelKey: 'compareCandidates', path: '/compare' },
      { labelKey: 'interviewGuide', path: '/interview-guide' },
      { labelKey: 'developmentPlan', path: '/dev-plan' },
      { labelKey: 'cohortAnalytics', path: '/cohort' },
    ],
  },

  // ── Advanced (collapsed by default) — includes compute manual overrides ──
  {
    type: 'group', labelKey: 'advanced', code: '06', muted: true,
    children: [
      { labelKey: 'blueprints', path: '/admin/blueprints' },
      { labelKey: 'qcReview', path: '/admin/qc' },
      { labelKey: 'scoring', path: '/admin/scoring' },
      { labelKey: 'analytics', path: '/admin/analytics' },
      { labelKey: 'aiCoach', path: '/coach' },
      { labelKey: 'controlGrid', path: '/admin/control-grid' },
      { labelKey: 'users', path: '/admin/users' },
      { labelKey: 'candidates', path: '/candidates' },
      { labelKey: 'auditTrail', path: '/admin/audit' },
      { labelKey: 'contextOverride', path: '/admin/context-form' },
      { labelKey: 'domain6Override', path: '/admin/domain6' },
      { labelKey: 'roleFitOverride', path: '/admin/role-fit' },
    ],
  },
  {
    type: 'group', labelKey: 'reference', code: '07', muted: true,
    children: [
      { labelKey: 'normsBenchmarks', path: '/norms' },
      { labelKey: 'helpCenter', path: '/help' },
    ],
  },
  // Legacy "Assessment Agent" intake (pre-agent flow) — hidden from sidebar
  // by default. Route still works for direct URLs / bookmarks.
];

const ADMIN_BOTTOM = [
  { labelKey: 'notifications', path: '/notifications' },
  { labelKey: 'settings', path: '/settings' },
  { labelKey: 'profile', path: '/profile' },
];

const ROLE_NAV = {
  candidate: [
    { labelKey: 'dashboard', path: '/dashboard' },
    { labelKey: 'assessments', path: '/assessments' },
    { labelKey: 'reports', path: '/reports' },
    { labelKey: 'profile', path: '/profile' },
  ],
  assessor: [
    { labelKey: 'dashboard', path: '/dashboard' },
    { labelKey: 'createAssessment', path: '/admin/agent-intake' },
    // Assessors create + own blueprints; this is their list of saved assessments
    // to reuse (open → Customize, or Assign to a candidate).
    { labelKey: 'assessments', path: '/admin/blueprints' },
    { labelKey: 'sessions', path: '/admin/sessions' },
    { labelKey: 'candidates', path: '/candidates' },
    { labelKey: 'reports', path: '/reports' },
    {
      type: 'group', labelKey: 'insights', code: '05',
      children: [
        { labelKey: 'compareCandidates', path: '/compare' },
        { labelKey: 'interviewGuide', path: '/interview-guide' },
        { labelKey: 'developmentPlan', path: '/dev-plan' },
        { labelKey: 'cohortAnalytics', path: '/cohort' },
      ],
    },
    { labelKey: 'profile', path: '/profile' },
  ],
  manager: [
    { labelKey: 'dashboard', path: '/dashboard' },
    { labelKey: 'reports', path: '/reports' },
    { labelKey: 'assessments', path: '/admin/blueprints' },
    { labelKey: 'profile', path: '/profile' },
  ],
  governance: [
    { labelKey: 'dashboard', path: '/dashboard' },
    { labelKey: 'assessments', path: '/admin/blueprints' },
    { labelKey: 'governance', path: '/admin/governance' },
    { labelKey: 'profile', path: '/profile' },
  ],
  analytics: [
    { labelKey: 'dashboard', path: '/dashboard' },
    { labelKey: 'analytics', path: '/admin/analytics' },
    { labelKey: 'profile', path: '/profile' },
  ],
};

// ══════════════════════════════════════════════════════════════════
// Icons
// ══════════════════════════════════════════════════════════════════

function ChevronIcon({ open }) {
  return (
    <svg
      aria-hidden="true"
      style={{
        width: 12,
        height: 12,
        color: 'var(--nr-fg-faint)',
        transform: open ? 'rotate(90deg)' : 'rotate(0deg)',
        transition: 'transform 0.2s',
      }}
      viewBox="0 0 16 16"
      fill="currentColor"
    >
      <path d="M6.22 4.22a.75.75 0 0 1 1.06 0l3.25 3.25a.75.75 0 0 1 0 1.06l-3.25 3.25a.75.75 0 0 1-1.06-1.06L8.94 8 6.22 5.28a.75.75 0 0 1 0-1.06Z" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M6 14H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h3" strokeLinecap="round" />
      <path d="M11 11l3-3-3-3M14 8H6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

// Double-chevron used by the sidebar collapse/expand toggle. Points left when
// expanded (click to fold away), right when collapsed (click to reveal).
function CollapseToggleIcon({ collapsed }) {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ transform: collapsed ? 'rotate(180deg)' : 'none', transition: 'transform 0.25s ease' }}
    >
      <polyline points="13 17 8 12 13 7" />
      <polyline points="18 17 13 12 18 7" />
    </svg>
  );
}

// ══════════════════════════════════════════════════════════════════
// Nav icons — keyed by the item's `labelKey`. Each glyph is a 24×24
// feather-style stroke icon; `currentColor` lets the link/group control
// the tint. Unknown keys fall back to a neutral dot so a new nav entry
// never renders blank.
// ══════════════════════════════════════════════════════════════════

function NavIcon({ name, size = 20 }) {
  const p = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    style: { flexShrink: 0 },
  };
  switch (name) {
    case 'dashboard':
      return <svg {...p}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></svg>;
    case 'createAssessment':
      return <svg {...p}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /><line x1="12" y1="11" x2="12" y2="17" /><line x1="9" y1="14" x2="15" y2="14" /></svg>;
    case 'sessions':
      return <svg {...p}><path d="M12 2 2 7l10 5 10-5-10-5z" /><path d="M2 17l10 5 10-5" /><path d="M2 12l10 5 10-5" /></svg>;
    case 'reports':
      return <svg {...p}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><line x1="8" y1="13" x2="16" y2="13" /><line x1="8" y1="17" x2="13" y2="17" /></svg>;
    case 'insights':
      return <svg {...p}><line x1="9" y1="18" x2="15" y2="18" /><line x1="10" y1="22" x2="14" y2="22" /><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2z" /></svg>;
    case 'advanced':
    case 'contextOverride':
      return <svg {...p}><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" /></svg>;
    case 'reference':
      return <svg {...p}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>;
    case 'compareCandidates':
      return <svg {...p}><rect x="3" y="3" width="7" height="18" rx="1.5" /><rect x="14" y="3" width="7" height="18" rx="1.5" /></svg>;
    case 'interviewGuide':
      return <svg {...p}><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z" /></svg>;
    case 'developmentPlan':
      return <svg {...p}><polyline points="23 6 13.5 15.5 8.5 10.5 1 18" /><polyline points="17 6 23 6 23 12" /></svg>;
    case 'cohortAnalytics':
      return <svg {...p}><path d="M21.2 15.9A10 10 0 1 1 8 2.8" /><path d="M22 12A10 10 0 0 0 12 2v10z" /></svg>;
    case 'blueprints':
      return <svg {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="9" y1="21" x2="9" y2="9" /></svg>;
    case 'qcReview':
      return <svg {...p}><path d="M22 11.1V12a10 10 0 1 1-5.9-9.1" /><polyline points="22 4 12 14 9 11" /></svg>;
    case 'scoring':
    case 'roleFitOverride':
      return <svg {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" /></svg>;
    case 'analytics':
      return <svg {...p}><line x1="12" y1="20" x2="12" y2="10" /><line x1="18" y1="20" x2="18" y2="4" /><line x1="6" y1="20" x2="6" y2="15" /></svg>;
    case 'aiCoach':
      return <svg {...p}><rect x="4" y="4" width="16" height="16" rx="2" /><rect x="9" y="9" width="6" height="6" /><line x1="9" y1="1" x2="9" y2="4" /><line x1="15" y1="1" x2="15" y2="4" /><line x1="9" y1="20" x2="9" y2="23" /><line x1="15" y1="20" x2="15" y2="23" /><line x1="20" y1="9" x2="23" y2="9" /><line x1="20" y1="14" x2="23" y2="14" /><line x1="1" y1="9" x2="4" y2="9" /><line x1="1" y1="14" x2="4" y2="14" /></svg>;
    case 'controlGrid':
      return <svg {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="9" y1="3" x2="9" y2="21" /><line x1="15" y1="3" x2="15" y2="21" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="3" y1="15" x2="21" y2="15" /></svg>;
    case 'users':
    case 'candidates':
      return <svg {...p}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.9" /><path d="M16 3.1a4 4 0 0 1 0 7.8" /></svg>;
    case 'auditTrail':
      return <svg {...p}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><line x1="9" y1="9" x2="15" y2="9" /><line x1="9" y1="12.5" x2="15" y2="12.5" /></svg>;
    case 'domain6Override':
      return <svg {...p}><path d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" /></svg>;
    case 'normsBenchmarks':
      return <svg {...p}><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></svg>;
    case 'helpCenter':
      return <svg {...p}><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>;
    case 'governance':
      return <svg {...p}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><polyline points="9 12 11 14 15 10" /></svg>;
    case 'assessments':
      return <svg {...p}><rect x="8" y="2" width="8" height="4" rx="1" /><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /></svg>;
    case 'profile':
      return <svg {...p}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>;
    case 'settings':
      return <svg {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1A1.6 1.6 0 0 0 9 19.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1A1.6 1.6 0 0 0 4.6 9a1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z" /></svg>;
    case 'notifications':
      return <svg {...p}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></svg>;
    default:
      return <svg {...p}><circle cx="12" cy="12" r="3" /></svg>;
  }
}

// ══════════════════════════════════════════════════════════════════
// Theme toggle — neumorphic pill with sun/moon crossfade
// ══════════════════════════════════════════════════════════════════

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const { t } = useTranslation('admin');
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? t('appLayout.actions.switchToLightTheme') : t('appLayout.actions.switchToDarkTheme')}
      title={isDark ? t('appLayout.actions.lightMode') : t('appLayout.actions.darkMode')}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 6px',
        width: 68,
        height: 34,
        borderRadius: 999,
        background: 'var(--nr-bg)',
        border: 'none',
        cursor: 'pointer',
        boxShadow: 'var(--nr-pressed-sm)',
        transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Sliding pill */}
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 4,
          left: isDark ? 38 : 4,
          width: 26,
          height: 26,
          borderRadius: 999,
          background: isDark
            ? 'linear-gradient(135deg, #7AE1D7, #2DB4A5)'
            : 'linear-gradient(135deg, #FFD166, #F5B544)',
          boxShadow: isDark
            ? '-2px -2px 4px rgba(255,255,255,0.04), 2px 2px 6px rgba(0,0,0,0.55), inset 1px 1px 2px rgba(255,255,255,0.25)'
            : '-2px -2px 4px rgba(255,255,255,0.9), 2px 2px 6px rgba(183,198,215,0.5), inset 1px 1px 2px rgba(255,255,255,0.4)',
          display: 'grid',
          placeItems: 'center',
          color: '#FFFFFF',
          transition: 'left 0.35s cubic-bezier(0.16, 1, 0.3, 1), background 0.35s ease',
          zIndex: 2,
        }}
      >
        {isDark ? <MoonIcon /> : <SunIcon />}
      </span>

      {/* Background icons (faint, indicate the "off" state) */}
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 10,
          top: 9,
          color: 'var(--nr-fg-faint)',
          opacity: isDark ? 0.5 : 0,
          transition: 'opacity 0.3s',
          pointerEvents: 'none',
        }}
      >
        <SunIcon />
      </span>
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          right: 10,
          top: 9,
          color: 'var(--nr-fg-faint)',
          opacity: isDark ? 0 : 0.5,
          transition: 'opacity 0.3s',
          pointerEvents: 'none',
        }}
      >
        <MoonIcon />
      </span>
    </button>
  );
}

// ══════════════════════════════════════════════════════════════════
// Nav group (collapsible)
// ══════════════════════════════════════════════════════════════════

function NavGroup({ item, pathname, openGroups, toggle, collapsed = false, onRequestExpand }) {
  const { t, i18n } = useTranslation('admin');
  const isOpen = openGroups.has(item.code);
  const hasActiveChild = item.children.some((c) => pathname === c.path);
  const isMuted = !!item.muted;
  const label = t(`appLayout.nav.${item.labelKey}`);

  // Collapsed rail: the group can't expand inline (no room for children), so its
  // icon button re-opens the sidebar and pops that group open in one click.
  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => onRequestExpand?.(item.code)}
        title={label}
        aria-label={label}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '13px 0',
          borderRadius: 12,
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          color: hasActiveChild ? 'var(--nr-primary-dark)' : isMuted ? 'var(--nr-fg-muted)' : 'var(--nr-fg)',
          transition: 'all 0.2s',
        }}
        onMouseEnter={(e) => { if (!hasActiveChild) e.currentTarget.style.color = 'var(--nr-primary-dark)'; }}
        onMouseLeave={(e) => { if (!hasActiveChild) e.currentTarget.style.color = isMuted ? 'var(--nr-fg-muted)' : 'var(--nr-fg)'; }}
      >
        <NavIcon name={item.labelKey} />
      </button>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => toggle(item.code)}
        aria-expanded={isOpen}
        aria-controls={`nav-group-${item.code}`}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '13px 8px',
          borderRadius: 12,
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          textAlign: 'left',
          color: hasActiveChild ? 'var(--nr-primary-dark)' : isMuted ? 'var(--nr-fg-muted)' : 'var(--nr-fg)',
          fontFamily: 'var(--font-mono, monospace)',
          fontSize: isMuted ? 11 : 12.5,
          fontWeight: isMuted ? 600 : 700,
          letterSpacing: '0.12em',
          textTransform: 'uppercase',
          transition: 'all 0.2s',
        }}
        onMouseEnter={(e) => { if (!hasActiveChild) e.currentTarget.style.color = 'var(--nr-primary-dark)'; }}
        onMouseLeave={(e) => { if (!hasActiveChild) e.currentTarget.style.color = isMuted ? 'var(--nr-fg-muted)' : 'var(--nr-fg)'; }}
      >
        <span
          style={{
            display: 'inline-flex',
            opacity: isMuted ? 0.7 : 1,
            color: hasActiveChild ? 'var(--nr-primary)' : 'inherit',
          }}
        >
          <NavIcon name={item.labelKey} size={18} />
        </span>
        <span
          style={{
            fontFamily: 'var(--font-mono, monospace)',
            fontSize: 9,
            fontWeight: isMuted ? 500 : 800,
            letterSpacing: '0.18em',
            width: 18,
            textAlign: 'center',
            color: hasActiveChild ? 'var(--nr-primary)' : 'var(--nr-fg-faint)',
            opacity: isMuted ? 0.6 : 1,
          }}
        >
          {localizeDigits(item.code, i18n.language)}
        </span>
        <span style={{ flex: 1 }}>{label}</span>
        <ChevronIcon open={isOpen} />
      </button>

      <div
        id={`nav-group-${item.code}`}
        hidden={!isOpen}
        style={{
          overflow: 'hidden',
          transition: 'all 0.25s ease-out',
          // A rendered child link is ~68px tall (icon + 10px y-padding + 4px
          // gap), not 48 — the old estimate clamped the panel shorter than its
          // content and clipped the last item(s) with no way to scroll to them.
          // 80px/item + a small base keeps comfortable headroom (incl. any
          // label wrap) so every child is always visible.
          maxHeight: isOpen ? `${item.children.length * 80 + 12}px` : 0,
          opacity: isOpen ? 1 : 0,
        }}
      >
        <div style={{ marginLeft: 18, paddingLeft: 12, paddingTop: 4, paddingBottom: 4, position: 'relative' }}>
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: 0,
              top: 6,
              bottom: 6,
              width: 2,
              background: 'var(--nr-bg)',
              boxShadow: 'var(--nr-pressed-sm)',
              borderRadius: 2,
            }}
          />
          {item.children.map((child) => {
            const isActive = pathname === child.path;
            return (
              <Link
                key={child.path}
                to={child.path}
                aria-current={isActive ? 'page' : undefined}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 14px',
                  marginTop: 4,
                  borderRadius: 999,
                  fontSize: 13,
                  fontWeight: isActive ? 650 : 550,
                  color: isActive ? 'var(--nr-primary-dark)' : 'var(--nr-fg)',
                  textDecoration: 'none',
                  background: 'var(--nr-bg)',
                  boxShadow: isActive ? 'var(--nr-pressed-sm)' : 'none',
                  transition: 'all 0.2s',
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.color = 'var(--nr-fg)';
                    e.currentTarget.style.boxShadow = 'var(--nr-raised-xs)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.color = 'var(--nr-fg)';
                    e.currentTarget.style.boxShadow = 'none';
                  }
                }}
              >
                <span style={{ display: 'inline-flex', flexShrink: 0, color: isActive ? 'var(--nr-primary)' : 'var(--nr-fg-faint)' }}>
                  <NavIcon name={child.labelKey} size={17} />
                </span>
                <span style={{ flex: 1, minWidth: 0, overflowWrap: 'break-word', lineHeight: 1.3 }}>{t(`appLayout.nav.${child.labelKey}`)}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════
// Nav link (standalone)
// ══════════════════════════════════════════════════════════════════

function NavLink({ item, pathname, showCode = false, collapsed = false }) {
  const { t, i18n } = useTranslation('admin');
  const isActive = pathname === item.path;
  const label = t(`appLayout.nav.${item.labelKey}`);

  return (
    <Link
      to={item.path}
      aria-current={isActive ? 'page' : undefined}
      title={collapsed ? label : undefined}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: collapsed ? 'center' : 'flex-start',
        // 108px of the 248px rail was padding, leaving nav labels 64px — enough
        // for "Create Assessment" to fragment into "Creat / e / Asses / sment".
        // Trimming the horizontal padding and gap here and on the rail's inner
        // panel widened the label box, but the first pass sized it against a
        // measurement that dropped text-transform/letter-spacing: uppercase
        // ASSESSMENT at 15px + 0.08em needs ~112px and the box gave exactly
        // ~112px, so it still split as "ASSESSMEN / T" at the default desktop
        // width. Shave the gap and tracking a touch so the longest word keeps
        // a real margin instead of losing a coin-flip.
        gap: collapsed ? 0 : 6,
        padding: collapsed ? '13px 0' : '13px 8px',
        borderRadius: 999,
        textDecoration: 'none',
        background: 'var(--nr-bg)',
        boxShadow: isActive ? 'var(--nr-pressed-sm)' : 'var(--nr-raised-xs)',
        color: isActive ? 'var(--nr-primary-dark)' : 'var(--nr-fg)',
        fontSize: 15,
        fontWeight: showCode ? 650 : 600,
        letterSpacing: showCode ? '0.06em' : 'normal',
        textTransform: showCode ? 'uppercase' : 'none',
        transition: 'all 0.2s',
      }}
      onMouseEnter={(e) => {
        if (!isActive) {
          e.currentTarget.style.color = 'var(--nr-fg)';
          e.currentTarget.style.boxShadow = 'var(--nr-raised-sm)';
        }
      }}
      onMouseLeave={(e) => {
        if (!isActive) {
          e.currentTarget.style.color = 'var(--nr-fg)';
          e.currentTarget.style.boxShadow = 'var(--nr-raised-xs)';
        }
      }}
    >
      <span style={{ display: 'inline-flex', flexShrink: 0, color: isActive ? 'var(--nr-primary)' : 'var(--nr-fg-faint)' }}>
        <NavIcon name={item.labelKey} size={collapsed ? 20 : 18} />
      </span>
      {!collapsed && showCode && item.code && (
        <span
          aria-hidden="true"
          style={{
            fontFamily: 'var(--font-mono, monospace)',
            fontSize: 9,
            fontWeight: 800,
            letterSpacing: '0.16em',
            width: 16,
            flexShrink: 0,
            textAlign: 'center',
            color: isActive ? 'var(--nr-primary)' : 'var(--nr-fg-faint)',
          }}
        >
          {localizeDigits(item.code, i18n.language)}
        </span>
      )}
      {!collapsed && <span style={{ flex: 1, minWidth: 0, overflowWrap: 'break-word' }}>{label}</span>}
    </Link>
  );
}

// ══════════════════════════════════════════════════════════════════
// Find current page label for topbar
// ══════════════════════════════════════════════════════════════════

/** Returns the i18n labelKey for the active path, or null if none matched. */
function findLabelKey(pathname, role) {
  if (role === 'admin') {
    for (const item of ADMIN_NAV) {
      if (item.type === 'link' && item.path === pathname) return item.labelKey;
      if (item.type === 'group') {
        for (const child of item.children) {
          if (child.path === pathname) return child.labelKey;
        }
      }
    }
    for (const item of ADMIN_BOTTOM) {
      if (item.path === pathname) return item.labelKey;
    }
  } else {
    const items = ROLE_NAV[role] || ROLE_NAV.candidate;
    const found = items.find((i) => i.path === pathname);
    if (found) return found.labelKey;
  }
  return null;
}

// ══════════════════════════════════════════════════════════════════
// Main Layout
// ══════════════════════════════════════════════════════════════════

export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const { t } = useTranslation(['admin', 'glossary']);
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const role = user?.role || 'candidate';
  const isAdmin = role === 'admin';
  const isReportRoute = location.pathname.startsWith('/reports/');
  // The agent-intake screen is an immersive, viewport-locked workspace: it owns
  // its own internal scroll (chat transcript / rails) and pins a bottom action
  // bar (Finalise). It must fill exactly the area under the 64px topbar with no
  // page padding, otherwise its 100%-height shell overflows and the bottom bar
  // drops below the fold. Treated like the report route's full-bleed handling.
  const isIntakeRoute = location.pathname === '/admin/agent-intake';
  // The dark-glass / starfield treatment (Zedny base + deep-space palette +
  // larger type) is the global default look. It is driven purely by the theme
  // toggle — every role gets the identical look in dark mode — and never paints
  // the Salma-owned cinematic report viewer.
  const spaceTheme = isDark && !isReportRoute;

  const [openGroups, setOpenGroups] = useState(() => {
    const initial = new Set();
    if (isAdmin) {
      for (const item of ADMIN_NAV) {
        if (item.type === 'group' && item.children.some((c) => location.pathname === c.path)) {
          initial.add(item.code);
        }
      }
    }
    return initial;
  });

  // Desktop sidebar fold — persisted so the choice survives reloads. The rail
  // shrinks to an icon-only strip. Ignored on narrow viewports, where the
  // sidebar is already a full-label slide-in drawer.
  const [collapsedPref, setCollapsedPref] = useState(() => {
    try { return localStorage.getItem('nexus-sidebar-collapsed') === '1'; } catch { return false; }
  });
  const [isNarrow, setIsNarrow] = useState(() => {
    try { return !!(window.matchMedia && window.matchMedia('(max-width: 960px)').matches); } catch { return false; }
  });
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    let mq;
    try { mq = window.matchMedia('(max-width: 960px)'); } catch { return undefined; }
    const handler = (e) => setIsNarrow(e.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);
  const collapsed = collapsedPref && !isNarrow;
  const persistCollapsed = useCallback((next) => {
    setCollapsedPref(next);
    try { localStorage.setItem('nexus-sidebar-collapsed', next ? '1' : '0'); } catch { /* ignore */ }
  }, []);
  const toggleCollapsed = useCallback(() => persistCollapsed(!collapsedPref), [persistCollapsed, collapsedPref]);

  // Mobile navigation: sidebar collapses below 960px and slides in on toggle.
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  // Close the mobile nav whenever the route changes. Intentional sync-on-route-change:
  // closing the drawer is a side effect of navigation, not a derivable render value.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setMobileNavOpen(false); }, [location.pathname]);
  // Lock body scroll when the mobile drawer is open.
  useEffect(() => {
    if (!mobileNavOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [mobileNavOpen]);

  const toggleGroup = useCallback((code) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }, []);

  // Clicking a group icon while the rail is folded: reveal the sidebar and pop
  // that group open so the children are immediately reachable.
  const expandAndOpenGroup = useCallback((code) => {
    persistCollapsed(false);
    setOpenGroups((prev) => new Set(prev).add(code));
  }, [persistCollapsed]);

  const pageLabelKey = findLabelKey(location.pathname, role);
  const pageLabel = pageLabelKey
    ? t(`appLayout.nav.${pageLabelKey}`)
    : t('appLayout.defaultPageLabel');
  // Role badge label: prefer the translated glossary entry
  // (e.g. ar: "مدير النظام") and fall back to the raw role string
  // when an unexpected role slips through.
  const roleLabel = t(`glossary:role.name.${role}`, { defaultValue: role });

  return (
    <div className={[spaceTheme && 'zedny-theme', spaceTheme && 'deep-space'].filter(Boolean).join(' ') || undefined} style={{ minHeight: '100vh', display: 'flex', background: 'var(--nr-bg)', position: 'relative' }}>
      {/* Animated deep-space backdrop — paints behind all content (z-index 0). */}
      {spaceTheme && <Starfield />}

      {/* ── Responsive behavior (scoped) ── */}
      <style>{`
        @media (max-width: 960px) {
          aside[aria-label="Primary"] {
            position: fixed !important;
            left: 0; top: 0;
            height: 100dvh !important;
            transform: translateX(${mobileNavOpen ? '0' : '-105%'});
            transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1);
            z-index: 60 !important;
            box-shadow: ${mobileNavOpen ? '24px 0 60px rgba(0,0,0,0.25)' : 'none'};
          }
          main > header { padding-left: 68px !important; }
          .mobile-menu-btn { display: inline-flex !important; }
          .mobile-nav-overlay { display: ${mobileNavOpen ? 'block' : 'none'}; }
          main [style*="padding: 32px 40px"],
          main [style*="padding: 40px 48px"] { padding: 20px !important; }
          main .glass-card, main [class*="grid-cols-"] {
            grid-template-columns: minmax(0, 1fr) !important;
          }
          .sidebar-fold-btn { display: none !important; }
        }
        @media (max-width: 600px) {
          main > header { padding-right: 12px !important; }
          .app-topbar-page,
          .app-topbar-user,
          .app-topbar-presence { display: none !important; }
          .app-topbar-actions {
            min-width: 0;
            margin-left: auto !important;
            gap: 8px !important;
          }
        }
        .mobile-menu-btn { display: none; }
      `}</style>

      {mobileNavOpen && (
        <div
          className="mobile-nav-overlay"
          onClick={() => setMobileNavOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.4)',
            backdropFilter: 'blur(4px)',
            zIndex: 55,
          }}
        />
      )}

      {/* Skip-to-content link */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only"
        style={{
          position: 'fixed',
          top: 8,
          left: 8,
          zIndex: 50,
          padding: '8px 14px',
          borderRadius: 999,
          background: 'var(--nr-primary-dark)',
          color: '#fff',
          fontSize: 12,
          fontWeight: 600,
          textDecoration: 'none',
        }}
      >
        {t('appLayout.actions.skipToContent')}
      </a>

      {/* ── Sidebar ── */}
      <aside
        aria-label={t('appLayout.aria.primary')}
        style={{
          width: collapsed ? 88 : 248,
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          padding: collapsed ? 12 : 18,
          position: 'sticky',
          top: 0,
          height: '100vh',
          zIndex: 5,
          transition: 'width 0.28s cubic-bezier(0.16, 1, 0.3, 1), padding 0.28s ease',
        }}
      >
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            background: 'var(--nr-bg)',
            borderRadius: 24,
            boxShadow: 'var(--nr-raised-lg)',
            padding: collapsed ? '10px' : '20px 8px',
            overflow: 'hidden',
            transition: 'padding 0.28s ease',
          }}
        >
          {/* Logo — links home, the conventional affordance users expect */}
          <div style={{ paddingBottom: collapsed ? 12 : 20, borderBottom: '2px solid transparent', position: 'relative' }}>
            <Link
              to="/dashboard"
              style={{ display: 'flex', alignItems: 'center', gap: 12, justifyContent: collapsed ? 'center' : 'flex-start', textDecoration: 'none', color: 'inherit' }}
            >
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  flexShrink: 0,
                  background: 'linear-gradient(135deg, #5DE0D1, #2DB4A5)',
                  display: 'grid',
                  placeItems: 'center',
                  boxShadow:
                    '-3px -3px 6px rgba(255,255,255,0.9), 3px 3px 8px rgba(45,180,165,0.35), inset 1px 1px 2px rgba(255,255,255,0.4)',
                }}
              >
                <span style={{ fontSize: 16, fontWeight: 800, color: '#FFF', letterSpacing: '-0.04em' }}>N</span>
              </div>
              {!collapsed && (
                <div>
                  <h1
                    style={{
                      fontSize: 14,
                      fontWeight: 800,
                      letterSpacing: '0.2em',
                      color: 'var(--nr-fg)',
                      margin: 0,
                    }}
                  >
                    NEXUS
                  </h1>
                  <p
                    style={{
                      fontSize: 9,
                      color: 'var(--nr-fg-muted)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.15em',
                      margin: '2px 0 0',
                      fontFamily: 'var(--font-mono, monospace)',
                    }}
                  >
                    {t('appLayout.brandSub', { role: roleLabel })}
                  </p>
                </div>
              )}
            </Link>

            {/* Fold / unfold the rail — hidden on narrow viewports (drawer mode). */}
            <button
              type="button"
              onClick={toggleCollapsed}
              title={collapsed ? t('appLayout.actions.expandSidebar', { defaultValue: 'Expand sidebar' }) : t('appLayout.actions.collapseSidebar', { defaultValue: 'Collapse sidebar' })}
              aria-label={collapsed ? t('appLayout.actions.expandSidebar', { defaultValue: 'Expand sidebar' }) : t('appLayout.actions.collapseSidebar', { defaultValue: 'Collapse sidebar' })}
              aria-expanded={!collapsed}
              className="sidebar-fold-btn"
              style={{
                marginTop: 14,
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '8px 0',
                borderRadius: 12,
                background: 'var(--nr-bg)',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--nr-fg-muted)',
                boxShadow: 'var(--nr-raised-xs)',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--nr-primary-dark)'; e.currentTarget.style.boxShadow = 'var(--nr-raised-sm)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--nr-fg-muted)'; e.currentTarget.style.boxShadow = 'var(--nr-raised-xs)'; }}
            >
              <CollapseToggleIcon collapsed={collapsed} />
            </button>

            <div
              aria-hidden="true"
              style={{
                marginTop: collapsed ? 12 : 18,
                height: 2,
                background: 'var(--nr-bg)',
                boxShadow: 'var(--nr-pressed-sm)',
                borderRadius: 2,
              }}
            />
          </div>

          {/* Navigation */}
          <nav
            style={{
              flex: 1,
              // Without min-height:0 a flex child won't shrink below its content,
              // so overflowY:auto can't kick in — the long admin nav (groups +
              // bottom links) gets pushed past the fold instead of scrolling.
              minHeight: 0,
              marginTop: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              overflowY: 'auto',
              paddingRight: 4,
            }}
          >
            {isAdmin ? (
              <>
                {ADMIN_NAV.map((item) =>
                  item.type === 'group' ? (
                    <NavGroup
                      key={item.code}
                      item={item}
                      pathname={location.pathname}
                      openGroups={openGroups}
                      toggle={toggleGroup}
                      collapsed={collapsed}
                      onRequestExpand={expandAndOpenGroup}
                    />
                  ) : (
                    <NavLink key={item.path} item={item} pathname={location.pathname} showCode collapsed={collapsed} />
                  )
                )}
              </>
            ) : (
              (ROLE_NAV[role] || ROLE_NAV.candidate).map((item) =>
                item.type === 'group' ? (
                  <NavGroup
                    key={item.code}
                    item={item}
                    pathname={location.pathname}
                    openGroups={openGroups}
                    toggle={toggleGroup}
                    collapsed={collapsed}
                    onRequestExpand={expandAndOpenGroup}
                  />
                ) : (
                  <NavLink key={item.path} item={item} pathname={location.pathname} collapsed={collapsed} />
                )
              )
            )}
          </nav>

          {/* Bottom links (admin only) */}
          {isAdmin && (
            <div
              style={{
                marginTop: 12,
                paddingTop: 12,
                borderTop: 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                position: 'relative',
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 2,
                  background: 'var(--nr-bg)',
                  boxShadow: 'var(--nr-pressed-sm)',
                  borderRadius: 2,
                }}
              />
              {ADMIN_BOTTOM.map((item) => (
                <NavLink key={item.path} item={item} pathname={location.pathname} collapsed={collapsed} />
              ))}
            </div>
          )}

          {/* User area */}
          <div
            style={{
              marginTop: 14,
              paddingTop: 14,
              position: 'relative',
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: 2,
                background: 'var(--nr-bg)',
                boxShadow: 'var(--nr-pressed-sm)',
                borderRadius: 2,
              }}
            />
            <Link
              to="/profile"
              aria-label={t('appLayout.actions.openProfile')}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: collapsed ? 'center' : 'flex-start',
                gap: 10,
                padding: collapsed ? '10px 0 12px' : '10px 4px 12px',
                textDecoration: 'none',
                color: 'inherit',
                borderRadius: 12,
                cursor: 'pointer',
                transition: 'box-shadow 0.2s',
              }}
              onMouseEnter={(e) => { e.currentTarget.style.boxShadow = 'var(--nr-pressed-sm)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.boxShadow = 'none'; }}
            >
              <div
                title={collapsed ? user?.full_name : undefined}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 12,
                  background: 'linear-gradient(135deg, #5DE0D1, #2DB4A5)',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 13,
                  fontWeight: 700,
                  color: '#FFF',
                  boxShadow:
                    '-3px -3px 6px rgba(255,255,255,0.9), 3px 3px 6px rgba(45,180,165,0.3), inset 1px 1px 2px rgba(255,255,255,0.4)',
                  flexShrink: 0,
                }}
              >
                {user?.full_name?.charAt(0)?.toUpperCase() || '?'}
              </div>
              {!collapsed && (
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--nr-fg)',
                      margin: 0,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {user?.full_name}
                  </p>
                  <p
                    style={{
                      fontSize: 10,
                      color: 'var(--nr-fg-muted)',
                      margin: '2px 0 0',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {user?.email}
                  </p>
                </div>
              )}
            </Link>
            <button
              type="button"
              onClick={logout}
              title={collapsed ? t('appLayout.actions.signOut') : undefined}
              aria-label={t('appLayout.actions.signOut')}
              style={{
                width: '100%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: collapsed ? 0 : 8,
                padding: collapsed ? '10px 0' : '10px 14px',
                borderRadius: 999,
                background: 'var(--nr-bg)',
                color: 'var(--nr-fg-muted)',
                border: 'none',
                cursor: 'pointer',
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                boxShadow: 'var(--nr-raised-xs)',
                transition: 'all 0.2s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.color = 'var(--nr-low)';
                e.currentTarget.style.boxShadow = 'var(--nr-raised-sm)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.color = 'var(--nr-fg-muted)';
                e.currentTarget.style.boxShadow = 'var(--nr-raised-xs)';
              }}
            >
              <LogoutIcon />{!collapsed && <> {t('appLayout.actions.signOut')}</>}
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main content ── */}
      <main
        style={{
          flex: 1,
          // min-width:0 lets this flex item shrink below its content's intrinsic
          // width. Without it, a wide child (e.g. the 11-column blueprint table)
          // forces <main> past the viewport, scrolling the whole page sideways
          // instead of scrolling inside the table — which drags the sticky
          // sidebar out of view and strands far-right action buttons.
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          minHeight: isReportRoute ? 0 : '100vh',
          // Intake is a viewport-locked workspace. Give <main> a DEFINITE height
          // (not just min-height) so its flex-child #main-content gets a resolved
          // height, the chat shell's height:100% resolves against it, and the
          // transcript scrolls INTERNALLY. Without this, .ai-shell falls back to
          // content height and every new message grows the whole page.
          ...(isIntakeRoute ? { height: '100vh', minHeight: 0, overflow: 'hidden' } : null),
          position: 'relative',
        }}
      >
        {/* Topbar */}
        <header
          className="app-topbar"
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            padding: '0 32px 0 12px',
            position: 'sticky',
            top: 0,
            zIndex: 10,
            background: 'var(--nr-bg)',
            boxShadow: '0 10px 22px -18px rgba(var(--nr-sh-dark), 0.35)',
          }}
        >
          {/* Mobile menu toggle — hidden on desktop via the style block above */}
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={mobileNavOpen ? t('appLayout.actions.closeMenu') : t('appLayout.actions.openMenu')}
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((v) => !v)}
            style={{
              position: 'fixed',
              top: 12,
              left: 12,
              width: 44,
              height: 44,
              borderRadius: 12,
              background: 'var(--nr-bg)',
              border: 'none',
              boxShadow: 'var(--nr-raised-sm)',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              zIndex: 70,
              color: 'var(--nr-fg)',
              padding: 0,
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {mobileNavOpen ? (
                <>
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </>
              ) : (
                <>
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </>
              )}
            </svg>
          </button>

          <div
            className="app-topbar-page"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 18px',
              borderRadius: 999,
              background: 'var(--nr-bg)',
              boxShadow: 'var(--nr-pressed-sm)',
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: 'var(--nr-primary)',
                boxShadow: '0 0 8px var(--nr-primary)',
              }}
            />
            <h2
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: 'var(--nr-fg)',
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                margin: 0,
                fontFamily: 'var(--font-mono, monospace)',
              }}
            >
              {pageLabel}
            </h2>
          </div>

          <div
            className="app-topbar-actions"
            style={{
              marginLeft: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <span
              className="app-topbar-user"
              style={{
                fontSize: 12,
                color: 'var(--nr-fg-muted)',
                fontWeight: 500,
              }}
            >
              {user?.full_name}
            </span>
            <div
              className="app-topbar-presence"
              aria-hidden="true"
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: 'var(--nr-primary)',
                boxShadow: '0 0 0 3px rgba(77, 212, 197, 0.2), 0 0 8px var(--nr-primary)',
              }}
            />
            <LanguageSwitcher />
            <NotificationBell />
            <ThemeToggle />
          </div>
        </header>

        {/* Page content */}
        <div
          id="main-content"
          style={{
            flex: isReportRoute ? '0 0 auto' : 1,
            // Same reason as <main>: keep wide content (tables) from forcing the
            // column wider than the viewport so child overflow-x containers scroll
            // internally instead of the whole page.
            minWidth: 0,
            // Intake owns the full content area edge-to-edge and never lets the
            // page scroll — its height:100% shell fills exactly here and pins its
            // own bottom (Finalise) bar.
            padding: isIntakeRoute ? 0 : (isReportRoute ? (isNarrow ? '16px 16px 0' : '32px 32px 0') : 32),
            // Lock vertical (keeps Finalise pinned in view) but keep horizontal
            // scroll for the shell's 1280px min-width on narrow screens.
            ...(isIntakeRoute ? { overflowY: 'hidden', overflowX: 'auto', minHeight: 0 } : null),
            position: 'relative',
            zIndex: 1,
          }}
        >
          <Outlet />
        </div>
      </main>
      <Toaster />
    </div>
  );
}
