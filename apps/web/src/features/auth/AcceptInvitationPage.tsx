import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Role } from '@udaan/shared';
import { useAuth } from '../../app/AuthContext';
import { apiFetch, ApiError } from '../../lib/api';
import { PublicLayout } from '../../layouts/RoleLayouts';
import { ErrorState } from '../../components/StateViews';
import { routeForRole } from './LoginPage';

export function AcceptInvitationPage() {
  const { t } = useTranslation();
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 10) {
      setError(t('auth.passwordMin'));
      return;
    }
    if (password !== confirmPassword) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    if (!termsAccepted) {
      setError(t('auth.termsRequired'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        user: { roleAssignments: Array<{ role: Role }> };
      }>('/auth/accept-invitation', {
        method: 'POST',
        body: JSON.stringify({
          token,
          password,
          confirmPassword,
          termsAccepted,
        }),
      });
      await refresh();
      const role = res.user.roleAssignments[0]?.role;
      navigate(routeForRole(role), { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to accept invitation',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-md mx-auto px-4 py-10">
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-4">
          <h1 className="text-xl font-bold text-brand-charcoal">
            {t('auth.acceptInviteTitle')}
          </h1>
          <p className="text-xs text-gray-600">
            {t('auth.acceptInviteSubtitle')}
          </p>

          {error && <ErrorState message={error} />}

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-brand-charcoal">
                {t('auth.inviteToken')}
              </label>
              <input
                type="text"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-brand-charcoal">
                {t('password')}
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-brand-charcoal">
                {t('auth.confirmPassword')}
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
              />
            </div>
            <label className="flex items-start gap-2.5 text-xs text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-gray-300"
              />
              <span>{t('auth.termsAck')}</span>
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark disabled:opacity-60"
            >
              {submitting ? t('common.loading') : t('auth.activateBtn')}
            </button>
          </form>
        </div>
      </div>
    </PublicLayout>
  );
}
