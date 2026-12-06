import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../app/AuthContext';
import { apiFetch, ApiError } from '../../lib/api';
import { PublicLayout } from '../../layouts/RoleLayouts';
import { ErrorState } from '../../components/StateViews';

export function RegisterPage() {
  const { t, i18n } = useTranslation();
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const authStatusQuery = useQuery({
    queryKey: ['auth', 'status'],
    queryFn: () =>
      apiFetch<{
        publicRegistrationEnabled: boolean;
        emailDeliveryConfigured: boolean;
      }>('/auth/status'),
  });
  const registrationRestricted =
    authStatusQuery.data?.publicRegistrationEnabled === false;

  const schema = z
    .object({
      displayName: z.string().min(2).max(100),
      email: z.string().email(),
      password: z.string().min(10, t('auth.passwordMin')).max(512),
      confirmPassword: z.string().min(10, t('auth.passwordMin')).max(512),
      language: z.enum(['en', 'hi', 'mr']),
      termsAccepted: z.boolean().refine((v) => v, {
        message: t('auth.termsRequired'),
      }),
    })
    .refine((d) => d.password === d.confirmPassword, {
      path: ['confirmPassword'],
      message: t('auth.passwordMismatch'),
    });

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      language:
        i18n.language === 'hi' || i18n.language === 'mr'
          ? i18n.language
          : 'en',
      termsAccepted: false,
    },
  });

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{
        emailDeliveryConfigured: boolean;
      }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      await refresh();
      if (!res.emailDeliveryConfigured) {
        setNotice(t('auth.emailDeliveryUnavailable'));
      }
      navigate('/onboarding', { replace: true });
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : 'Unable to create account',
      );
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-lg mx-auto px-4 py-10">
        <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
          <h1 className="text-xl font-bold text-brand-charcoal">
            {t('auth.registerTitle')}
          </h1>
          <p className="text-xs text-gray-600 mt-1">
            {t('auth.registerSubtitle')}
          </p>

          {registrationRestricted && (
            <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {t('auth.registrationRestricted')}
            </div>
          )}
          {submitError && (
            <div className="mt-4">
              <ErrorState message={submitError} />
            </div>
          )}
          {notice && (
            <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="displayName"
                className="block text-sm font-medium text-brand-charcoal"
              >
                {t('auth.fullName')}
              </label>
              <input
                id="displayName"
                type="text"
                {...register('displayName')}
                className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
              />
              {errors.displayName && (
                <p className="text-xs text-red-600 mt-1">
                  {errors.displayName.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-brand-charcoal"
              >
                {t('auth.email')}
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                {...register('email')}
                className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
              />
              {errors.email && (
                <p className="text-xs text-red-600 mt-1">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reg-password"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  {t('password')}
                </label>
                <input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  {...register('password')}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                />
                {errors.password && (
                  <p className="text-xs text-red-600 mt-1">
                    {errors.password.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-confirm"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  {t('auth.confirmPassword')}
                </label>
                <input
                  id="reg-confirm"
                  type="password"
                  autoComplete="new-password"
                  {...register('confirmPassword')}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                />
                {errors.confirmPassword && (
                  <p className="text-xs text-red-600 mt-1">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-lang"
                className="block text-sm font-medium text-brand-charcoal"
              >
                {t('auth.preferredLanguage')}
              </label>
              <select
                id="reg-lang"
                {...register('language')}
                className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 bg-white px-3 text-sm"
              >
                <option value="en">English (EN)</option>
                <option value="hi">हिन्दी (HI)</option>
                <option value="mr">मराठी (MR)</option>
              </select>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                {...register('termsAccepted')}
                className="mt-0.5 h-4 w-4 rounded border-gray-300"
              />
              <span>{t('auth.termsAck')}</span>
            </label>
            {errors.termsAccepted && (
              <p className="text-xs text-red-600">
                {errors.termsAccepted.message}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting || registrationRestricted}
              className="w-full min-h-[44px] rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark disabled:opacity-60"
            >
              {isSubmitting
                ? t('auth.creatingAccount')
                : t('auth.createAccount')}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600">
            <span>{t('auth.alreadyHaveAccount')}</span>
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
