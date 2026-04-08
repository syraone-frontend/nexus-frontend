import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import api from '@/services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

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
  const [pwForm, setPwForm] = useState({ current: '', new_password: '', confirm: '' });

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400" />
      </div>
    );
  }

  const initials = user.full_name
    ?.split(' ')
    .map((n) => n.charAt(0).toUpperCase())
    .join('')
    .slice(0, 2) || '?';

  return (
    <div className="space-y-8 max-w-3xl">
      {/* Header with ambient glow */}
      <div className="relative">
        <div className="absolute -top-10 -left-10 w-40 h-40 bg-violet-400/10 rounded-full blur-3xl pointer-events-none" />
        <h1 className="text-2xl font-bold text-white relative">Profile</h1>
        <p className="text-sm text-white/40 mt-1 relative">Your account details and preferences.</p>
      </div>

      {/* Profile Card */}
      <Card className="bg-white/[0.03] border-white/[0.06] overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-violet-500/20 via-cyan-500/10 to-emerald-500/20" />
        <CardContent className="relative pt-0">
          <div className="flex items-end gap-4 -mt-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-white text-xl font-bold ring-4 ring-[#09090b] shadow-xl">
              {initials}
            </div>
            <div className="pb-1">
              <h2 className="text-lg font-semibold text-white">{user.full_name}</h2>
              <p className="text-sm text-white/40">{user.email}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-8">
            <div>
              <p className="text-xs text-white/30 uppercase tracking-wider mb-1">Role</p>
              <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${ROLE_BADGE_COLORS[user.role] || 'bg-white/[0.06] text-white/50'}`}>
                {user.role}
              </span>
            </div>
            <div>
              <p className="text-xs text-white/30 uppercase tracking-wider mb-1">Status</p>
              <span className="inline-flex items-center gap-1.5 text-sm text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]" />
                Active
              </span>
            </div>
            <div>
              <p className="text-xs text-white/30 uppercase tracking-wider mb-1">Member Since</p>
              <p className="text-sm text-white/60 font-mono">{formatDate(user.created_at)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card className="bg-white/[0.03] border-white/[0.06]">
        <CardHeader className="border-b border-white/[0.06]">
          <CardTitle className="text-white text-base flex items-center gap-2">
            <span className="text-white/30">&#9919;</span>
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
              <Label className="text-white/50">Current Password</Label>
              <Input
                type="password"
                placeholder="Enter current password"
                className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/20 max-w-md"
                disabled
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/50">New Password</Label>
              <Input
                type="password"
                placeholder="Enter new password"
                className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/20 max-w-md"
                disabled
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-white/50">Confirm New Password</Label>
              <Input
                type="password"
                placeholder="Confirm new password"
                className="bg-white/[0.04] border-white/[0.08] text-white placeholder:text-white/20 max-w-md"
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
      <Card className="bg-white/[0.03] border-white/[0.06]">
        <CardHeader className="border-b border-white/[0.06]">
          <CardTitle className="text-white text-base flex items-center gap-2">
            <span className="text-white/30">&#9673;</span>
            Account Information
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between py-2 border-b border-white/[0.04]">
              <span className="text-sm text-white/40">User ID</span>
              <span className="text-sm font-mono text-white/60">{user.id || 'N/A'}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-white/[0.04]">
              <span className="text-sm text-white/40">Email</span>
              <span className="text-sm text-white/60">{user.email}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-white/[0.04]">
              <span className="text-sm text-white/40">Full Name</span>
              <span className="text-sm text-white/60">{user.full_name}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-white/[0.04]">
              <span className="text-sm text-white/40">Role</span>
              <span className="text-sm text-white/60 capitalize">{user.role}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-sm text-white/40">Account Status</span>
              <span className="text-sm text-emerald-400">Active</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
