import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import PageHeader from '@/components/common/PageHeader';
import LoadingSpinner from '@/components/common/LoadingSpinner';

const ROLE_BADGE_COLORS = {
  admin: 'bg-cyan-400/10 text-cyan-400 border-cyan-400/20',
  candidate: 'bg-emerald-400/10 text-emerald-400 border-emerald-400/20',
  assessor: 'bg-violet-400/10 text-violet-400 border-violet-400/20',
  manager: 'bg-amber-400/10 text-amber-400 border-amber-400/20',
  governance: 'bg-sky-400/10 text-sky-400 border-sky-400/20',
  analytics: 'bg-rose-400/10 text-rose-400 border-rose-400/20',
};

export default function Profile() {
  const { user } = useAuth();

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  if (!user) {
    return <LoadingSpinner text="Loading profile..." />;
  }

  const initials = user.full_name
    ?.split(' ')
    .map((n) => n.charAt(0).toUpperCase())
    .join('')
    .slice(0, 2) || '?';

  return (
    <div className="space-y-8 max-w-3xl">
      <PageHeader title="Profile" subtitle="Your account details and preferences." glowColor="violet" />

      {/* Profile Card */}
      <Card className="bg-transparent border-[#E3E8EC] overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-violet-500/20 via-cyan-500/10 to-emerald-500/20" />
        <CardContent className="relative pt-0">
          <div className="flex items-end gap-4 -mt-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-[#1A2332] text-xl font-bold ring-4 ring-[#09090b] shadow-xl">
              {initials}
            </div>
            <div className="pb-1">
              <h2 className="text-lg font-semibold text-[#1A2332]">{user.full_name}</h2>
              <p className="text-sm text-[#637486]">{user.email}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-8">
            <div>
              <p className="text-xs text-[#637486] uppercase tracking-wider mb-1">Role</p>
              <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${ROLE_BADGE_COLORS[user.role] || 'bg-transparent text-[#4E5E72]'}`}>
                {user.role}
              </span>
            </div>
            <div>
              <p className="text-xs text-[#637486] uppercase tracking-wider mb-1">Status</p>
              <span className="inline-flex items-center gap-1.5 text-sm text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]" />
                Active
              </span>
            </div>
            <div>
              <p className="text-xs text-[#637486] uppercase tracking-wider mb-1">Member Since</p>
              <p className="text-sm text-[#4E5E72] font-mono">{formatDate(user.created_at)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card className="bg-transparent border-[#E3E8EC]">
        <CardHeader className="border-b border-[#E3E8EC]">
          <CardTitle className="text-[#1A2332] text-base flex items-center gap-2">
            <span className="text-[#637486]">&#9919;</span>
            Change Password
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="rounded-lg border border-amber-400/20 bg-amber-400/5 px-4 py-3 mb-5">
            <p className="text-xs text-amber-400">
              Password change is coming soon. This form is a preview of the upcoming feature.
            </p>
          </div>
          <div className="space-y-4 opacity-60 pointer-events-none">
            <div className="space-y-1.5">
              <Label className="text-[#4E5E72]">Current Password</Label>
              <Input
                type="password"
                placeholder="Enter current password"
                className="bg-transparent border-[#E3E8EC] text-[#1A2332] placeholder:text-[#7A8A9A] max-w-md"
                disabled
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[#4E5E72]">New Password</Label>
              <Input
                type="password"
                placeholder="Enter new password"
                className="bg-transparent border-[#E3E8EC] text-[#1A2332] placeholder:text-[#7A8A9A] max-w-md"
                disabled
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[#4E5E72]">Confirm New Password</Label>
              <Input
                type="password"
                placeholder="Confirm new password"
                className="bg-transparent border-[#E3E8EC] text-[#1A2332] placeholder:text-[#7A8A9A] max-w-md"
                disabled
              />
            </div>
            <Button disabled className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black">
              Update Password
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Account Info */}
      <Card className="bg-transparent border-[#E3E8EC]">
        <CardHeader className="border-b border-[#E3E8EC]">
          <CardTitle className="text-[#1A2332] text-base flex items-center gap-2">
            <span className="text-[#637486]">&#9673;</span>
            Account Information
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between py-2 border-b border-[#E3E8EC]">
              <span className="text-sm text-[#637486]">User ID</span>
              <span className="text-sm font-mono text-[#4E5E72]">{user.id || 'N/A'}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#E3E8EC]">
              <span className="text-sm text-[#637486]">Email</span>
              <span className="text-sm text-[#4E5E72]">{user.email}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#E3E8EC]">
              <span className="text-sm text-[#637486]">Full Name</span>
              <span className="text-sm text-[#4E5E72]">{user.full_name}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#E3E8EC]">
              <span className="text-sm text-[#637486]">Role</span>
              <span className="text-sm text-[#4E5E72] capitalize">{user.role}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-sm text-[#637486]">Account Status</span>
              <span className="text-sm text-emerald-400">Active</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
