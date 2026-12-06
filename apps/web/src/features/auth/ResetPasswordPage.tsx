import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { apiFetch, ApiError } from '../../lib/api';
import { PublicLayout } from '../../layouts/RoleLayouts';
import { ErrorState } from '../../components/StateViews';

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 10) {
      setError(t('auth.passwordMin'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t('auth.passwordMismatch'));
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword, confirmPassword }),
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reset password');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-md mx-auto px-4 py-10">
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-4">
          <h1 className="text-xl font-bold text-brand-charcoal">
            {t('auth.resetTitle')}
          </h1>

          {error && <ErrorState message={error} />}

          {done ? (
            <div className="space-y-4">
              <div className="rounded-md border border-green-200 bg-green-50 p-3 text-xs text-green-900">
                {t('auth.resetSuccess')}
              </div>
              <Link
                to="/login"
                className="w-full min-h-[44px] inline-flex items-center justify-center rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark"
              >
                {t('signIn')}
              </Link>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="reset-token"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  {t('auth.resetToken')}
                </label>
                <input
                  id="reset-token"
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="new-password"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  {t('auth.newPassword')}
                </label>
                <input
                  id="new-password"
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="confirm-new-password"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  {t('auth.confirmPassword')}
                </label>
                <input
                  id="confirm-new-password"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark disabled:opacity-60"
              >
                {submitting ? t('common.loading') : t('auth.resetBtn')}
              </button>
            </form>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
