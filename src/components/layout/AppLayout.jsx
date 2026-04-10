import { useState, useCallback } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';

// ── Design tokens ───────────────────────────────────────────────────────────

const GOLD = '#c9a84c';
const BG = '#070b14';
const BG_MAIN = '#0a0f1a';

// ── Admin nav — grouped with collapsible sections ───────────────────────────

const ADMIN_NAV = [
  { type: 'link', label: 'Dashboard', path: '/dashboard', code: '00' },
  {
    type: 'group', label: 'Assessment Setup', code: '01',
    children: [
      { label: 'Item Banks', path: '/admin/item-banks' },
      { label: 'Item Explorer', path: '/admin/item-explorer' },
      { label: 'Forms', path: '/admin/forms' },
      { label: 'Assessment Agent', path: '/admin/assessment-agent' },
    ],
  },
  {
    type: 'group', label: 'Operations', code: '02',
    children: [
      { label: 'Assessments', path: '/admin/assessments' },
      { label: 'Sessions', path: '/admin/sessions' },
      { label: 'Scoring', path: '/admin/scoring' },
    ],
  },
  {
    type: 'group', label: 'Intelligence', code: '03',
    children: [
      { label: 'Context', path: '/admin/context-form' },
      { label: 'Domain 6', path: '/admin/domain6' },
      { label: 'Role-Fit', path: '/admin/role-fit' },
    ],
  },
  {
    type: 'group', label: 'Quality', code: '04',
    children: [
      { label: 'QC Review', path: '/admin/qc' },
      { label: 'Blueprints', path: '/admin/blueprints' },
    ],
  },
  { type: 'link', label: 'Reports', path: '/reports', code: '05' },
  { type: 'link', label: 'Analytics', path: '/admin/analytics', code: '06' },
  { type: 'link', label: 'Users', path: '/admin/users', code: '07' },
];

const ADMIN_BOTTOM = [
  { label: 'Settings', path: '/settings' },
  { label: 'Profile', path: '/profile' },
];

// ── Simple flat nav for non-admin roles ─────────────────────────────────────

const ROLE_NAV = {
  candidate: [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Assessments', path: '/assessments' },
    { label: 'Reports', path: '/reports' },
    { label: 'Profile', path: '/profile' },
  ],
  assessor: [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Sessions', path: '/admin/sessions' },
    { label: 'Reports', path: '/reports' },
    { label: 'Profile', path: '/profile' },
  ],
  manager: [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Reports', path: '/reports' },
    { label: 'Blueprints', path: '/admin/blueprints' },
    { label: 'Profile', path: '/profile' },
  ],
  governance: [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Blueprints', path: '/admin/blueprints' },
    { label: 'Governance', path: '/admin/governance' },
    { label: 'Profile', path: '/profile' },
  ],
  analytics: [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Analytics', path: '/admin/analytics' },
    { label: 'Profile', path: '/profile' },
  ],
};

// ── Chevron icon ────────────────────────────────────────────────────────────

function ChevronIcon({ open }) {
  return (
    <svg
      aria-hidden="true"
      className="size-3 text-slate-600 transition-transform duration-200"
      style={{ transform: open ? 'rotate(90deg)' : 'rotate(0deg)' }}
      viewBox="0 0 16 16" fill="currentColor"
    >
      <path d="M6.22 4.22a.75.75 0 0 1 1.06 0l3.25 3.25a.75.75 0 0 1 0 1.06l-3.25 3.25a.75.75 0 0 1-1.06-1.06L8.94 8 6.22 5.28a.75.75 0 0 1 0-1.06Z" />
    </svg>
  );
}

// ── Nav group (collapsible) ─────────────────────────────────────────────────

