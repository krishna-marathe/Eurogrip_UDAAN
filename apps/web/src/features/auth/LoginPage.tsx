import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Role } from '@udaan/shared';
import { useAuth } from '../../app/AuthContext';
import { apiFetch, ApiError } from '../../lib/api';
import { PublicLayout } from '../../layouts/RoleLayouts';
import { ErrorState, LoadingState } from '../../components/StateViews';

const loginSchema = z.object({
  username: z.string().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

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
      return '/';
  }
}

export function LoginPage() {
  const { t } = useTranslation();
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [submitError, setSubmitError] = useState<string | null>(null);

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
      <div className="max-w-4xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h1 className="text-xl font-bold text-brand-charcoal">
            {t('signIn')}
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Local synthetic demo authentication only.
          </p>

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
                {t('username')}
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
              <label
                htmlFor="password"
                className="block text-sm font-medium text-brand-charcoal"
              >
                {t('password')}
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                {...register('password')}
                className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
              />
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
              {isSubmitting ? 'Signing in...' : t('signIn')}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-brand-charcoal">
            Synthetic Demo Accounts
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Click an account to populate the username, then enter the local demo
            password from README.md.
          </p>

          <div className="mt-4">
            {demoAccountsQuery.isLoading && <LoadingState />}
            {demoAccountsQuery.isError && (
              <ErrorState message="Demo account list unavailable" />
            )}
            {demoAccountsQuery.data && (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {demoAccountsQuery.data.accounts.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={() => setValue('username', acc.username)}
                    className="w-full text-left rounded-md border border-gray-200 p-3 hover:border-brand-orange hover:bg-orange-50/40 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-brand-charcoal">
                        {acc.username}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                        {acc.roles[0]}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {acc.displayName}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
