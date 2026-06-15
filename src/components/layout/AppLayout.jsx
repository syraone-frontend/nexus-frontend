import { useState, useCallback, useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Toaster from '@/components/common/Toaster';
import NotificationBell from '@/components/common/NotificationBell';
import LanguageSwitcher from '@/components/common/LanguageSwitcher.jsx';
import { useAuth } from '@/hooks/useAuth';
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

function NavGroup({ item, pathname, openGroups, toggle }) {
  const { t } = useTranslation('admin');
  const isOpen = openGroups.has(item.code);
  const hasActiveChild = item.children.some((c) => pathname === c.path);
  const isMuted = !!item.muted;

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
          gap: 12,
          padding: '13px 16px',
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
            fontFamily: 'var(--font-mono, monospace)',
            fontSize: 9,
            fontWeight: isMuted ? 500 : 800,
            letterSpacing: '0.18em',
            width: 20,
            textAlign: 'center',
            color: hasActiveChild ? 'var(--nr-primary)' : 'var(--nr-fg-faint)',
            opacity: isMuted ? 0.6 : 1,
          }}
        >
          {item.code}
        </span>
        <span style={{ flex: 1 }}>{t(`appLayout.nav.${item.labelKey}`)}</span>
        <ChevronIcon open={isOpen} />
      </button>

      <div
        id={`nav-group-${item.code}`}
        hidden={!isOpen}
        style={{
          overflow: 'hidden',
          transition: 'all 0.25s ease-out',
          maxHeight: isOpen ? `${item.children.length * 48}px` : 0,
          opacity: isOpen ? 1 : 0,
        }}
      >
        <div style={{ marginLeft: 28, paddingLeft: 14, paddingTop: 4, paddingBottom: 4, position: 'relative' }}>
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
                  fontSize: 14,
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
                {isActive && (
                  <span
                    aria-hidden="true"
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: 'var(--nr-primary)',
                      boxShadow: '0 0 8px var(--nr-primary)',
                      flexShrink: 0,
                    }}
                  />
                )}
                <span>{t(`appLayout.nav.${child.labelKey}`)}</span>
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

function NavLink({ item, pathname, showCode = false }) {
  const { t } = useTranslation('admin');
  const isActive = pathname === item.path;

  return (
    <Link
      to={item.path}
      aria-current={isActive ? 'page' : undefined}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '13px 16px',
        borderRadius: 999,
        textDecoration: 'none',
        background: 'var(--nr-bg)',
        boxShadow: isActive ? 'var(--nr-pressed-sm)' : 'var(--nr-raised-xs)',
        color: isActive ? 'var(--nr-primary-dark)' : 'var(--nr-fg)',
        fontSize: 15,
        fontWeight: showCode ? 650 : 600,
        letterSpacing: showCode ? '0.08em' : 'normal',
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
      {showCode && item.code && (
        <span
          aria-hidden="true"
          style={{
            fontFamily: 'var(--font-mono, monospace)',
            fontSize: 9,
            fontWeight: 800,
            letterSpacing: '0.16em',
            width: 20,
            textAlign: 'center',
            color: isActive ? 'var(--nr-primary)' : 'var(--nr-fg-faint)',
          }}
        >
          {item.code}
        </span>
      )}
      {isActive && !showCode && (
        <span
          aria-hidden="true"
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: 'var(--nr-primary)',
            boxShadow: '0 0 8px var(--nr-primary)',
            flexShrink: 0,
          }}
        />
      )}
      <span>{t(`appLayout.nav.${item.labelKey}`)}</span>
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
          width: 248,
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          padding: 18,
          position: 'sticky',
          top: 0,
          height: '100vh',
          zIndex: 5,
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
            padding: 20,
            overflow: 'hidden',
          }}
        >
          {/* Logo */}
          <div style={{ paddingBottom: 20, borderBottom: '2px solid transparent', position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: 'linear-gradient(135deg, #5DE0D1, #2DB4A5)',
                  display: 'grid',
                  placeItems: 'center',
                  boxShadow:
                    '-3px -3px 6px rgba(255,255,255,0.9), 3px 3px 8px rgba(45,180,165,0.35), inset 1px 1px 2px rgba(255,255,255,0.4)',
                }}
              >
                <span style={{ fontSize: 16, fontWeight: 800, color: '#FFF', letterSpacing: '-0.04em' }}>N</span>
              </div>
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
            </div>
            <div
              aria-hidden="true"
              style={{
                marginTop: 18,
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
                    />
                  ) : (
                    <NavLink key={item.path} item={item} pathname={location.pathname} showCode />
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
                  />
                ) : (
                  <NavLink key={item.path} item={item} pathname={location.pathname} />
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
                <NavLink key={item.path} item={item} pathname={location.pathname} />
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
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 4px 12px',
              }}
            >
              <div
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
            </div>
            <button
              type="button"
              onClick={logout}
              style={{
                width: '100%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '10px 14px',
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
              <LogoutIcon /> {t('appLayout.actions.signOut')}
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
          position: 'relative',
        }}
      >
        {/* Topbar */}
        <header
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
            style={{
              marginLeft: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
            }}
          >
            <span
              style={{
                fontSize: 12,
                color: 'var(--nr-fg-muted)',
                fontWeight: 500,
              }}
            >
              {user?.full_name}
            </span>
            <div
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
            padding: isReportRoute ? '32px 32px 0' : 32,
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
