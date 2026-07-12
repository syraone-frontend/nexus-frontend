import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import api, { translateError } from '@/lib/http';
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

  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  const setPwField = (field, value) => setPw((p) => ({ ...p, [field]: value }));

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');
    if (pw.new_password.length < 8) {
      setPwError(t('profile.passwordTooShort', { defaultValue: 'New password must be at least 8 characters.' }));
      return;
    }
    if (pw.new_password !== pw.confirm) {
      setPwError(t('profile.passwordMismatch', { defaultValue: 'New password and confirmation do not match.' }));
      return;
    }
    setPwBusy(true);
    try {
      await api.post('/auth/me/password', {
        current_password: pw.current_password,
        new_password: pw.new_password,
      });
      setPwSuccess(t('profile.passwordUpdated', { defaultValue: 'Password updated.' }));
      setPw({ current_password: '', new_password: '', confirm: '' });
    } catch (err) {
      setPwError(translateError(err) || t('profile.passwordUpdateFailed', { defaultValue: 'Could not update password.' }));
    } finally {
      setPwBusy(false);
    }
  }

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
          {pwSuccess && (
            <div role="status" aria-live="polite" className="rounded-lg border border-emerald-400/20 bg-emerald-400/5 px-4 py-3 mb-5">
              <p className="text-xs text-emerald-400">{pwSuccess}</p>
            </div>
          )}
          {pwError && (
            <div role="alert" aria-live="assertive" className="rounded-lg border border-rose-400/20 bg-rose-400/5 px-4 py-3 mb-5">
              <p className="text-xs text-rose-400">{pwError}</p>
            </div>
          )}
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-[var(--text-muted)]">{t('profile.currentPassword')}</Label>
              <Input
                type="password"
                value={pw.current_password}
                onChange={(e) => setPwField('current_password', e.target.value)}
                placeholder={t('profile.currentPasswordPlaceholder')}
                autoComplete="current-password"
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)] max-w-md"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[var(--text-muted)]">{t('profile.newPassword')}</Label>
              <Input
                type="password"
                value={pw.new_password}
                onChange={(e) => setPwField('new_password', e.target.value)}
                placeholder={t('profile.newPasswordPlaceholder')}
                autoComplete="new-password"
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)] max-w-md"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[var(--text-muted)]">{t('profile.confirmPassword')}</Label>
              <Input
                type="password"
                value={pw.confirm}
                onChange={(e) => setPwField('confirm', e.target.value)}
                placeholder={t('profile.confirmPasswordPlaceholder')}
                autoComplete="new-password"
                className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)] max-w-md"
              />
            </div>
            <Button
              type="submit"
              disabled={pwBusy || !pw.current_password || !pw.new_password || !pw.confirm}
              className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black disabled:opacity-50"
            >
              {pwBusy ? t('profile.updatingPassword', { defaultValue: 'Updating…' }) : t('profile.updatePassword')}
            </Button>
          </form>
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
