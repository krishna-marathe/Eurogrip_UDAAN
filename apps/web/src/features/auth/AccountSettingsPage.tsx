import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../app/AuthContext';
import { apiFetch, ApiError } from '../../lib/api';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { LanguageSwitcher } from '../../layouts/RoleLayouts';

interface AccountResponse {
  profile: {
    id: string;
    username: string;
    displayName: string;
    email: string | null;
    emailVerifiedAt: string | null;
    language: 'en' | 'hi' | 'mr';
  };
  notificationPreferences: {
    inAppEnabled: boolean;
    learningUpdates: boolean;
    equipmentUpdates: boolean;
    supportUpdates: boolean;
  };
}

export function AccountSettingsPage() {
  const { t, i18n } = useTranslation();
  const { logout, refresh } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const accountQuery = useQuery({
    queryKey: ['account', 'details'],
    queryFn: () => apiFetch<AccountResponse>('/users/me/account'),
  });

  const sessionsQuery = useQuery({
    queryKey: ['account', 'sessions'],
    queryFn: () =>
      apiFetch<{
        sessions: Array<{
          id: string;
          createdAt: string;
          expiresAt: string;
          isCurrent: boolean;
        }>;
      }>('/auth/sessions'),
  });

  const [displayName, setDisplayName] = useState('');
  const [language, setLanguage] = useState<'en' | 'hi' | 'mr'>('en');
  const [prefs, setPrefs] = useState({
    inAppEnabled: true,
    learningUpdates: true,
    equipmentUpdates: true,
    supportUpdates: true,
  });
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);
  const [pwErr, setPwErr] = useState<string | null>(null);

  const [closePassword, setClosePassword] = useState('');
  const [closeErr, setCloseErr] = useState<string | null>(null);

  useEffect(() => {
    if (accountQuery.data) {
      setDisplayName(accountQuery.data.profile.displayName);
      const lng = accountQuery.data.profile.language;
      setLanguage(lng === 'hi' || lng === 'mr' ? lng : 'en');
      setPrefs(accountQuery.data.notificationPreferences);
    }
  }, [accountQuery.data]);

  const saveProfileMutation = useMutation({
    mutationFn: () =>
      apiFetch('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName,
          language,
          notificationPreferences: prefs,
        }),
      }),
    onSuccess: async () => {
      setProfileErr(null);
      setProfileMsg(t('account.savedProfile'));
      await i18n.changeLanguage(language);
      await refresh();
      await qc.invalidateQueries({ queryKey: ['account', 'details'] });
    },
    onError: (err) => {
      setProfileMsg(null);
      setProfileErr(err instanceof ApiError ? err.message : 'Update failed');
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: () =>
      apiFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      }),
    onSuccess: async () => {
      setPwErr(null);
      setPwMsg(t('account.passwordUpdated'));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await qc.invalidateQueries({ queryKey: ['account', 'sessions'] });
    },
    onError: (err) => {
      setPwMsg(null);
      setPwErr(err instanceof ApiError ? err.message : 'Password update failed');
    },
  });

  const revokeSessionMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/auth/sessions/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['account', 'sessions'] }),
  });

  const closeAccountMutation = useMutation({
    mutationFn: () =>
      apiFetch('/users/me/close', {
        method: 'POST',
        body: JSON.stringify({ password: closePassword }),
      }),
    onSuccess: async () => {
      await logout();
      navigate('/login', { replace: true });
    },
    onError: (err) => {
      setCloseErr(err instanceof ApiError ? err.message : 'Unable to close account');
    },
  });

  if (accountQuery.isLoading) return <LoadingState label={t('common.loading')} />;
  if (accountQuery.isError) return <ErrorState message="Unable to load account settings" />;

  return (
    <div className="min-h-screen bg-brand-surface">
      <header className="bg-white border-b border-gray-200 px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="min-h-[40px] px-3 rounded-md border border-gray-300 text-xs font-medium text-brand-charcoal hover:bg-gray-50"
          >
            ← Back
          </button>
          <h1 className="text-lg font-bold text-brand-charcoal">
            {t('account.title')}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/login');
            }}
            className="min-h-[40px] px-3 rounded-md bg-brand-charcoal text-white text-xs font-semibold"
          >
            {t('signOut')}
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-4 md:p-6 space-y-6">
        <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <h2 className="text-base font-bold text-brand-charcoal">
            {t('account.profileSection')}
          </h2>
          {profileErr && <ErrorState message={profileErr} />}
          {profileMsg && (
            <div className="rounded-md border border-green-200 bg-green-50 p-2.5 text-xs text-green-900">
              {profileMsg}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600">
                {t('auth.fullName')}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600">
                {t('auth.preferredLanguage')}
              </label>
              <select
                value={language}
                onChange={(e) =>
                  setLanguage(e.target.value as 'en' | 'hi' | 'mr')
                }
                className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 bg-white px-3 text-sm"
              >
                <option value="en">English (EN)</option>
                <option value="hi">हिन्दी (HI)</option>
                <option value="mr">मराठी (MR)</option>
              </select>
            </div>
          </div>

          <div className="pt-2">
            <h3 className="text-xs font-semibold text-gray-700 mb-2">
              {t('account.notificationsSection')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-gray-700">
              {(
                [
                  ['inAppEnabled', 'In-App Notifications'],
                  ['learningUpdates', 'Learning Updates'],
                  ['equipmentUpdates', 'Equipment Updates'],
                  ['supportUpdates', 'Support Ticket Updates'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={prefs[key]}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, [key]: e.target.checked }))
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={saveProfileMutation.isPending}
            onClick={() => saveProfileMutation.mutate()}
            className="min-h-[44px] px-5 rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark"
          >
            {t('account.saveProfile')}
          </button>
        </section>

        <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <h2 className="text-base font-bold text-brand-charcoal">
            {t('account.passwordSection')}
          </h2>
          {pwErr && <ErrorState message={pwErr} />}
          {pwMsg && (
            <div className="rounded-md border border-green-200 bg-green-50 p-2.5 text-xs text-green-900">
              {pwMsg}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="password"
              placeholder={t('account.currentPassword')}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
            />
            <input
              type="password"
              placeholder={t('auth.newPassword')}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
            />
            <input
              type="password"
              placeholder={t('auth.confirmPassword')}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
            />
          </div>
          <button
            type="button"
            disabled={changePasswordMutation.isPending}
            onClick={() => changePasswordMutation.mutate()}
            className="min-h-[44px] px-5 rounded-md bg-brand-charcoal text-white text-sm font-semibold"
          >
            {t('account.updatePassword')}
          </button>
        </section>

        <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
          <h2 className="text-base font-bold text-brand-charcoal">
            {t('account.sessionsSection')}
          </h2>
          <div className="space-y-2">
            {sessionsQuery.data?.sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between p-3 rounded-md border border-gray-200 text-xs"
              >
                <div>
                  <span className="font-mono text-gray-700">
                    {s.id.slice(0, 8)}...
                  </span>{' '}
                  {s.isCurrent && (
                    <span className="ml-1 px-2 py-0.5 rounded bg-orange-100 text-brand-orangeDark font-semibold">
                      {t('account.currentSessionBadge')}
                    </span>
                  )}
                  <p className="text-gray-500 mt-0.5">
                    Expires: {new Date(s.expiresAt).toLocaleString()}
                  </p>
                </div>
                {!s.isCurrent && (
                  <button
                    type="button"
                    onClick={() => revokeSessionMutation.mutate(s.id)}
                    className="min-h-[36px] px-3 rounded border border-red-200 text-red-700 font-medium hover:bg-red-50"
                  >
                    {t('account.revokeSession')}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
          <h2 className="text-base font-bold text-brand-charcoal">
            {t('account.privacyNoticeTitle')}
          </h2>
          <p className="text-xs text-gray-600 leading-relaxed">
            {t('account.privacyNoticeBody')}
          </p>

          <div className="pt-3 border-t border-gray-100 space-y-2">
            <h3 className="text-sm font-semibold text-red-700">
              {t('account.closeAccountSection')}
            </h3>
            <p className="text-xs text-gray-600">
              {t('account.confirmClosePrompt')}
            </p>
            {closeErr && <ErrorState message={closeErr} />}
            <div className="flex flex-wrap gap-2">
              <input
                type="password"
                placeholder={t('account.currentPassword')}
                value={closePassword}
                onChange={(e) => setClosePassword(e.target.value)}
                className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
              />
              <button
                type="button"
                disabled={closeAccountMutation.isPending}
                onClick={() => closeAccountMutation.mutate()}
                className="min-h-[44px] px-4 rounded-md bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
              >
                {t('account.closeAccountBtn')}
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
