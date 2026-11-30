import { useState, useCallback, useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import NotificationBell from '@/components/common/NotificationBell';
import LanguageSwitcher from '@/components/common/LanguageSwitcher.jsx';
import { useAuth } from '@/hooks/useAuth';
import { localizeDigits } from '@/utils/localizeDigits';
import { useTheme } from '@/hooks/useTheme';
import BrandMark from '@/components/brand/BrandMark';
import { ADMIN_NAV, ADMIN_BOTTOM, ROLE_NAV } from './navConfig';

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
        color: 'var(--sy-muted)',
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
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M6 14H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h3" strokeLinecap="round" />
      <path d="M11 11l3-3-3-3M14 8H6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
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

function NavIcon({ name, size = 18 }) {
  const p = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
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
// Theme toggle — glass icon button: moon in light, sun in dark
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
      className="sy-ibtn"
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

// ══════════════════════════════════════════════════════════════════
// Nav group (collapsible)
// ══════════════════════════════════════════════════════════════════

// Shared by every sidebar row so icons and labels line up.
const NAV_ICON_GAP = 6;
const NAV_CODE_WIDTH = 16;

// Nav labels wrap only between words (never mid-word, e.g. "Assessme / nts"),
// at most two lines, then end in an ellipsis; the row's `title` shows the rest.
const NAV_LABEL_STYLE = {
  flex: 1,
  minWidth: 0,
  overflowWrap: 'normal',
  wordBreak: 'normal',
  hyphens: 'manual',
  lineHeight: 1.3,
  display: '-webkit-box',
  WebkitBoxOrient: 'vertical',
  WebkitLineClamp: 2,
  overflow: 'hidden',
};

// `showCode` = the admin rail's numbered style: its groups read as section
// labels (DESIGN §4 group label). Role menus have no codes, so their groups use
// the same row style as their plain links.
// Colours, hover and the active ink pill live in the scoped <style> block of
// AppLayout (.sy-nav-*), so only layout stays inline here.
function NavGroup({ item, pathname, openGroups, toggle, collapsed = false, onRequestExpand, showCode = false }) {
  const { t, i18n } = useTranslation('admin');
  const isOpen = openGroups.has(item.code);
  const hasActiveChild = item.children.some((c) => pathname === c.path);
  const isMuted = !!item.muted;
  const label = t(`appLayout.nav.${item.labelKey}`);
  const stateClass = `${hasActiveChild ? ' has-active-child' : ''}${isMuted ? ' is-muted' : ''}`;

  // Collapsed rail: the group can't expand inline (no room for children), so its
  // icon button re-opens the sidebar and pops that group open in one click.
  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => onRequestExpand?.(item.code)}
        title={label}
        aria-label={label}
        className={`sy-nav-item is-collapsed${stateClass}`}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 44,
          padding: 0,
          borderRadius: 14,
          border: 'none',
          cursor: 'pointer',
        }}
      >
        <span className="sy-nav-ico" style={{ display: 'inline-flex' }}>
          <NavIcon name={item.labelKey} />
        </span>
      </button>
    );
  }

  const headerStyle = showCode
    ? {
        minHeight: 40,
        fontSize: 11.5,
        fontWeight: 700,
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
      }
    : {
        // Same row as NavLink so the group reads as one of the menu items
        minHeight: 44,
        fontSize: 13.5,
        fontWeight: 600,
      };

  return (
    <div>
      <button
        type="button"
        onClick={() => toggle(item.code)}
        aria-expanded={isOpen}
        aria-controls={`nav-group-${item.code}`}
        title={label}
        className={`sy-nav-item ${showCode ? 'sy-nav-group--label' : 'sy-nav-group'}${stateClass}`}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: NAV_ICON_GAP,
          padding: '6px 8px',
          borderRadius: 14,
          border: 'none',
          cursor: 'pointer',
          textAlign: 'start',
          ...headerStyle,
        }}
      >
        <span className="sy-nav-ico" style={{ display: 'inline-flex', flexShrink: 0 }}>
          <NavIcon name={item.labelKey} />
        </span>
        {showCode && (
          <span
            aria-hidden="true"
            className="sy-nav-code"
            style={{ width: NAV_CODE_WIDTH }}
          >
            {localizeDigits(item.code, i18n.language)}
          </span>
        )}
        <span style={NAV_LABEL_STYLE}>{label}</span>
        <span style={{ display: 'inline-flex', flexShrink: 0, paddingInlineEnd: 4 }}>
          <ChevronIcon open={isOpen} />
        </span>
      </button>

      <div
        id={`nav-group-${item.code}`}
        hidden={!isOpen}
        style={{
          overflow: 'hidden',
          transition: 'opacity 0.25s ease-out',
          // A rendered child link is ~44px tall (+4px gap); 80px/item + a small
          // base keeps comfortable headroom (incl. any label wrap) so every
          // child is always visible and never clipped.
          maxHeight: isOpen ? `${item.children.length * 80 + 12}px` : 0,
          opacity: isOpen ? 1 : 0,
        }}
      >
        {/* Guide line sits under the group icon's centre (8px padding + 9px). Logical
            insets keep the indent on the correct side in Arabic (RTL). */}
        <div style={{ marginInlineStart: 16, paddingInlineStart: 8, paddingTop: 2, paddingBottom: 4, position: 'relative' }}>
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              insetInlineStart: 0,
              top: 8,
              bottom: 8,
              width: 1,
              background: 'var(--sy-line-2)',
              borderRadius: 1,
            }}
          />
          {item.children.map((child) => {
            const isActive = pathname === child.path;
            return (
              <Link
                key={child.path}
                to={child.path}
                aria-current={isActive ? 'page' : undefined}
                title={t(`appLayout.nav.${child.labelKey}`)}
                className="sy-nav-item"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  minHeight: 40,
                  padding: '6px 8px',
                  paddingInlineEnd: 18,
                  marginTop: 4,
                  borderRadius: 14,
                  fontSize: 13,
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                <span className="sy-nav-ico" style={{ display: 'inline-flex', flexShrink: 0 }}>
                  <NavIcon name={child.labelKey} size={17} />
                </span>
                <span style={NAV_LABEL_STYLE}>{t(`appLayout.nav.${child.labelKey}`)}</span>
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
      title={label}
      className={`sy-nav-item${collapsed ? ' is-collapsed' : ''}`}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: collapsed ? 'center' : 'flex-start',
        // Keep the horizontal padding and gap tight so the label box stays
        // wide enough that long words ("Assessments") never fragment. The
        // extra inline-end padding leaves room for the active item's dot.
        gap: collapsed ? 0 : NAV_ICON_GAP,
        padding: collapsed ? '0' : '6px 8px',
        paddingInlineEnd: collapsed ? 0 : 18,
        minHeight: 44,
        borderRadius: 14,
        textDecoration: 'none',
        fontSize: 13.5,
        fontWeight: 600,
        // Sentence case, no tracking (Syra): the old uppercase admin style is retired.
        letterSpacing: 'normal',
        textTransform: 'none',
      }}
    >
      <span className="sy-nav-ico" style={{ display: 'inline-flex', flexShrink: 0 }}>
        <NavIcon name={item.labelKey} />
      </span>
      {!collapsed && showCode && item.code && (
        <span
          aria-hidden="true"
          className="sy-nav-code"
          style={{ width: NAV_CODE_WIDTH }}
        >
          {localizeDigits(item.code, i18n.language)}
        </span>
      )}
      {!collapsed && <span style={NAV_LABEL_STYLE}>{label}</span>}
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
  const { t, i18n } = useTranslation(['admin', 'glossary']);
  // The mobile drawer slides in from the reading start (right in Arabic)
  const isRtl = i18n.dir() === 'rtl';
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
  // (Syra rebrand: the old dark-glass / starfield treatment is retired; the
  // mesh background is rendered once in App.jsx for every route.)
  // Typography/sizing (`.app-ds`) is theme-independent: dark mode is the
  // design reference and light mode must render the same type scale and
  // dimensions — only colours change on a theme switch.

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
  // Escape closes the mobile drawer and hands focus back to its toggle.
  useEffect(() => {
    if (!mobileNavOpen) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setMobileNavOpen(false);
      document.querySelector('.mobile-menu-btn')?.focus();
    };
    document.addEventListener('keydown', onKey);
    // Opening the drawer moves focus into it (the aside precedes <main>, so Tab
    // from the toggle would otherwise land on the page behind the overlay).
    const raf = requestAnimationFrame(() => {
      document.querySelector('aside.app-sidebar a[href], aside.app-sidebar button')?.focus();
    });
    return () => { cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); };
  }, [mobileNavOpen]);
  // Lock body scroll when the mobile drawer is open.
  useEffect(() => {
    if (!mobileNavOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [mobileNavOpen]);

  // Frost the top bar only once the page has scrolled (see .app-topbar CSS).
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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

  const initial = user?.full_name?.charAt(0)?.toUpperCase() || '?';

  return (
    <div
      className={!isReportRoute ? 'app-ds' : undefined}
      style={{
        minHeight: '100vh',
        display: 'flex',
        background: 'transparent',
        position: 'relative',
        // Full-bleed pages (the report's fixed ticker) pin their left edge to
        // this instead of hardcoding the rail's expanded width, so folding
        // the sidebar doesn't leave them stranded with a stale gap.
        '--app-sidebar-w': collapsed ? '88px' : '248px',
      }}
    >

      {/* ── Responsive behavior + Syra shell look (scoped) ── */}
      <style>{`
        /* Sidebar pane: glass with a lit rim (DESIGN §5, elevation 2) */
        .app-sidebar__pane {
          background: var(--sy-glass);
          border: 1px solid var(--sy-rim);
          border-radius: var(--sy-r-card);
          box-shadow: var(--sy-shadow);
          color: var(--sy-text);
        }
        .app-sidebar__rule { height: 1px; background: var(--sy-line); border-radius: 1px; }

        /* Nav rows: transparent, well on hover, ink pill + butter dot when current */
        .sy-nav-item {
          position: relative;
          background: transparent;
          color: var(--sy-text);
          transition: background-color .15s ease, color .15s ease;
        }
        .sy-nav-item:hover { background: var(--sy-well); }
        .sy-nav-item.is-muted { color: var(--sy-muted); }
        .sy-nav-item.is-muted .sy-nav-ico { opacity: .7; }
        .sy-nav-ico { color: var(--sy-muted); }
        .sy-nav-item.has-active-child .sy-nav-ico { color: var(--sy-text); }
        .sy-nav-item.is-collapsed.has-active-child { background: var(--sy-well); }
        .sy-nav-item[aria-current="page"],
        .sy-nav-item[aria-current="page"]:hover {
          background: var(--sy-pill);
          color: var(--sy-on-pill);
        }
        .sy-nav-item[aria-current="page"] .sy-nav-ico,
        .sy-nav-item[aria-current="page"] .sy-nav-code { color: inherit; opacity: .9; }
        .sy-nav-item[aria-current="page"]::after {
          content: '';
          position: absolute;
          inset-inline-end: 8px;
          top: 50%;
          width: 5px; height: 5px;
          margin-top: -2.5px;
          border-radius: 50%;
          background: var(--sy-butter);
        }
        .sy-nav-item.is-collapsed[aria-current="page"]::after { inset-inline-end: 6px; }
        /* Admin rail groups read as section labels (11.5px/700 uppercase .06em, muted) */
        .sy-nav-group--label { color: var(--sy-muted); }
        .sy-nav-group--label.has-active-child { color: var(--sy-text); }
        /* Arabic glyphs read smaller than Latin at the same size: lift the rail a step */
        html[lang="ar"] .sy-nav-item { font-size: 15px !important; }
        html[lang="ar"] .sy-nav-group--label { text-transform: none !important; font-size: 13.5px !important; }
        html[lang="ar"] .app-sidebar__pane p { font-size: 13.5px !important; }
        html[lang="ar"] .sy-nav-code { font-size: 13px; }
        html[lang="ar"] .app-signout { font-size: 14px !important; }
        .sy-nav-code {
          flex-shrink: 0;
          text-align: center;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .01em;
          font-variant-numeric: tabular-nums;
          color: var(--sy-muted);
        }

        /* Icon buttons (DESIGN §9.1 .ibtn / .ibtn--glass) */
        .sy-ibtn {
          width: 40px; height: 40px;
          display: inline-grid; place-items: center;
          padding: 0;
          border-radius: 50%;
          background: var(--sy-glass-2);
          border: 1px solid var(--sy-rim);
          color: var(--sy-text);
          cursor: pointer;
          transition: background-color .15s ease, border-color .15s ease;
        }
        .sy-ibtn:hover { background: var(--sy-glass-3); border-color: var(--sy-line-2); }
        .sy-ibtn--ghost { width: 32px; height: 32px; background: transparent; border-color: transparent; color: var(--sy-muted); }
        .sy-ibtn--ghost:hover { background: var(--sy-well); border-color: transparent; color: var(--sy-text); }

        .app-signout {
          background: transparent;
          border: 1px solid var(--sy-line-2);
          color: var(--sy-muted);
          transition: background-color .15s ease, color .15s ease, border-color .15s ease;
        }
        .app-signout:hover { background: var(--sy-well); color: var(--sy-bad); }
        .app-user-link { transition: background-color .15s ease; }
        .app-user-link:hover { background: var(--sy-well); }

        /* Top bar sits on the mesh (no slab). Once the page scrolls it frosts
           so content passes under it legibly; the edge fades, no hard line. */
        .app-topbar {
          background: transparent;
          transition: background-color .2s ease, box-shadow .2s ease;
        }
        .app-topbar[data-scrolled="true"] {
          background: color-mix(in srgb, var(--sy-bg) 62%, transparent);
          -webkit-backdrop-filter: blur(16px) saturate(1.1);
          backdrop-filter: blur(16px) saturate(1.1);
          box-shadow: 0 1px 0 var(--sy-line);
        }

        @media (max-width: 960px) {
          /* Class, not aria-label: the label is translated ("رئيسي" in Arabic),
             so the drawer rule never matched there and the sidebar stayed in
             the layout, squeezing the page and scrolling it sideways. */
          aside.app-sidebar {
            position: fixed !important;
            inset-inline-start: 0; top: 0;
            height: 100dvh !important;
            transform: translateX(${mobileNavOpen ? '0' : (isRtl ? '105%' : '-105%')});
            transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), visibility 0s linear ${mobileNavOpen ? '0s' : '0.35s'};
            /* Closed drawer: out of the tab order and the a11y tree once it has slid away */
            visibility: ${mobileNavOpen ? 'visible' : 'hidden'};
            z-index: 60 !important;
          }
          /* As a drawer the pane floats over content: use the popover surface */
          aside.app-sidebar .app-sidebar__pane {
            background: var(--sy-glass-3);
            -webkit-backdrop-filter: blur(16px);
            backdrop-filter: blur(16px);
            box-shadow: ${mobileNavOpen ? 'var(--sy-shadow-pop)' : 'none'};
          }
          main > header { padding-inline-start: 68px !important; }
          .mobile-menu-btn { display: inline-grid !important; }
          .mobile-nav-overlay { display: ${mobileNavOpen ? 'block' : 'none'}; }
          main [style*="padding: 32px 40px"],
          main [style*="padding: 40px 48px"] { padding: 20px !important; }
          main .glass-card, main [class*="grid-cols-"] {
            grid-template-columns: minmax(0, 1fr) !important;
          }
          .sidebar-fold-btn { display: none !important; }
        }
        @media (max-width: 600px) {
          main > header { padding-inline-end: 12px !important; }
          .app-topbar-page,
          .app-topbar-user,
          .app-topbar-presence { display: none !important; }
          .app-topbar-actions {
            min-width: 0;
            margin-inline-start: auto !important;
            gap: 8px !important;
          }
        }
        .mobile-menu-btn { display: none; }
        /* Touch screens: every control reaches 44px on its short side (DESIGN §12) */
        @media (pointer: coarse) {
          .sy-nav-item { min-height: 44px !important; }
          .sy-ibtn, .sy-ibtn--ghost { width: 44px; height: 44px; }
          .app-signout, .app-user-link { min-height: 44px !important; }
        }
      `}</style>

      {mobileNavOpen && (
        <div
          className="mobile-nav-overlay"
          onClick={() => setMobileNavOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'var(--sy-backdrop)',
            WebkitBackdropFilter: 'blur(6px)',
            backdropFilter: 'blur(6px)',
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
          insetInlineStart: 8,
          zIndex: 100,
          padding: '10px 16px',
          borderRadius: 999,
          background: 'var(--sy-ink)',
          color: 'var(--sy-on-ink)',
          fontSize: 13.5,
          fontWeight: 600,
          textDecoration: 'none',
        }}
      >
        {t('appLayout.actions.skipToContent')}
      </a>

      {/* ── Sidebar ── */}
      <aside
        className="app-sidebar"
        aria-label={t('appLayout.aria.primary')}
        style={{
          width: collapsed ? 88 : 248,
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          padding: collapsed ? 12 : 16,
          position: 'sticky',
          top: 0,
          height: '100vh',
          zIndex: 5,
          transition: 'width 0.28s cubic-bezier(0.16, 1, 0.3, 1), padding 0.28s ease',
        }}
      >
        <div
          className="app-sidebar__pane"
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            padding: collapsed ? '14px 10px' : '18px 8px 14px',
            overflow: 'hidden',
            transition: 'padding 0.28s ease',
          }}
        >
          {/* Logo — links home, the conventional affordance users expect */}
          <div style={{ paddingBottom: collapsed ? 12 : 14, paddingInline: collapsed ? 0 : 6, position: 'relative' }}>
            <Link
              to="/dashboard"
              style={{ display: 'flex', flexDirection: 'column', alignItems: collapsed ? 'center' : 'flex-start', gap: 6, textDecoration: 'none', color: 'inherit' }}
            >
              {collapsed ? (
                <BrandMark compact />
              ) : (
                <>
                  <h1 style={{ margin: 0, display: 'flex', lineHeight: 1 }}>
                    <BrandMark />
                  </h1>
                  <p
                    style={{
                      fontSize: 12,
                      fontWeight: 500,
                      color: 'var(--sy-muted)',
                      margin: 0,
                      paddingInlineStart: 48,
                      lineHeight: 1.3,
                    }}
                  >
                    {t('appLayout.brandSub', { role: roleLabel })}
                  </p>
                </>
              )}
            </Link>

            {/* Fold / unfold the rail — hidden on narrow viewports (drawer mode). */}
            <button
              type="button"
              onClick={toggleCollapsed}
              title={collapsed ? t('appLayout.actions.expandSidebar', { defaultValue: 'Expand sidebar' }) : t('appLayout.actions.collapseSidebar', { defaultValue: 'Collapse sidebar' })}
              aria-label={collapsed ? t('appLayout.actions.expandSidebar', { defaultValue: 'Expand sidebar' }) : t('appLayout.actions.collapseSidebar', { defaultValue: 'Collapse sidebar' })}
              aria-expanded={!collapsed}
              className="sidebar-fold-btn sy-ibtn sy-ibtn--ghost"
              style={collapsed
                ? { display: 'grid', margin: '12px auto 0' }
                : { position: 'absolute', top: 3, insetInlineEnd: 0 }}
            >
              <CollapseToggleIcon collapsed={collapsed} />
            </button>

            <div aria-hidden="true" className="app-sidebar__rule" style={{ marginTop: collapsed ? 12 : 16 }} />
          </div>

          {/* Navigation */}
          <nav
            style={{
              flex: 1,
              // Without min-height:0 a flex child won't shrink below its content,
              // so overflowY:auto can't kick in — the long admin nav (groups +
              // bottom links) gets pushed past the fold instead of scrolling.
              minHeight: 0,
              marginTop: 4,
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              overflowY: 'auto',
              paddingInline: 4,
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
                      showCode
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
                marginTop: 10,
                paddingTop: 10,
                paddingInline: 4,
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                position: 'relative',
              }}
            >
              <div aria-hidden="true" className="app-sidebar__rule" style={{ position: 'absolute', top: 0, insetInline: 6 }} />
              {ADMIN_BOTTOM.map((item) => (
                <NavLink key={item.path} item={item} pathname={location.pathname} collapsed={collapsed} />
              ))}
            </div>
          )}

          {/* User area */}
          <div
            style={{
              marginTop: 10,
              paddingTop: 10,
              paddingInline: 4,
              position: 'relative',
            }}
          >
            <div aria-hidden="true" className="app-sidebar__rule" style={{ position: 'absolute', top: 0, insetInline: 6 }} />
            <Link
              to="/profile"
              aria-label={t('appLayout.actions.openProfile')}
              className="app-user-link"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: collapsed ? 'center' : 'flex-start',
                gap: 10,
                padding: collapsed ? '6px 0' : '6px',
                marginBottom: 8,
                textDecoration: 'none',
                color: 'inherit',
                borderRadius: 14,
                cursor: 'pointer',
              }}
            >
              <div
                title={collapsed ? user?.full_name : undefined}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: '50%',
                  background: 'color-mix(in srgb, var(--sy-butter) 55%, var(--sy-glass-2))',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 13,
                  fontWeight: 700,
                  color: 'var(--sy-on-butter)',
                  flexShrink: 0,
                }}
              >
                {initial}
              </div>
              {!collapsed && (
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p
                    style={{
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: 'var(--sy-text)',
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
                      fontSize: 12,
                      color: 'var(--sy-muted)',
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
              className="app-signout"
              style={{
                width: '100%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: collapsed ? 0 : 8,
                minHeight: 40,
                padding: collapsed ? '0' : '0 14px',
                borderRadius: 999,
                cursor: 'pointer',
                fontSize: 12.5,
                fontWeight: 600,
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
          // Height of the sticky .app-topbar below; pages with their own sticky
          // bars (e.g. the report viewer) offset by it instead of hiding under it.
          '--app-topbar-h': '64px',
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
          data-scrolled={scrolled ? 'true' : 'false'}
          style={{
            height: 'var(--app-topbar-h)',
            display: 'flex',
            alignItems: 'center',
            padding: '0 32px 0 16px',
            position: 'sticky',
            top: 0,
            zIndex: 10,
          }}
        >
          {/* Mobile menu toggle — hidden on desktop via the style block above */}
          <button
            type="button"
            className="mobile-menu-btn sy-ibtn"
            aria-label={mobileNavOpen ? t('appLayout.actions.closeMenu') : t('appLayout.actions.openMenu')}
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((v) => !v)}
            style={{
              position: 'fixed',
              top: 10,
              insetInlineStart: 12,
              width: 44,
              height: 44,
              zIndex: 70,
            }}
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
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
              minHeight: 40,
              padding: '0 16px',
              borderRadius: 999,
              background: 'var(--sy-glass-2)',
              border: '1px solid var(--sy-rim)',
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: 'var(--sy-butter)',
              }}
            />
            <h2
              style={{
                fontSize: 13.5,
                fontWeight: 600,
                color: 'var(--sy-text)',
                letterSpacing: '-0.005em',
                margin: 0,
              }}
            >
              {pageLabel}
            </h2>
          </div>

          <div
            className="app-topbar-actions"
            style={{
              marginInlineStart: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <span
              className="app-topbar-user"
              style={{
                fontSize: 13.5,
                color: 'var(--sy-muted)',
                fontWeight: 600,
              }}
            >
              {user?.full_name}
            </span>
            <div
              className="app-topbar-presence"
              aria-hidden="true"
              style={{
                position: 'relative',
                width: 44,
                height: 44,
                borderRadius: '50%',
                background: 'color-mix(in srgb, var(--sy-butter) 55%, var(--sy-glass-2))',
                color: 'var(--sy-on-butter)',
                display: 'grid',
                placeItems: 'center',
                fontSize: 15,
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {initial}
              <span
                style={{
                  position: 'absolute',
                  insetInlineEnd: 1,
                  bottom: 1,
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: 'var(--sy-good)',
                  boxShadow: '0 0 0 2px var(--sy-bg)',
                }}
              />
            </div>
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
            padding: isIntakeRoute ? 0 : (isReportRoute ? (isNarrow ? '16px 16px 0' : '32px 32px 0') : 'clamp(16px, 4.5vw, 32px)'),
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
    </div>
  );
}
