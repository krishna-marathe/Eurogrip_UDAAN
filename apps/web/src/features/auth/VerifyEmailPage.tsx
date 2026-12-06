import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { apiFetch, ApiError } from '../../lib/api';
import { PublicLayout } from '../../layouts/RoleLayouts';
import { ErrorState } from '../../components/StateViews';

export function VerifyEmailPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success'>('idle');
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus('submitting');
    try {
      await apiFetch('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token }),
      });
      setStatus('success');
    } catch (err) {
      setStatus('idle');
      setError(
        err instanceof ApiError ? err.message : 'Unable to verify email',
      );
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-md mx-auto px-4 py-10">
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-4">
          <h1 className="text-xl font-bold text-brand-charcoal">
            {t('auth.verifyEmailTitle')}
          </h1>
          <p className="text-xs text-gray-600">
            {t('auth.verifyEmailSubtitle')}
          </p>

          {error && <ErrorState message={error} />}

          {status === 'success' ? (
            <div className="space-y-4">
              <div className="rounded-md border border-green-200 bg-green-50 p-3 text-xs text-green-900">
                {t('auth.verifiedSuccess')}
              </div>
              <Link
                to="/onboarding"
                className="w-full min-h-[44px] inline-flex items-center justify-center rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark"
              >
                {t('nav.onboarding')}
              </Link>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="verify-token"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  {t('auth.verificationToken')}
                </label>
                <input
                  id="verify-token"
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={status === 'submitting'}
                className="w-full min-h-[44px] rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark disabled:opacity-60"
              >
                {status === 'submitting'
                  ? t('common.loading')
                  : t('auth.verifyBtn')}
              </button>
            </form>
          )}
        </div>
      </div>
    </PublicLayout>
  );
}