function NavGroup({ item, pathname, openGroups, toggle }) {
  const isOpen = openGroups.has(item.code);
  const hasActiveChild = item.children.some((c) => pathname === c.path);

  return (
    <div>
      {/* Group header */}
      <button
        type="button"
        onClick={() => toggle(item.code)}
        aria-expanded={isOpen}
        aria-controls={`nav-group-${item.code}`}
        className="group w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-left transition-colors duration-150 hover:bg-white/[0.03]"
      >
        <span
          className="font-mono text-[9px] font-bold tracking-widest w-5 text-center transition-colors"
          style={{ color: hasActiveChild ? GOLD : 'rgb(71,85,105)' }}
        >
          {item.code}
        </span>
        <span className={`flex-1 text-[12px] font-semibold uppercase tracking-[0.08em] transition-colors ${hasActiveChild ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'}`}>
          {item.label}
        </span>
        <ChevronIcon open={isOpen} />
      </button>

      {/* Children — animated collapse */}
      <div
        id={`nav-group-${item.code}`}
        hidden={!isOpen}
        className="overflow-hidden transition-all duration-200 ease-out"
        style={{
          maxHeight: isOpen ? `${item.children.length * 36}px` : '0px',
          opacity: isOpen ? 1 : 0,
        }}
      >
        <div className="ml-5 border-l border-white/[0.06] pl-2 py-0.5">
          {item.children.map((child) => {
            const isActive = pathname === child.path;
            return (
              <Link
                key={child.path}
                to={child.path}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md text-[12px] transition-all duration-150 ${
                  isActive
                    ? 'text-white bg-white/[0.05]'
                    : 'text-slate-500 hover:text-slate-200 hover:bg-white/[0.02]'
                }`}
              >
                {isActive && (
                  <span aria-hidden="true" className="size-1 rounded-full shrink-0" style={{ backgroundColor: GOLD, boxShadow: `0 0 4px ${GOLD}` }} />
                )}
                <span className={isActive ? 'font-medium' : ''}>{child.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── Nav link (standalone) ───────────────────────────────────────────────────

function NavLink({ item, pathname, showCode = false }) {
  const isActive = pathname === item.path;

  return (
    <Link
      to={item.path}
      aria-current={isActive ? 'page' : undefined}
      className={`group flex items-center gap-2.5 px-3 py-2 rounded-md text-[12px] transition-all duration-150 ${
        isActive
          ? 'bg-white/[0.05] text-white'
          : 'text-slate-500 hover:text-slate-200 hover:bg-white/[0.03]'
      }`}
    >
      {showCode && item.code && (
        <span
          aria-hidden="true"
          className="font-mono text-[9px] font-bold tracking-widest w-5 text-center"
          style={{ color: isActive ? GOLD : 'rgb(71,85,105)' }}
        >
          {item.code}
        </span>
      )}
      {isActive && !showCode && (
        <span aria-hidden="true" className="size-1 rounded-full shrink-0" style={{ backgroundColor: GOLD, boxShadow: `0 0 4px ${GOLD}` }} />
      )}
      <span className={`${showCode ? 'font-semibold uppercase tracking-[0.08em]' : 'font-medium'}`}>
        {item.label}
      </span>
    </Link>
  );
}

// ── Find current page label for topbar ──────────────────────────────────────

function findLabel(pathname, role) {
  if (role === 'admin') {
    for (const item of ADMIN_NAV) {
      if (item.type === 'link' && item.path === pathname) return item.label;
      if (item.type === 'group') {
        for (const child of item.children) {
          if (child.path === pathname) return child.label;
        }
      }
    }
    for (const item of ADMIN_BOTTOM) {
      if (item.path === pathname) return item.label;
    }
  } else {
    const items = ROLE_NAV[role] || ROLE_NAV.candidate;
    const found = items.find((i) => i.path === pathname);
    if (found) return found.label;
  }
  return 'Nexus';
}

// ── Main Layout ─────────────────────────────────────────────────────────────

export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const role = user?.role || 'candidate';
  const isAdmin = role === 'admin';

  // Auto-open groups that contain the active route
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

  const toggleGroup = useCallback((code) => {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }, []);

  const pageLabel = findLabel(location.pathname, role);

  return (
    <div className="min-h-screen flex" style={{ backgroundColor: BG_MAIN }}>
      {/* Skip-to-content link for keyboard users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:rounded-md focus:bg-[#c9a84c] focus:text-black focus:text-xs focus:font-semibold"
      >
        Skip to main content
      </a>
      {/* ── Sidebar ── */}
      <aside
        aria-label="Primary"
        className="w-60 flex-shrink-0 flex flex-col border-r border-white/[0.06]"
        style={{ backgroundColor: BG }}
      >
        {/* Logo */}
        <div className="px-5 pt-5 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="size-7 rounded-md flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${GOLD}, #e2c06e)` }}>
              <span className="text-[10px] font-black text-black tracking-tight">N</span>
            </div>
            <div>
              <h1 className="text-sm font-black tracking-[3px]" style={{ color: GOLD }}>NEXUS</h1>
              <p className="text-[9px] text-slate-600 uppercase tracking-[0.15em] -mt-0.5">{role} portal</p>
            </div>
          </div>
          <div className="mt-3 h-px" style={{ background: `linear-gradient(90deg, ${GOLD}40, transparent)` }} />
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-2.5 space-y-0.5 overflow-y-auto scrollbar-none">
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
            (ROLE_NAV[role] || ROLE_NAV.candidate).map((item) => (
              <NavLink key={item.path} item={item} pathname={location.pathname} />
            ))
          )}
        </nav>

        {/* Bottom links (admin only — settings/profile) */}
        {isAdmin && (
          <div className="px-2.5 py-2 border-t border-white/[0.04]">
            {ADMIN_BOTTOM.map((item) => (
              <NavLink key={item.path} item={item} pathname={location.pathname} />
            ))}
          </div>
        )}

        {/* User area */}
        <div className="px-4 py-3 border-t border-white/[0.06]">
          <div className="flex items-center gap-2.5 mb-2.5">
            <div
              className="size-8 rounded-md flex items-center justify-center text-[11px] font-bold text-black"
              style={{ background: `linear-gradient(135deg, ${GOLD}, #e2c06e)` }}
            >
              {user?.full_name?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-semibold text-slate-200 truncate">{user?.full_name}</p>
              <p className="text-[10px] text-slate-600 truncate">{user?.email}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={logout}
            className="w-full justify-start text-slate-600 hover:text-rose-400 hover:bg-rose-400/10 transition-all text-[11px] h-7 px-2"
          >
            Sign Out
          </Button>
        </div>
      </aside>

      {/* ── Main content ── */}
      <main className="flex-1 flex flex-col min-h-screen">
        {/* Topbar */}
        <header className="h-12 border-b border-white/[0.05] bg-[#0a0f1a]/80 backdrop-blur-xl flex items-center px-6 sticky top-0 z-10">
          <h2 className="text-[13px] font-semibold text-slate-300 tracking-wide">{pageLabel}</h2>
          <div className="ml-auto flex items-center gap-3">
            <span className="text-[11px] text-slate-500">{user?.full_name}</span>
            <span className="size-1.5 rounded-full" style={{ backgroundColor: GOLD, boxShadow: `0 0 6px ${GOLD}60` }} />
          </div>
        </header>

        {/* Page content */}
        <div id="main-content" className="flex-1 p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
