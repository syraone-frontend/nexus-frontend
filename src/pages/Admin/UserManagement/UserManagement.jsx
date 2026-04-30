import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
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

const ROLE_BADGE_COLORS = {
  admin: 'bg-cyan-400/10 text-cyan-400 border-cyan-400/20',
  candidate: 'bg-emerald-400/10 text-emerald-400 border-emerald-400/20',
  assessor: 'bg-violet-400/10 text-violet-400 border-violet-400/20',
  manager: 'bg-amber-400/10 text-amber-400 border-amber-400/20',
  governance: 'bg-sky-400/10 text-sky-400 border-sky-400/20',
  analytics: 'bg-rose-400/10 text-rose-400 border-rose-400/20',
};

export default function UserManagement() {
  const { t } = useTranslation('admin');
  const { user: currentUser } = useAuth();
  const roles = useRoles();
  const roleLabelByValue = Object.fromEntries(roles.map((r) => [r.value, r.label]));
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

  useEffect(() => {
    loadUsers();
  }, []);

  async function loadUsers() {
    setUsersLoading(true);
    try {
      const res = await api.get('/auth/users');
      setUsers(Array.isArray(res.data) ? res.data : []);
    } catch {
      // Endpoint may not exist yet — silently handle
      setUsers([]);
    } finally {
      setUsersLoading(false);
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return '--';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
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
      setRegError(err.response?.data?.detail || t('userManagement.register.failure'));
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
      <Card className="bg-transparent border-[var(--divider)] overflow-hidden">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9671;</span>
            {t('userManagement.currentUser.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          {currentUser ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">
                  {t('userManagement.currentUser.fullName')}
                </p>
                <p className="text-sm font-medium text-[var(--text-primary)]">{currentUser.full_name}</p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">
                  {t('userManagement.currentUser.email')}
                </p>
                <p className="text-sm text-[var(--text-secondary)]">{currentUser.email}</p>
              </div>
              <div>
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">
                  {t('userManagement.currentUser.role')}
                </p>
                <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${ROLE_BADGE_COLORS[currentUser.role] || 'bg-transparent text-[var(--text-muted)]'}`}>
                  {roleLabelByValue[currentUser.role] || currentUser.role}
                </span>
              </div>
              <div>
                <p className="text-xs text-[var(--text-faint)] uppercase tracking-wider mb-1">
                  {t('userManagement.currentUser.status')}
                </p>
                <span className="inline-flex items-center gap-1.5 text-sm text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]" />
                  {t('userManagement.currentUser.active')}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[var(--text-faint)]">{t('userManagement.currentUser.loading')}</p>
          )}
        </CardContent>
      </Card>

      {/* Register New User */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">+</span>
            {t('userManagement.register.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleRegister} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <Label htmlFor="reg-name" className="text-[var(--text-muted)]">
                  {t('userManagement.register.nameLabel')}
                </Label>
                <Input
                  id="reg-name"
                  value={formData.full_name}
                  onChange={(e) => handleChange('full_name', e.target.value)}
                  placeholder={t('userManagement.register.namePlaceholder')}
                  required
                  className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-email" className="text-[var(--text-muted)]">
                  {t('userManagement.register.emailLabel')}
                </Label>
                <Input
                  id="reg-email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  placeholder={t('userManagement.register.emailPlaceholder')}
                  required
                  className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="reg-password" className="text-[var(--text-muted)]">
                  {t('userManagement.register.passwordLabel')}
                </Label>
                <Input
                  id="reg-password"
                  type="password"
                  value={formData.password}
                  onChange={(e) => handleChange('password', e.target.value)}
                  placeholder={t('userManagement.register.passwordPlaceholder')}
                  required
                  className="bg-transparent border-[var(--divider)] text-[var(--text-primary)] placeholder:text-[var(--text-mute2)]"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[var(--text-muted)]">
                  {t('userManagement.register.roleLabel')}
                </Label>
                <Select value={formData.role} onValueChange={(v) => handleChange('role', v)}>
                  <SelectTrigger className="bg-transparent border-[var(--divider)]">
                    <SelectValue />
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
              className="bg-gradient-to-r from-cyan-500 to-emerald-500 text-black hover:from-cyan-400 hover:to-emerald-400"
            >
              {registering
                ? t('userManagement.register.submitting')
                : t('userManagement.register.submit')}
            </Button>

            {regSuccess && (
              <div className="rounded-md bg-emerald-400/10 border border-emerald-400/20 p-3 text-sm text-emerald-400">
                {regSuccess}
              </div>
            )}
            {regError && (
              <div className="rounded-md bg-rose-400/10 border border-rose-400/20 p-3 text-sm text-rose-400">
                {regError}
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {/* User List */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9671;</span>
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
            <div className="overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-[var(--divider)] hover:bg-transparent">
                    <TableHead className="text-[var(--text-muted)] pl-6">
                      {t('userManagement.list.columns.name')}
                    </TableHead>
                    <TableHead className="text-[var(--text-muted)]">
                      {t('userManagement.list.columns.email')}
                    </TableHead>
                    <TableHead className="text-[var(--text-muted)]">
                      {t('userManagement.list.columns.role')}
                    </TableHead>
                    <TableHead className="text-[var(--text-muted)]">
                      {t('userManagement.list.columns.status')}
                    </TableHead>
                    <TableHead className="text-[var(--text-muted)]">
                      {t('userManagement.list.columns.joined')}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id || u.email} className="border-[var(--divider)] hover:bg-transparent">
                      <TableCell className="pl-6 font-medium text-[var(--text-primary)]">{u.full_name}</TableCell>
                      <TableCell className="text-sm text-[var(--text-muted)]">{u.email}</TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${ROLE_BADGE_COLORS[u.role] || 'bg-transparent text-[var(--text-muted)]'}`}>
                          {roleLabelByValue[u.role] || u.role}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5 text-sm text-emerald-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.6)]" />
                          {t('userManagement.list.active')}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-faint)]">{formatDate(u.created_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Role Descriptions */}
      <Card className="bg-transparent border-[var(--divider)]">
        <CardHeader className="border-b border-[var(--divider)]">
          <CardTitle className="text-[var(--text-primary)] flex items-center gap-2">
            <span className="text-[var(--text-faint)]">&#9678;</span>
            {t('userManagement.roleReference.heading')}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {roles.map((role) => (
              <div
                key={role.value}
                className="rounded-xl border border-[var(--divider)] bg-transparent p-4 hover:bg-transparent hover:border-[var(--divider)] transition-all duration-200"
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${ROLE_BADGE_COLORS[role.value]}`}>
                    {role.label}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-faint)] leading-relaxed">{role.description}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
