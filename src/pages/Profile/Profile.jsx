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

// Syra look (DESIGN §9): glass panes, 14px fields, ink primary + ghost secondary.
// A role is not a state, so every role gets the same neutral pill.
const CARD = 'glass-card gap-0 py-0 ring-0';
const CARD_HEAD = 'px-[18px] pt-[18px] pb-[14px] border-b border-sy-line';
const CARD_TITLE = 'text-[15px] font-semibold tracking-[-0.005em] text-sy-text flex items-center gap-2';
const FIELD_LABEL = 'text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-muted';
const INPUT = 'neu-input';
const BTN_PRIMARY = 'neu-btn neu-btn-primary';
const BTN_GHOST = 'neu-btn';
const META_LABEL = 'text-[12.5px] [html[lang=ar]_&]:text-[14px] font-semibold text-sy-muted mb-1.5';
const OK_BOX = 'rounded-[14px] border border-[color-mix(in_srgb,var(--sy-good)_28%,transparent)] bg-[color-mix(in_srgb,var(--sy-good)_9%,transparent)] px-4 py-3';
const ERR_BOX = 'rounded-[14px] border border-[color-mix(in_srgb,var(--sy-bad)_28%,transparent)] bg-[color-mix(in_srgb,var(--sy-bad)_9%,transparent)] px-4 py-3';
const ROW = 'flex items-center justify-between gap-4 py-3 border-b border-sy-line';
const ROW_KEY = 'text-sm text-sy-muted';
const ROW_VAL = 'text-sm font-semibold text-sy-text text-end';
const ROLE_PILL = 'inline-flex items-center rounded-full bg-sy-well px-3 py-1 text-xs font-semibold text-sy-text';
const EYE_BTN = 'absolute inset-y-0 end-1 my-auto flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-full text-sy-muted hover:text-sy-text hover:bg-sy-well';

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
      <Card className={`${CARD} overflow-hidden`}>
        <div className="h-20 bg-sy-well" />
        <CardContent className="relative px-[18px] pt-0 pb-[18px]">
          <div className="flex flex-wrap items-end gap-x-4 gap-y-2 -mt-8">
            <div className="w-16 h-16 rounded-full bg-[color-mix(in_srgb,var(--sy-butter)_60%,var(--sy-solid))] flex items-center justify-center text-sy-on-butter text-xl font-bold ring-4 ring-[var(--sy-solid)]">
              {initials}
            </div>
            <div className="pb-1 flex-1 min-w-0 basis-40">
              <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-sy-text">{user.full_name}</h2>
              <p className="text-sm text-sy-muted [overflow-wrap:anywhere]">{user.email}</p>
            </div>
            {!editing && (
              <Button
                type="button"
                onClick={startEditing}
                className={`mb-1 ${BTN_GHOST}`}
              >
                {t('profile.editProfile', { defaultValue: 'Edit profile' })}
              </Button>
            )}
          </div>

          {profileSuccess && (
            <div role="status" aria-live="polite" className={`${OK_BOX} mt-5`}>
              <p className="text-[13px] font-semibold text-sy-good">{profileSuccess}</p>
            </div>
          )}
          {profileError && (
            <div role="alert" aria-live="assertive" className={`${ERR_BOX} mt-5`}>
              <p className="text-[13px] font-semibold text-sy-bad">{profileError}</p>
            </div>
          )}

          {editing && (
            <form onSubmit={handleSaveProfile} className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="profile-full-name" className={FIELD_LABEL}>
                  {t('profile.fullName', { defaultValue: 'Full name' })}
                </Label>
                <Input
                  id="profile-full-name"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  autoComplete="name"
                  className={`${INPUT} max-w-md`}
                />
                {/* Email, role, status and member-since stay read-only: email is
                    the login identity and needs a verification flow, the rest are
                    system-owned. */}
                <p className="text-xs text-sy-muted">
                  {t('profile.emailReadOnly', { defaultValue: 'Email, role and status are managed by your administrator.' })}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="submit"
                  disabled={profileBusy}
                  className={BTN_PRIMARY}
                >
                  {profileBusy ? t('profile.saving', { defaultValue: 'Saving…' }) : t('profile.save', { defaultValue: 'Save' })}
                </Button>
                <Button
                  type="button"
                  onClick={() => setEditing(false)}
                  className={BTN_GHOST}
                >
                  {t('profile.cancel', { defaultValue: 'Cancel' })}
                </Button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-8">
            <div>
              <p className={META_LABEL}>{t('profile.role')}</p>
              <span className={ROLE_PILL}>
                {glossaryLabel(t, 'role.name', user.role)}
              </span>
            </div>
            <div>
              <p className={META_LABEL}>{t('profile.status')}</p>
              <span className="inline-flex items-center gap-2 rounded-full bg-sy-well px-3 py-1 text-xs font-semibold text-sy-text">
                <span className="w-[7px] h-[7px] rounded-full bg-sy-good" aria-hidden="true" />
                {t('profile.active')}
              </span>
            </div>
            <div>
              <p className={META_LABEL}>{t('profile.memberSince')}</p>
              <p className="text-sm font-semibold text-sy-text tabular-nums">{formatDate(user.created_at)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card className={CARD}>
        <CardHeader className={CARD_HEAD}>
          <CardTitle className={CARD_TITLE}>
            <span className="text-sy-muted" aria-hidden="true">{'\u26BF'}</span>
            {t('profile.changePassword')}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-[18px] pt-5">
          {pwSuccess && (
            <div role="status" aria-live="polite" className={`${OK_BOX} mb-5`}>
              <p className="text-[13px] font-semibold text-sy-good">{pwSuccess}</p>
            </div>
          )}
          {pwError && (
            <div role="alert" aria-live="assertive" className={`${ERR_BOX} mb-5`}>
              <p className="text-[13px] font-semibold text-sy-bad">{pwError}</p>
            </div>
          )}
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label className={FIELD_LABEL}>{t('profile.currentPassword')}</Label>
              <div className="relative max-w-md">
                <Input
                  type={pwShown.current_password ? 'text' : 'password'}
                  value={pw.current_password}
                  onChange={(e) => setPwField('current_password', e.target.value)}
                  placeholder={t('profile.currentPasswordPlaceholder')}
                  autoComplete="current-password"
                  className={`${INPUT} w-full pe-12`}
                />
                <button
                  type="button"
                  onClick={() => togglePwShown('current_password')}
                  aria-label={pwShown.current_password
                    ? t('profile.hidePassword', { defaultValue: 'Hide password' })
                    : t('profile.showPassword', { defaultValue: 'Show password' })}
                  aria-pressed={pwShown.current_password}
                  className={EYE_BTN}
                >
                  {pwShown.current_password ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className={FIELD_LABEL}>{t('profile.newPassword')}</Label>
              <div className="relative max-w-md">
                <Input
                  type={pwShown.new_password ? 'text' : 'password'}
                  value={pw.new_password}
                  onChange={(e) => setPwField('new_password', e.target.value)}
                  placeholder={t('profile.newPasswordPlaceholder')}
                  autoComplete="new-password"
                  className={`${INPUT} w-full pe-12`}
                />
                <button
                  type="button"
                  onClick={() => togglePwShown('new_password')}
                  aria-label={pwShown.new_password
                    ? t('profile.hidePassword', { defaultValue: 'Hide password' })
                    : t('profile.showPassword', { defaultValue: 'Show password' })}
                  aria-pressed={pwShown.new_password}
                  className={EYE_BTN}
                >
                  {pwShown.new_password ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className={FIELD_LABEL}>{t('profile.confirmPassword')}</Label>
              <div className="relative max-w-md">
                <Input
                  type={pwShown.confirm ? 'text' : 'password'}
                  value={pw.confirm}
                  onChange={(e) => setPwField('confirm', e.target.value)}
                  placeholder={t('profile.confirmPasswordPlaceholder')}
                  autoComplete="new-password"
                  className={`${INPUT} w-full pe-12`}
                />
                <button
                  type="button"
                  onClick={() => togglePwShown('confirm')}
                  aria-label={pwShown.confirm
                    ? t('profile.hidePassword', { defaultValue: 'Hide password' })
                    : t('profile.showPassword', { defaultValue: 'Show password' })}
                  aria-pressed={pwShown.confirm}
                  className={EYE_BTN}
                >
                  {pwShown.confirm ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </div>
            <Button
              type="submit"
              disabled={pwBusy || !pw.current_password || !pw.new_password || !pw.confirm}
              className={BTN_PRIMARY}
            >
              {pwBusy ? t('profile.updatingPassword', { defaultValue: 'Updating…' }) : t('profile.updatePassword')}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Account Info */}
      <Card className={CARD}>
        <CardHeader className={CARD_HEAD}>
          <CardTitle className={CARD_TITLE}>
            <span className="text-sy-muted" aria-hidden="true">{'\u25C9'}</span>
            {t('profile.accountInformation')}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-[18px] pt-5">
          <div>
            <div className={ROW}>
              <span className={ROW_KEY}>{t('profile.userId')}</span>
              <span className={`${ROW_VAL} font-mono text-[13px] break-all`}>{user.id || t('profile.notAvailable')}</span>
            </div>
            <div className={ROW}>
              <span className={ROW_KEY}>{t('profile.email')}</span>
              <span className={ROW_VAL}>{user.email}</span>
            </div>
            <div className={ROW}>
              <span className={ROW_KEY}>{t('profile.fullName')}</span>
              <span className={ROW_VAL}>{user.full_name}</span>
            </div>
            <div className={ROW}>
              <span className={ROW_KEY}>{t('profile.role')}</span>
              <span className={ROW_VAL}>{glossaryLabel(t, 'role.name', user.role)}</span>
            </div>
            <div className={`${ROW} border-b-0`}>
              <span className={ROW_KEY}>{t('profile.accountStatus')}</span>
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-sy-text"><span className="w-[7px] h-[7px] rounded-full bg-sy-good" aria-hidden="true" />{t('profile.active')}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
