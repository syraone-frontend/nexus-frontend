import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { translateError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import { confirmDialog } from '@/store/confirmStore';
import { Button } from '@/components/ui/button';
import { assignCandidateOwner, setUserActive } from '@/api/adminActions';
import { canAssignOwner, isActiveUser } from './userActions';

/**
 * Per-row admin actions on User Management: activate/deactivate and assign an
 * unowned candidate to an assessor. Both confirm first. The page is admin-only
 * (both endpoints are require_role(admin)); an admin can't deactivate
 * themselves, so that button is hidden on their own row.
 */
export default function UserRowActions({ user, currentUserId, assessors, ownerName, onChanged }) {
  const { t } = useTranslation('admin');
  const [busy, setBusy] = useState(false);
  const [assessorId, setAssessorId] = useState('');
  const [picking, setPicking] = useState(false);
  const active = isActiveUser(user);
  const isSelf = Boolean(currentUserId) && user.id === currentUserId;
  const name = user.full_name || user.email;

  async function toggleStatus() {
    const message = active
      ? t('w3Analytics.users.confirmDeactivate', { name })
      : t('w3Analytics.users.confirmActivate', { name });
    const ok = await confirmDialog(message, {
      destructive: active,
      confirmLabel: active ? t('w3Analytics.users.deactivate') : t('w3Analytics.users.activate'),
    });
    if (!ok) return;
    setBusy(true);
    try {
      await setUserActive(user.id, !active);
      toast.success(active
        ? t('w3Analytics.users.deactivated', { name })
        : t('w3Analytics.users.activated', { name }));
      onChanged?.();
    } catch (err) {
      toast.error(translateError(err) || t('w3Analytics.users.statusFailed'));
    } finally {
      setBusy(false);
    }
  }

  async function assignOwner() {
    const assessor = assessors.find((a) => a.id === assessorId);
    if (!assessor) return;
    const ok = await confirmDialog(
      t('w3Analytics.users.confirmAssign', { name, assessor: assessor.full_name || assessor.email }),
      { confirmLabel: t('w3Analytics.users.assign') },
    );
    if (!ok) return;
    setBusy(true);
    try {
      await assignCandidateOwner(user.id, assessor.id);
      toast.success(t('w3Analytics.users.assigned', { name, assessor: assessor.full_name || assessor.email }));
      setAssessorId('');
      setPicking(false);
      onChanged?.();
    } catch (err) {
      toast.error(translateError(err) || t('w3Analytics.users.assignFailed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 min-w-[10rem]">
      {user.role === 'candidate' && user.created_by && (
        <span className="text-xs text-[var(--text-faint)]">
          {t('w3Analytics.users.ownedBy', { owner: ownerName || t('w3Analytics.users.unknownOwner') })}
        </span>
      )}

      {canAssignOwner(user) && (
        assessors.length === 0 ? (
          <span className="text-xs text-[var(--text-faint)]">{t('w3Analytics.users.noAssessors')}</span>
        ) : !picking ? (
          <Button size="sm" variant="outline" className="w-fit" disabled={busy} onClick={() => setPicking(true)}>
            {t('w3Analytics.users.assignOwner')}
          </Button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor={`owner-${user.id}`}>{t('w3Analytics.users.ownerLabel')}</label>
            <select
              id={`owner-${user.id}`}
              value={assessorId}
              disabled={busy}
              onChange={(e) => setAssessorId(e.target.value)}
              className="h-8 max-w-[11rem] rounded-md border border-[var(--divider)] bg-transparent px-2 text-xs text-[var(--text-primary)]"
            >
              <option value="">{t('w3Analytics.users.chooseAssessor')}</option>
              {assessors.map((a) => (
                <option key={a.id} value={a.id}>{a.full_name || a.email}</option>
              ))}
            </select>
            <Button size="sm" variant="outline" disabled={busy || !assessorId} onClick={assignOwner}>
              {t('w3Analytics.users.assign')}
            </Button>
            <button
              type="button"
              className="text-xs text-[var(--text-faint)] hover:text-[var(--text-primary)]"
              disabled={busy}
              onClick={() => { setPicking(false); setAssessorId(''); }}
            >
              {t('w3Analytics.users.cancel')}
            </button>
          </div>
        )
      )}

      {!isSelf && (
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={toggleStatus}
          className={active ? 'text-rose-400 border-rose-400/30 hover:bg-rose-400/10 w-fit' : 'text-emerald-400 border-emerald-400/30 hover:bg-emerald-400/10 w-fit'}
        >
          {active ? t('w3Analytics.users.deactivate') : t('w3Analytics.users.activate')}
        </Button>
      )}
    </div>
  );
}
