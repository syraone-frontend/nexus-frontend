import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';

const NAV_ITEMS = {
  admin: [
    { label: 'Dashboard', path: '/dashboard', icon: '\u2B21' },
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
    <div className="min-h-screen flex bg-[#09090b]">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 border-r border-white/[0.06] bg-[#09090b]/80 backdrop-blur-xl">
        {/* Logo */}
        <div className="p-5 border-b border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-400 to-emerald-400 flex items-center justify-center text-black font-bold text-sm">
              N
            </div>
            <div>
              <h1 className="text-sm font-semibold text-white tracking-wide">NEXUS</h1>
              <p className="text-xs text-white/40 uppercase tracking-widest capitalize">{user?.role} portal</p>
            </div>
          </div>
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
                    ? 'bg-cyan-400/10 text-cyan-400 shadow-[inset_0_0_0_1px_rgba(34,211,238,0.15)] shadow-cyan-400/5'
                    : 'text-white/50 hover:text-white/90 hover:bg-white/[0.04]'
                }`}
              >
                <span className={`text-base transition-transform duration-200 group-hover:scale-110 ${isActive ? 'text-cyan-400' : 'text-white/30 group-hover:text-white/60'}`}>
                  {item.icon}
                </span>
                {item.label}
                {isActive && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.6)]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* User area */}
        <div className="p-4 border-t border-white/[0.06]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-white text-xs font-bold ring-2 ring-white/10">
              {user?.full_name?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-white/80 truncate">{user?.full_name}</p>
              <p className="text-xs text-white/30 truncate">{user?.email}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={logout}
            className="w-full justify-start text-white/30 hover:text-rose-400 hover:bg-rose-400/10 transition-all text-xs"
          >
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-h-screen">
        {/* Topbar */}
        <header className="h-14 border-b border-white/[0.06] bg-[#09090b]/60 backdrop-blur-xl flex items-center px-6 sticky top-0 z-10">
          <h2 className="text-sm font-medium text-white/70">
            {navItems.find((i) => i.path === location.pathname)?.label || 'Nexus'}
          </h2>
          <div className="ml-auto flex items-center gap-4">
            <span className="text-xs text-white/30">{user?.full_name}</span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]" />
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
