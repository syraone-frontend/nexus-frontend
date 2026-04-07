import { Outlet, Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';

const NAV_ITEMS = {
  admin: [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Item Banks', path: '/admin/item-banks' },
    { label: 'Item Explorer', path: '/admin/item-explorer' },
    { label: 'Forms', path: '/admin/forms' },
    { label: 'Sessions', path: '/admin/sessions' },
    { label: 'Blueprints', path: '/admin/blueprints' },
    { label: 'Scoring', path: '/admin/scoring' },
    { label: 'QC Review', path: '/admin/qc' },
    { label: 'Analytics', path: '/admin/analytics' },
  ],
  candidate: [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Assessments', path: '/assessments' },
    { label: 'Reports', path: '/reports' },
  ],
  assessor: [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Sessions', path: '/admin/sessions' },
    { label: 'Reports', path: '/reports' },
  ],
  manager: [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Reports', path: '/reports' },
    { label: 'Blueprints', path: '/admin/blueprints' },
  ],
  governance: [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Blueprints', path: '/admin/blueprints' },
    { label: 'Governance', path: '/admin/governance' },
  ],
  analytics: [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Analytics', path: '/admin/analytics' },
  ],
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navItems = NAV_ITEMS[user?.role] || NAV_ITEMS.candidate;

  return (
    <div className="min-h-screen flex">
      {/* Sidebar */}
      <aside className="w-64 bg-gray-900 text-white flex flex-col">
        <div className="p-4 border-b border-gray-700">
          <h1 className="text-lg font-bold">Nexus</h1>
          <p className="text-sm text-gray-400 capitalize">{user?.role} Portal</p>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`block px-3 py-2 rounded-md text-sm ${
                location.pathname === item.path
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-300 hover:bg-gray-800 hover:text-white'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="p-4 border-t border-gray-700">
          <p className="text-sm text-gray-400 truncate">{user?.email}</p>
          <Button variant="ghost" size="sm" onClick={logout} className="mt-2 text-gray-400 hover:text-white w-full justify-start">
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 bg-gray-50">
        {/* Topbar */}
        <header className="h-14 bg-white border-b flex items-center px-6">
          <h2 className="text-lg font-semibold text-gray-800">
            {navItems.find((i) => i.path === location.pathname)?.label || 'Nexus'}
          </h2>
          <div className="ml-auto text-sm text-gray-500">
            {user?.full_name}
          </div>
        </header>
        {/* Page content */}
        <div className="p-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
