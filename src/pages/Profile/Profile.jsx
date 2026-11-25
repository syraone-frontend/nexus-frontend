import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { glossaryLabel } from '@/i18n/enumLabel';
import { useAuth } from '@/hooks/useAuth';
import api, { translateError, storeTokens } from '@/lib/http';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import PageHeader from '@/components/common/PageHeader';
import LoadingSpinner from '@/components/common/LoadingSpinner';

function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6a3 3 0 0 0 4.2 4.2" />
      <path d="M9.4 5.2A9.5 9.5 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.4 4.3M6.2 6.2A17.7 17.7 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 3.4-.6" />
    </svg>
  );
}

const ROLE_BADGE_COLORS = {
  admin: 'bg-cyan-400/10 text-cyan-400 border-cyan-400/20',
  candidate: 'bg-emerald-400/10 text-emerald-400 border-emerald-400/20',
  assessor: 'bg-violet-400/10 text-violet-400 border-violet-400/20',
  manager: 'bg-amber-400/10 text-amber-400 border-amber-400/20',
  governance: 'bg-sky-400/10 text-sky-400 border-sky-400/20',
  analytics: 'bg-rose-400/10 text-rose-400 border-rose-400/20',
};

export default function Profile() {
  const { t, i18n } = useTranslation(['common', 'glossary']);
  const { user, fetchUser } = useAuth();

  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState('');

  function startEditing() {
    setNameDraft(user?.full_name || '');
    setProfileError('');
    setProfileSuccess('');
    setEditing(true);
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');
    if (!nameDraft.trim()) {
      setProfileError(t('profile.nameRequired', { defaultValue: 'Name cannot be blank.' }));
      return;
    }
    setProfileBusy(true);
    try {
      await api.patch('/auth/me', { full_name: nameDraft.trim() });
      setProfileSuccess(t('profile.profileUpdated', { defaultValue: 'Profile updated.' }));
      setEditing(false);
      await fetchUser?.();
    } catch (err) {
      setProfileError(translateError(err) || t('profile.profileUpdateFailed', { defaultValue: 'Could not update profile.' }));
    } finally {
      setProfileBusy(false);
    }
  }

  const [pw, setPw] = useState({ current_password: '', new_password: '', confirm: '' });
  const [pwBusy, setPwBusy] = useState(false);
  // Per-field reveal. Default masked; the toggle is a convenience for verifying
  // what was typed, so it must never persist across renders of a new form.
  const [pwShown, setPwShown] = useState({ current_password: false, new_password: false, confirm: false });
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  const setPwField = (field, value) => setPw((p) => ({ ...p, [field]: value }));
  const togglePwShown = (field) => setPwShown((p) => ({ ...p, [field]: !p[field] }));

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
      const res = await api.post('/auth/me/password', {
        current_password: pw.current_password,
        new_password: pw.new_password,
      });
      // The server revokes every old token and returns a fresh pair for this
      // device; without storing it the next request signs the user out.
      storeTokens(res?.data);
      setPwSuccess(t('profile.passwordUpdated', { defaultValue: 'Password updated.' }));
      setPw({ current_password: '', new_password: '', confirm: '' });
      setPwShown({ current_password: false, new_password: false, confirm: false });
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
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-[var(--text-primary)] text-xl font-bold ring-4 ring-[var(--surface-base)] shadow-xl">
              {initials}
            </div>
            <div className="pb-1 flex-1">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">{user.full_name}</h2>
              <p className="text-sm text-[var(--text-faint)]">{user.email}</p>
            </div>
            {!editing && (
              <Button
                type="button"
                onClick={startEditing}
                className="mb-1 bg-transparent border border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {t('profile.editProfile', { defaultValue: 'Edit profile' })}
              </Button>
            )}
          </div>

          {profileSuccess && (
            <div role="status" aria-live="polite" className="rounded-lg border border-emerald-400/20 bg-emerald-400/5 px-4 py-3 mt-5">
              <p className="text-xs text-emerald-400">{profileSuccess}</p>
            </div>
          )}
          {profileError && (
            <div role="alert" aria-live="assertive" className="rounded-lg border border-rose-400/20 bg-rose-400/5 px-4 py-3 mt-5">
              <p className="text-xs text-rose-400">{profileError}</p>
            </div>
          )}

          {editing && (
            <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="profile-full-name" className="text-[var(--text-muted)]">
                  {t('profile.fullName', { defaultValue: 'Full name' })}
                </Label>
                <Input
                  id="profile-full-name"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  autoComplete="name"
                  className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] max-w-md"
                />
                {/* Email, role, status and member-since stay read-only: email is
                    the login identity and needs a verification flow, the rest are
                    system-owned. */}
                <p className="text-xs text-[var(--text-faint)]">
                  {t('profile.emailReadOnly', { defaultValue: 'Email, role and status are managed by your administrator.' })}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={profileBusy}
                  className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black disabled:opacity-50"
                >
                  {profileBusy ? t('profile.saving', { defaultValue: 'Saving…' }) : t('profile.save', { defaultValue: 'Save' })}
                </Button>
                <Button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="bg-transparent border border-[var(--divider)] text-[var(--text-muted)]"
                >
                  {t('profile.cancel', { defaultValue: 'Cancel' })}
                </Button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-8">
            <div>
              <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">{t('profile.role')}</p>
              <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${ROLE_BADGE_COLORS[user.role] || 'bg-transparent text-[var(--text-muted)]'}`}>
                {glossaryLabel(t, 'role.name', user.role)}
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
              <div className="relative max-w-md">
                <Input
                  type={pwShown.current_password ? 'text' : 'password'}
                  value={pw.current_password}
                  onChange={(e) => setPwField('current_password', e.target.value)}
                  placeholder={t('profile.currentPasswordPlaceholder')}
                  autoComplete="current-password"
                  className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)] w-full pr-10"
                />
                <button
                  type="button"
                  onClick={() => togglePwShown('current_password')}
                  aria-label={pwShown.current_password
                    ? t('profile.hidePassword', { defaultValue: 'Hide password' })
                    : t('profile.showPassword', { defaultValue: 'Show password' })}
                  aria-pressed={pwShown.current_password}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--text-faint)] hover:text-[var(--text-primary)]"
                >
                  {pwShown.current_password ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[var(--text-muted)]">{t('profile.newPassword')}</Label>
              <div className="relative max-w-md">
                <Input
                  type={pwShown.new_password ? 'text' : 'password'}
                  value={pw.new_password}
                  onChange={(e) => setPwField('new_password', e.target.value)}
                  placeholder={t('profile.newPasswordPlaceholder')}
                  autoComplete="new-password"
                  className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)] w-full pr-10"
                />
                <button
                  type="button"
                  onClick={() => togglePwShown('new_password')}
                  aria-label={pwShown.new_password
                    ? t('profile.hidePassword', { defaultValue: 'Hide password' })
                    : t('profile.showPassword', { defaultValue: 'Show password' })}
                  aria-pressed={pwShown.new_password}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--text-faint)] hover:text-[var(--text-primary)]"
                >
                  {pwShown.new_password ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[var(--text-muted)]">{t('profile.confirmPassword')}</Label>
              <div className="relative max-w-md">
                <Input
                  type={pwShown.confirm ? 'text' : 'password'}
                  value={pw.confirm}
                  onChange={(e) => setPwField('confirm', e.target.value)}
                  placeholder={t('profile.confirmPasswordPlaceholder')}
                  autoComplete="new-password"
                  className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)] w-full pr-10"
                />
                <button
                  type="button"
                  onClick={() => togglePwShown('confirm')}
                  aria-label={pwShown.confirm
                    ? t('profile.hidePassword', { defaultValue: 'Hide password' })
                    : t('profile.showPassword', { defaultValue: 'Show password' })}
                  aria-pressed={pwShown.confirm}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-[var(--text-faint)] hover:text-[var(--text-primary)]"
                >
                  {pwShown.confirm ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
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
              <span className="text-sm text-[var(--text-muted)]">{glossaryLabel(t, 'role.name', user.role)}</span>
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
