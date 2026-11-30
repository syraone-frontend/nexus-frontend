import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '@/utils/formatDate';
import api, { translateError } from '@/lib/http';
import { toast } from '@/store/toastStore';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import PageHeader from '@/components/common/PageHeader';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import EmptyState from '@/components/common/EmptyState';
import FilterBar from '@/components/filters/FilterBar';
import { useFilters } from '@/hooks/useFilters';
import { USERS_FILTER_SCHEMA, USER_DEFAULTS, filterUsers } from './userFilters';
import { listAuthUsers } from '@/api/users';
import UserRowActions from './UserRowActions';
import { activeAssessors, isActiveUser } from './userActions';
import * as sy from '../common/syStyles';

/** Stable role values — labels and descriptions come from glossary i18n. */
const ROLE_VALUES = ['admin', 'candidate', 'assessor', 'manager', 'governance', 'analytics'];

/**
 * React hook returning the role definitions with localized label + description.
 */
function useRoles() {
  const { t } = useTranslation('glossary');
  return ROLE_VALUES.map((value) => ({
    value,
    label: t(`role.name.${value}`),
    description: t(`role.description.${value}`),
  }));
}

// Roles are identities, not states: one neutral pill for every role
// (tones are reserved for workflow state — DESIGN §3.1).
const ROLE_PILL = 'border-[color:var(--sy-line)] bg-[var(--sy-plain)] text-[var(--sy-on-plain)] font-semibold';
const ROLE_BADGE_COLORS = {
  admin: ROLE_PILL,
  candidate: ROLE_PILL,
  assessor: ROLE_PILL,
  manager: ROLE_PILL,
  governance: ROLE_PILL,
  analytics: ROLE_PILL,
};

