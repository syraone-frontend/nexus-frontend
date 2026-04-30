import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  const { t, i18n } = useTranslation('common');
  const { user } = useAuth();

  const formatDate = (dateStr) => {
    if (!dateStr) return t('profile.notAvailable');
    return new Date(dateStr).toLocaleDateString(i18n.language === 'ar' ? 'ar-EG' : 'en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  };

  if (!user) {
    return <LoadingSpinner text={t('profile.loading')} />;
  }

  const initials = user.full_name
    ?.split(' ')
    .map((n) => n.charAt(0).toUpperCase())
    .join('')
    .slice(0, 2) || '?';

  return (
    <div className="space-y-8 max-w-3xl">
      <PageHeader title={t('profile.title')} subtitle={t('profile.subtitle')} glowColor="violet" />

      {/* Profile Card */}
      <Card className="bg-transparent border-[var(--divider)] overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-violet-500/20 via-cyan-500/10 to-emerald-500/20" />
        <CardContent className="relative pt-0">
          <div className="flex items-end gap-4 -mt-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-[var(--text-primary)] text-xl font-bold ring-4 ring-[#09090b] shadow-xl">
              {initials}
            </div>
            <div className="pb-1">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">{user.full_name}</h2>
              <p className="text-sm text-[var(--text-faint)]">{user.email}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-8">
            <div>
              <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('profile.role')}</p>
              <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${ROLE_BADGE_COLORS[user.role] || 'bg-transparent text-[var(--text-muted)]'}`}>
                {user.role}
              </span>
            </div>
            <div>
              <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('profile.status')}</p>
              <span className="inline-flex items-center gap-1.5 text-sm text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]" />
                {t('profile.active')}
              </span>
            </div>
            <div>
              <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('profile.memberSince')}</p>
              <p className="text-sm text-[var(--text-muted)] font-mono">{formatDate(user.created_at)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] text-base flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9919;</span>
            {t('profile.changePassword')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="rounded-lg border border-amber-400/20 bg-amber-400/5 px-4 py-3 mb-5">
            <p className="text-xs text-amber-400">
              {t('profile.changePasswordSoon')}
            </p>
          </div>
          <div className="space-y-4 opacity-60 pointer-events-none">
            <div className="space-y-1.5">
              <Label className="text-[var(--text-muted)]">{t('profile.currentPassword')}</Label>
              <Input
                type="password"
                placeholder={t('profile.currentPasswordPlaceholder')}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)] max-w-md"
                disabled
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[var(--text-muted)]">{t('profile.newPassword')}</Label>
              <Input
                type="password"
                placeholder={t('profile.newPasswordPlaceholder')}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)] max-w-md"
                disabled
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[var(--text-muted)]">{t('profile.confirmPassword')}</Label>
              <Input
                type="password"
                placeholder={t('profile.confirmPasswordPlaceholder')}
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)] max-w-md"
                disabled
              />
            </div>
            <Button disabled className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black">
              {t('profile.updatePassword')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Account Info */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] text-base flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9673;</span>
            {t('profile.accountInformation')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
              <span className="text-sm text-[var(--text-faint)]">{t('profile.userId')}</span>
              <span className="text-sm font-mono text-[var(--text-muted)]">{user.id || t('profile.notAvailable')}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
              <span className="text-sm text-[var(--text-faint)]">{t('profile.email')}</span>
              <span className="text-sm text-[var(--text-muted)]">{user.email}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
              <span className="text-sm text-[var(--text-faint)]">{t('profile.fullName')}</span>
              <span className="text-sm text-[var(--text-muted)]">{user.full_name}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[var(--divider)]">
              <span className="text-sm text-[var(--text-faint)]">{t('profile.role')}</span>
              <span className="text-sm text-[var(--text-muted)] capitalize">{user.role}</span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-sm text-[var(--text-faint)]">{t('profile.accountStatus')}</span>
              <span className="text-sm text-emerald-400">{t('profile.active')}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
