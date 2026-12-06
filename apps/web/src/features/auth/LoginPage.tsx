import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff } from 'lucide-react';
import { Role } from '@udaan/shared';
import { useAuth } from '../../app/AuthContext';
import { apiFetch, ApiError } from '../../lib/api';
import { PublicLayout } from '../../layouts/RoleLayouts';
import { ErrorState, LoadingState } from '../../components/StateViews';

const DEMO_UI_ENABLED = import.meta.env.VITE_DEMO_AUTH_ENABLED === 'true';

export function routeForRole(role?: Role): string {
  switch (role) {
    case Role.MECHANIC:
      return '/m';
    case Role.DEALER:
      return '/dealer';
    case Role.FIELD_REP:
      return '/field';
    case Role.DISTRIBUTOR:
      return '/distributor';
    case Role.REGIONAL_ADMIN:
      return '/regional';
    case Role.NATIONAL_ADMIN:
      return '/admin';
    default:
      return '/onboarding';
  }
}

export function LoginPage() {
  const { t } = useTranslation();
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const loginSchema = z.object({
    username: z.string().min(1, t('auth.emailOrUsernameRequired')),
    password: z.string().min(1, t('auth.passwordRequired')),
  });

  type LoginFormValues = z.infer<typeof loginSchema>;

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const demoAccountsQuery = useQuery({
    queryKey: ['auth', 'demo-accounts'],
    enabled: DEMO_UI_ENABLED,
    queryFn: () =>
      apiFetch<{
        accounts: Array<{
          username: string;
          displayName: string;
          roles: string[];
        }>;
      }>('/auth/demo-accounts'),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null);
    try {
      const res = await apiFetch<{
        user: { roleAssignments: Array<{ role: Role }> };
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      await refresh();
      const primaryRole = res.user.roleAssignments[0]?.role;
      navigate(routeForRole(primaryRole), { replace: true });
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : 'Unable to sign in',
      );
    }
  };

  return (
    <PublicLayout>
      <div
        className={`mx-auto px-4 py-10 ${
          DEMO_UI_ENABLED
            ? 'max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-8'
            : 'max-w-md'
        }`}
      >
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <h1 className="text-xl font-bold text-brand-charcoal">
            {t('signIn')}
          </h1>
          <p className="text-xs text-gray-500 mt-1">{t('landing.tagline')}</p>

          {submitError && (
            <div className="mt-4">
              <ErrorState message={submitError} />
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="username"
                className="block text-sm font-medium text-brand-charcoal"
              >
                {t('auth.emailOrUsername')}
              </label>
              <input
                id="username"
                type="text"
                autoComplete="username"
                {...register('username')}
                className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
              />
              {errors.username && (
                <p className="text-xs text-red-600 mt-1">
                  {errors.username.message}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  {t('password')}
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-brand-orangeDark hover:underline"
                >
                  {t('auth.forgotPassword')}
                </Link>
              </div>
              <div className="relative mt-1">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  {...register('password')}
                  className="w-full min-h-[44px] rounded-md border border-gray-300 pl-3 pr-16 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? t('auth.hidePassword')
                      : t('auth.showPassword')
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] px-2 inline-flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-brand-charcoal"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                  <span>
                    {showPassword
                      ? t('auth.hidePassword')
                      : t('auth.showPassword')}
                  </span>
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-red-600 mt-1">
                  {errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[44px] rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark disabled:opacity-60"
            >
              {isSubmitting ? t('auth.signingIn') : t('signIn')}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600">
            <span>{t('auth.noAccountYet')}</span>
            <Link
              to="/register"
              className="font-semibold text-brand-orangeDark hover:underline"
            >
              {t('auth.createAccount')}
            </Link>
          </div>
        </div>

        {DEMO_UI_ENABLED && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <h2 className="text-base font-semibold text-brand-charcoal">
              Local Test Accounts
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              Local development/test quick-fill only (disabled in production).
            </p>
            <div className="mt-4 space-y-2 max-h-80 overflow-y-auto">
              {demoAccountsQuery.isLoading && (
                <LoadingState label={t('common.loading')} />
              )}
              {demoAccountsQuery.isError && (
                <ErrorState message="Local test account list unavailable" />
              )}
              {demoAccountsQuery.data?.accounts.map((acc) => (
                <button
                  key={acc.username}
                  type="button"
                  onClick={() => {
                    setValue('username', acc.username);
                  }}
                  className="w-full text-left p-3 rounded-md border border-gray-200 hover:border-brand-orange hover:bg-orange-50 min-h-[44px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-brand-charcoal">
                      {acc.displayName}
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                      {acc.roles.join(', ')}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    @{acc.username}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </PublicLayout>
  );
}