export default function UserManagement() {
  const { t, i18n } = useTranslation(['admin', 'glossary']);
  const { user: currentUser } = useAuth();
  const roles = useRoles();
  const roleLabelByValue = Object.fromEntries(roles.map((r) => [r.value, r.label]));
  const filters = useFilters({ defaults: USER_DEFAULTS });
  const [formData, setFormData] = useState({
    email: '',
    full_name: '',
    password: '',
    role: 'candidate',
  });
  const [registering, setRegistering] = useState(false);
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState('');

  // User list
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const visibleUsers = useMemo(() => filterUsers(users, filters.values), [users, filters.values]);
  const assessors = useMemo(() => activeAssessors(users), [users]);
  const nameById = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u.full_name || u.email])), [users]);

  // Per-assessor candidate-limit inline edit
  const [editingId, setEditingId] = useState(null);
  const [limitDraft, setLimitDraft] = useState(''); // '' = unlimited
  const [savingLimit, setSavingLimit] = useState(false);

  useEffect(() => {
    loadUsers();
  }, []);

  async function loadUsers() {
    setUsersLoading(true);
    try {
      // /auth/users is paginated ({ users, total, pages }); read every page
      setUsers(await listAuthUsers());
    } catch {
      setUsers([]);
    } finally {
      setUsersLoading(false);
    }
  }

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const startEdit = (user) => {
    setEditingId(user.id);
    setLimitDraft(user.candidate_limit == null ? '' : String(user.candidate_limit));
  };

  const saveLimit = async (user) => {
    setSavingLimit(true);
    try {
      const trimmed = String(limitDraft).trim();
      const candidate_limit = trimmed === '' ? null : Math.max(0, parseInt(trimmed, 10) || 0);
      const res = await api.patch(`/auth/users/${user.id}`, { candidate_limit });
      toast.success(t('userManagement.candidateLimit.saveSuccess', { name: res.data.full_name || user.full_name }));
      setEditingId(null);
      setLimitDraft('');
      loadUsers();
    } catch (err) {
      toast.error(translateError(err) || t('userManagement.candidateLimit.saveFailure'));
    } finally {
      setSavingLimit(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!formData.email || !formData.full_name || !formData.password) return;
    setRegistering(true);
    setRegError('');
    setRegSuccess('');
    try {
      const res = await api.post('/auth/register', {
        email: formData.email,
        full_name: formData.full_name,
        password: formData.password,
        role: formData.role,
      });
      setRegSuccess(
        t('userManagement.register.success', {
          name: res.data.full_name || formData.full_name,
          role: roleLabelByValue[formData.role] || formData.role,
        })
      );
      setFormData({ email: '', full_name: '', password: '', role: 'candidate' });
      loadUsers();
    } catch (err) {
      setRegError(translateError(err));
    } finally {
      setRegistering(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <PageHeader
        title={t('userManagement.heading')}
        subtitle={t('userManagement.subtitle')}
        glowColor="cyan"
      />

      {/* Current User Info */}
      <Card className={`${sy.CARD} overflow-hidden`}>
        <CardHeader className="border-b border-[color:var(--sy-line)]">
          <CardTitle className={`${sy.CARD_TITLE} flex items-center gap-2`}>
            <span className="text-[var(--sy-muted)]">◇</span>
            {t('userManagement.currentUser.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          {currentUser ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="section-label rtl:!text-[13px] mb-1">
                  {t('userManagement.currentUser.fullName')}
                </p>
                <p className="text-sm font-medium text-[var(--sy-text)]">{currentUser.full_name}</p>
              </div>
              <div>
                <p className="section-label rtl:!text-[13px] mb-1">
                  {t('userManagement.currentUser.email')}
                </p>
                <p className="text-sm text-[var(--sy-text)] break-all">{currentUser.email}</p>
              </div>
              <div>
                <p className="section-label rtl:!text-[13px] mb-1">
                  {t('userManagement.currentUser.role')}
                </p>
                <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs rtl:text-[13px] font-medium capitalize ${ROLE_BADGE_COLORS[currentUser.role] || 'bg-transparent text-[var(--sy-muted)]'}`}>
                  {roleLabelByValue[currentUser.role] || currentUser.role}
                </span>
              </div>
              <div>
                <p className="section-label rtl:!text-[13px] mb-1">
                  {t('userManagement.currentUser.status')}
                </p>
                <span className={sy.STATUS}>
                  <span aria-hidden className={sy.DOT} style={sy.dot('good')} />
                  {t('userManagement.currentUser.active')}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[var(--sy-muted)]">{t('userManagement.currentUser.loading')}</p>
          )}
        </CardContent>
      </Card>

      {/* Register New User */}
      <Card className={sy.CARD}>
        <CardHeader className="border-b border-[color:var(--sy-line)]">
          <CardTitle className={`${sy.CARD_TITLE} flex items-center gap-2`}>
            <span className="text-[var(--sy-muted)]">+</span>
            {t('userManagement.register.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleRegister} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <Label htmlFor="reg-name" className={sy.LABEL}>
                  {t('userManagement.register.nameLabel')}
                </Label>
                <Input
                  id="reg-name"
                  value={formData.full_name}
                  onChange={(e) => handleChange('full_name', e.target.value)}
                  placeholder={t('userManagement.register.namePlaceholder')}
                  required
                  className={sy.INPUT_UI}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-email" className={sy.LABEL}>
                  {t('userManagement.register.emailLabel')}
                </Label>
                <Input
                  id="reg-email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  placeholder={t('userManagement.register.emailPlaceholder')}
                  required
                  className={sy.INPUT_UI}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-password" className={sy.LABEL}>
                  {t('userManagement.register.passwordLabel')}
                </Label>
                <Input
                  id="reg-password"
                  type="password"
                  value={formData.password}
                  onChange={(e) => handleChange('password', e.target.value)}
                  placeholder={t('userManagement.register.passwordPlaceholder')}
                  required
                  className={sy.INPUT_UI}
                />
              </div>
              <div className="space-y-1.5">
                <Label className={sy.LABEL}>
                  {t('userManagement.register.roleLabel')}
                </Label>
                <Select value={formData.role} onValueChange={(v) => handleChange('role', v)}>
                  <SelectTrigger className={`${sy.INPUT_UI} w-full`}>
                    <SelectValue>{(value) => roleLabelByValue[value] || value}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((r) => (
                      <SelectItem key={r.value} value={r.value}>
                        {r.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button
              type="submit"
              disabled={registering || !formData.email || !formData.full_name || !formData.password}
              className={sy.BTN_INK}
            >
              {registering
                ? t('userManagement.register.submitting')
                : t('userManagement.register.submit')}
            </Button>

            {regSuccess && (
              <div className={sy.BANNER_OK}>
                {regSuccess}
              </div>
            )}
            {regError && (
              <div className={sy.BANNER_ERR}>
                {regError}
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* User List */}
      <Card className={sy.CARD}>
        <CardHeader className="border-b border-[color:var(--sy-line)]">
          <CardTitle className={`${sy.CARD_TITLE} flex items-center gap-2`}>
            <span className="text-[var(--sy-muted)]">◇</span>
            {t('userManagement.list.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {usersLoading ? (
            <LoadingSpinner text={t('userManagement.list.loading')} />
          ) : users.length === 0 ? (
            <EmptyState
              icon="◇"
              title={t('userManagement.list.emptyTitle')}
              description={t('userManagement.list.emptyDescription')}
            />
          ) : (
            <>
              <div className="px-6 pt-4">
                <FilterBar schema={USERS_FILTER_SCHEMA} filters={filters} t={t} shown={visibleUsers.length} total={users.length} />
              </div>
              <div className="overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow className={sy.TR_HEAD}>
                      <TableHead className={`${sy.TH} ps-6`}>
                        {t('userManagement.list.columns.name')}
                      </TableHead>
                      <TableHead className={sy.TH}>
                        {t('userManagement.list.columns.email')}
                      </TableHead>
                      <TableHead className={sy.TH}>
                        {t('userManagement.list.columns.role')}
                      </TableHead>
                      <TableHead className={sy.TH}>
                        {t('userManagement.list.columns.status')}
                      </TableHead>
                      <TableHead className={sy.TH}>
                        {t('userManagement.candidateLimit.column')}
                      </TableHead>
                      <TableHead className={sy.TH}>
                        {t('userManagement.list.columns.joined')}
                      </TableHead>
                      <TableHead className={`${sy.TH} pe-6`}>
                        {t('w3Analytics.users.actionsColumn')}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleUsers.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7}>
                          <EmptyState
                            icon="◇"
                            title={t('userManagement.list.noMatchTitle', { defaultValue: 'No users match' })}
                            description={t('userManagement.list.noMatchDescription', { defaultValue: 'Try a different search or role.' })}
                          />
                        </TableCell>
                      </TableRow>
                    ) : visibleUsers.map((u) => (
                      <TableRow key={u.id || u.email} className={sy.TR}>
                        <TableCell className="ps-6 font-semibold text-[var(--sy-text)]">{u.full_name}</TableCell>
                        <TableCell className="text-sm text-[var(--sy-muted)]">{u.email}</TableCell>
                        <TableCell>
                          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs rtl:text-[13px] font-medium capitalize ${ROLE_BADGE_COLORS[u.role] || 'bg-transparent text-[var(--sy-muted)]'}`}>
                            {roleLabelByValue[u.role] || u.role}
                          </span>
                        </TableCell>
                        <TableCell>
                          {isActiveUser(u) ? (
                            <span className={sy.STATUS}>
                              <span aria-hidden className={sy.DOT} style={sy.dot('good')} />
                              {t('userManagement.list.active')}
                            </span>
                          ) : (
                            <span className={`${sy.STATUS} text-[var(--sy-muted)]`}>
                              <span aria-hidden className={sy.DOT} style={sy.dot('faint')} />
                              {t('w3Analytics.users.inactive')}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">
                          {u.role !== 'assessor' ? (
                            <span className="text-[var(--sy-muted)]">{t('userManagement.candidateLimit.notApplicable')}</span>
                          ) : editingId === u.id ? (
                            <div className="flex items-center gap-2">
                              <Input
                                type="number"
                                min={0}
                                value={limitDraft}
                                onChange={(e) => setLimitDraft(e.target.value)}
                                placeholder={t('userManagement.candidateLimit.placeholder')}
                                className="h-[34px] pointer-coarse:h-11 w-20 rounded-[12px] border-[color:var(--sy-line-2)] bg-[var(--sy-glass-2)] tabular-nums"
                              />
                              <Button size="sm" disabled={savingLimit} onClick={() => saveLimit(u)} className={sy.BTN_INK_SM}>
                                {t('userManagement.candidateLimit.save')}
                              </Button>
                              <button
                                type="button"
                                className={sy.ROW_ACTION}
                                onClick={() => { setEditingId(null); setLimitDraft(''); }}
                              >
                                {t('userManagement.candidateLimit.cancel')}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEdit(u)}
                              className={`${sy.ROW_ACTION} text-[var(--sy-text)]`}
                              title={t('userManagement.candidateLimit.edit')}
                            >
                              <span className="tabular-nums">
                                {(u.candidate_count ?? 0)} / {u.candidate_limit == null ? '∞' : u.candidate_limit}
                              </span>
                            </button>
                          )}
                        </TableCell>
                        <TableCell className="text-xs rtl:text-[13px] tabular-nums text-[var(--sy-muted)] whitespace-nowrap">{formatDate(u.created_at, i18n.language)}</TableCell>
                        <TableCell className="pe-6">
                          <UserRowActions
                            user={u}
                            currentUserId={currentUser?.id}
                            assessors={assessors}
                            ownerName={u.created_by ? nameById[u.created_by] : undefined}
                            onChanged={loadUsers}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Role Descriptions */}
      <Card className={sy.CARD}>
        <CardHeader className="border-b border-[color:var(--sy-line)]">
          <CardTitle className={`${sy.CARD_TITLE} flex items-center gap-2`}>
            <span className="text-[var(--sy-muted)]">◎</span>
            {t('userManagement.roleReference.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {roles.map((role) => (
              <div
                key={role.value}
                className="rounded-[16px] bg-[var(--sy-well)] p-4"
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs rtl:text-[13px] font-medium capitalize ${ROLE_BADGE_COLORS[role.value]}`}>
                    {role.label}
                  </span>
                </div>
                <p className="text-xs rtl:text-[13px] text-[var(--sy-muted)] leading-relaxed">{role.description}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
