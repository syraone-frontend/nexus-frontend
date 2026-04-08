import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';

const NAV_ITEMS = {
  admin: [
    { label: 'Dashboard', path: '/dashboard', icon: '\u2B21' },
    { label: 'Assessments', path: '/admin/assessments', icon: '\u25A3' },
    { label: 'Item Banks', path: '/admin/item-banks', icon: '\u25C8' },
    { label: 'Item Explorer', path: '/admin/item-explorer', icon: '\u25C7' },
    { label: 'Forms', path: '/admin/forms', icon: '\u25A3' },
    { label: 'Sessions', path: '/admin/sessions', icon: '\u25CE' },
    { label: 'Blueprints', path: '/admin/blueprints', icon: '\u25B3' },
    { label: 'Scoring', path: '/admin/scoring', icon: '\u25CE' },
    { label: 'QC Review', path: '/admin/qc', icon: '\u2298' },
    { label: 'Context', path: '/admin/context-form', icon: '\u25D1' },
    { label: 'Domain 6', path: '/admin/domain6', icon: '\u25C9' },
    { label: 'Role-Fit', path: '/admin/role-fit', icon: '\u25C8' },
    { label: 'Reports', path: '/reports', icon: '\u25A4' },
    { label: 'Analytics', path: '/admin/analytics', icon: '\u25EB' },
    { label: 'Users', path: '/admin/users', icon: '\u25C7' },
    { label: 'Settings', path: '/settings', icon: '\u2699' },
    { label: 'Profile', path: '/profile', icon: '\u25D1' },
  ],
  candidate: [
    { label: 'Dashboard', path: '/dashboard', icon: '\u2B21' },
    { label: 'Assessments', path: '/assessments', icon: '\u25C8' },
    { label: 'Reports', path: '/reports', icon: '\u25A4' },
    { label: 'Profile', path: '/profile', icon: '\u25D1' },
  ],
  assessor: [
    { label: 'Dashboard', path: '/dashboard', icon: '\u2B21' },
    { label: 'Sessions', path: '/admin/sessions', icon: '\u25C8' },
    { label: 'Reports', path: '/reports', icon: '\u25A4' },
    { label: 'Profile', path: '/profile', icon: '\u25D1' },
  ],
  manager: [
    { label: 'Dashboard', path: '/dashboard', icon: '\u2B21' },
    { label: 'Reports', path: '/reports', icon: '\u25A4' },
    { label: 'Blueprints', path: '/admin/blueprints', icon: '\u25B3' },
    { label: 'Profile', path: '/profile', icon: '\u25D1' },
  ],
  governance: [
    { label: 'Dashboard', path: '/dashboard', icon: '\u2B21' },
    { label: 'Blueprints', path: '/admin/blueprints', icon: '\u25B3' },
    { label: 'Governance', path: '/admin/governance', icon: '\u2298' },
    { label: 'Profile', path: '/profile', icon: '\u25D1' },
  ],
  analytics: [
    { label: 'Dashboard', path: '/dashboard', icon: '\u2B21' },
    { label: 'Analytics', path: '/admin/analytics', icon: '\u25EB' },
    { label: 'Profile', path: '/profile', icon: '\u25D1' },
  ],
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navItems = NAV_ITEMS[user?.role] || NAV_ITEMS.candidate;

  return (
    <div className="min-h-screen flex bg-[#0a0f1a]">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 border-r border-white/[0.06] bg-[#070b14]">
        {/* Logo */}
        <div className="p-5 border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-[800] text-[#d4a853] tracking-[4px]">NEXUS</h1>
          </div>
          <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-1 capitalize">{user?.role} portal</p>
          {/* Gold divider */}
          <div className="mt-3 h-px bg-[#d4a853]/30" />
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`group flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-white/[0.05] text-white border-l-2 border-l-[#d4a853]'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border-l-2 border-l-transparent'
                }`}
              >
                <span className={`text-base transition-transform duration-200 group-hover:scale-110 ${isActive ? 'text-[#d4a853]' : 'text-slate-500 group-hover:text-slate-300'}`}>
                  {item.icon}
                </span>
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* User area */}
        <div className="p-4 border-t border-white/[0.06]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-[#1e293b] flex items-center justify-center text-white text-xs font-bold ring-2 ring-[#d4a853]/50">
              {user?.full_name?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-white/80 truncate">{user?.full_name}</p>
              <p className="text-xs text-slate-500 truncate">{user?.email}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={logout}
            className="w-full justify-start text-slate-500 hover:text-rose-400 hover:bg-rose-400/10 transition-all text-xs"
          >
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-h-screen">
        {/* Topbar */}
        <header className="h-14 border-b border-white/[0.05] bg-[#0a0f1a]/80 backdrop-blur-xl flex items-center px-6 sticky top-0 z-10">
          {/* Mobile menu button */}
          <button className="md:hidden mr-3 text-[#d4a853]">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <h2 className="text-sm font-medium text-white/70">
            {navItems.find((i) => i.path === location.pathname)?.label || 'Nexus'}
          </h2>
          <div className="ml-auto flex items-center gap-4">
            <span className="text-xs text-slate-400">{user?.full_name}</span>
            <span className="w-2 h-2 rounded-full bg-[#d4a853] shadow-[0_0_6px_rgba(212,168,83,0.6)]" />
          </div>
        </header>

        {/* Page content */}
        <div className="flex-1 p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
