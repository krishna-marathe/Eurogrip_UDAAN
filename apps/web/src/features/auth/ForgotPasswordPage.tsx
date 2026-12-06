import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { apiFetch, ApiError } from '../../lib/api';
import { PublicLayout } from '../../layouts/RoleLayouts';
import { ErrorState } from '../../components/StateViews';

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [deliveryConfigured, setDeliveryConfigured] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ emailDeliveryConfigured: boolean }>(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email }),
        },
      );
      setDeliveryConfigured(res.emailDeliveryConfigured);
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Request failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-md mx-auto px-4 py-10">
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-4">
          <h1 className="text-xl font-bold text-brand-charcoal">
            {t('auth.forgotTitle')}
          </h1>
          <p className="text-xs text-gray-600">{t('auth.forgotSubtitle')}</p>

          {error && <ErrorState message={error} />}

          {done ? (
            <div className="space-y-3">
              <div className="rounded-md border border-green-200 bg-green-50 p-3 text-xs text-green-900">
                {t('auth.forgotGenericSuccess')}
              </div>
              {!deliveryConfigured && (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  {t('auth.emailDeliveryUnavailable')}
                </div>
              )}
              <Link
                to="/reset-password"
                className="block text-center text-xs font-semibold text-brand-orangeDark hover:underline"
              >
                {t('auth.resetTitle')}
              </Link>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="forgot-email"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  {t('auth.email')}
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark disabled:opacity-60"
              >
                {submitting ? t('common.loading') : t('auth.sendResetBtn')}
              </button>
            </form>
          )}

          <div className="pt-2 border-t border-gray-100 text-xs">
            <Link
              to="/login"
              className="font-semibold text-brand-orangeDark hover:underline"
            >
              {t('signIn')}
            </Link>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
