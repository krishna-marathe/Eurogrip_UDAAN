import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  LocationTier,
  OnboardingApplicationStatus,
  OnboardingTrack,
  StockingType,
  WorkshopCategory,
} from '@udaan/shared';
import { useAuth } from '../../app/AuthContext';
import { apiFetch, ApiError } from '../../lib/api';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { LanguageSwitcher } from '../../layouts/RoleLayouts';
import { routeForRole } from '../auth/LoginPage';

interface RegionItem {
  id: string;
  code: string;
  name: string;
  clusters: Array<{ id: string; code: string; name: string }>;
}

interface ApplicationItem {
  id: string;
  track: OnboardingTrack;
  status: OnboardingApplicationStatus;
  businessName: string;
  ownerName: string;
  city: string | null;
  reviewNotes: string | null;
  createdAt: string;
}

export function OnboardingHubPage() {
  const { t } = useTranslation();
  const { user, logout, refresh } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [track, setTrack] = useState<OnboardingTrack>(
    OnboardingTrack.MECHANIC_WORKSHOP,
  );
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState(user?.displayName || '');
  const [contactPhone, setContactPhone] = useState('');
  const [workshopCategory, setWorkshopCategory] = useState<WorkshopCategory>(
    WorkshopCategory.INDEPENDENT_TWO_WHEELER_MECHANIC,
  );
  const [stockingType, setStockingType] = useState<StockingType>(
    StockingType.NON_STOCKING,
  );
  const [locationTier, setLocationTier] = useState<LocationTier>(
    LocationTier.URBAN,
  );
  const [regionId, setRegionId] = useState('');
  const [clusterId, setClusterId] = useState('');
  const [city, setCity] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const regionsQuery = useQuery({
    queryKey: ['onboarding', 'regions'],
    queryFn: () => apiFetch<{ regions: RegionItem[] }>('/onboarding/regions'),
  });

  const myAppsQuery = useQuery({
    queryKey: ['onboarding', 'me'],
    queryFn: () =>
      apiFetch<{ applications: ApplicationItem[] }>('/onboarding/me'),
  });

  const selectedRegion =
    regionsQuery.data?.regions.find((r) => r.id === regionId) ??
    regionsQuery.data?.regions[0];
  const effectiveRegionId = regionId || selectedRegion?.id || '';
  const effectiveClusterId =
    clusterId || selectedRegion?.clusters[0]?.id || '';

  const submitMutation = useMutation({
    mutationFn: () => {
      if (track === OnboardingTrack.MECHANIC_WORKSHOP) {
        return apiFetch('/onboarding/mechanic', {
          method: 'POST',
          body: JSON.stringify({
            businessName,
            ownerName,
            contactPhone,
            workshopCategory,
            stockingType,
            locationTier,
            regionId: effectiveRegionId,
            clusterId: effectiveClusterId,
            city,
            addressLine,
          }),
        });
      }
      return apiFetch('/onboarding/dealer', {
        method: 'POST',
        body: JSON.stringify({
          businessName,
          ownerName,
          contactPhone,
          regionId: effectiveRegionId,
          clusterId: effectiveClusterId,
          city,
          addressLine,
          notes: notes || undefined,
        }),
      });
    },
    onSuccess: async () => {
      setError(null);
      await qc.invalidateQueries({ queryKey: ['onboarding', 'me'] });
    },
    onError: (err) => {
      setError(
        err instanceof ApiError ? err.message : 'Unable to submit application',
      );
    },
  });

  if (regionsQuery.isLoading || myAppsQuery.isLoading) {
    return <LoadingState label={t('common.loading')} />;
  }

  const apps = myAppsQuery.data?.applications ?? [];
  const activeOrApproved = apps.find(
    (a) =>
      a.status === OnboardingApplicationStatus.PENDING_REVIEW ||
      a.status === OnboardingApplicationStatus.APPROVED,
  );
  const canEnterPortal = Boolean(user?.roleAssignments.length);

  return (
    <div className="min-h-screen bg-brand-surface">
      <header className="bg-white border-b border-gray-200 px-4 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2 font-bold text-base">
          <span className="inline-block w-3 h-3 rounded-sm bg-brand-orange" />
          <span className="text-brand-charcoal">{t('appName')}</span>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <Link
            to="/account"
            className="min-h-[40px] inline-flex items-center px-3 rounded-md border border-gray-300 text-xs font-medium text-brand-charcoal"
          >
            {t('nav.account')}
          </Link>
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
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-2">
          <h1 className="text-xl font-bold text-brand-charcoal">
            {t('onboarding.title')}
          </h1>
          <p className="text-xs text-gray-600">{t('onboarding.subtitle')}</p>
          <p className="text-xs text-gray-500">{t('onboarding.staffNotice')}</p>
          {canEnterPortal && (
            <button
              type="button"
              onClick={async () => {
                await refresh();
                navigate(routeForRole(user?.roleAssignments[0]?.role));
              }}
              className="mt-2 min-h-[44px] px-4 rounded-md bg-brand-orange text-white text-sm font-semibold"
            >
              Continue to Portal
            </button>
          )}
        </div>

        {apps.length > 0 && (
          <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-3">
            <h2 className="text-base font-bold text-brand-charcoal">
              {t('onboarding.statusTitle')}
            </h2>
            {apps.map((a) => (
              <div
                key={a.id}
                className="p-4 rounded-lg border border-gray-200 space-y-1 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-brand-charcoal">
                    {a.businessName}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-orange-100 text-brand-orangeDark font-semibold">
                    {t(`onboarding.statusLabels.${a.status}`)}
                  </span>
                </div>
                <p className="text-gray-600">
                  {a.track === OnboardingTrack.MECHANIC_WORKSHOP
                    ? t('onboarding.mechanicTrack')
                    : t('onboarding.dealerTrack')}{' '}
                  · {a.city}
                </p>
                {a.reviewNotes && (
                  <p className="text-gray-700 pt-1">
                    <strong>{t('onboarding.reviewNotes')}:</strong>{' '}
                    {a.reviewNotes}
                  </p>
                )}
              </div>
            ))}
          </section>
        )}

        {!activeOrApproved && (
          <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  id: OnboardingTrack.MECHANIC_WORKSHOP,
                  title: t('onboarding.mechanicTrack'),
                  desc: t('onboarding.mechanicDesc'),
                },
                {
                  id: OnboardingTrack.DEALER_PARTNERSHIP,
                  title: t('onboarding.dealerTrack'),
                  desc: t('onboarding.dealerDesc'),
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTrack(opt.id)}
                  className={`text-left p-4 rounded-lg border ${
                    track === opt.id
                      ? 'border-brand-orange bg-orange-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <p className="text-sm font-bold text-brand-charcoal">
                    {opt.title}
                  </p>
                  <p className="text-xs text-gray-600 mt-1">{opt.desc}</p>
                </button>
              ))}
            </div>

            {error && <ErrorState message={error} />}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitMutation.mutate();
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-brand-charcoal">
                    {t('onboarding.businessName')}
                  </label>
                  <input
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-brand-charcoal">
                    {t('onboarding.ownerName')}
                  </label>
                  <input
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-brand-charcoal">
                    {t('onboarding.contactPhone')}
                  </label>
                  <input
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-brand-charcoal">
                    {t('onboarding.region')}
                  </label>
                  <select
                    value={effectiveRegionId}
                    onChange={(e) => {
                      setRegionId(e.target.value);
                      setClusterId('');
                    }}
                    className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 bg-white px-3 text-sm"
                  >
                    {regionsQuery.data?.regions.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-brand-charcoal">
                    {t('onboarding.cluster')}
                  </label>
                  <select
                    value={effectiveClusterId}
                    onChange={(e) => setClusterId(e.target.value)}
                    className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 bg-white px-3 text-sm"
                  >
                    {selectedRegion?.clusters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {track === OnboardingTrack.MECHANIC_WORKSHOP && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-brand-charcoal">
                      {t('onboarding.workshopCategory')}
                    </label>
                    <select
                      value={workshopCategory}
                      onChange={(e) =>
                        setWorkshopCategory(e.target.value as WorkshopCategory)
                      }
                      className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 bg-white px-3 text-sm"
                    >
                      {Object.values(WorkshopCategory).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-brand-charcoal">
                      {t('onboarding.stockingType')}
                    </label>
                    <select
                      value={stockingType}
                      onChange={(e) =>
                        setStockingType(e.target.value as StockingType)
                      }
                      className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 bg-white px-3 text-sm"
                    >
                      {Object.values(StockingType).map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-brand-charcoal">
                      {t('onboarding.locationTier')}
                    </label>
                    <select
                      value={locationTier}
                      onChange={(e) =>
                        setLocationTier(e.target.value as LocationTier)
                      }
                      className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 bg-white px-3 text-sm"
                    >
                      {Object.values(LocationTier).map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-brand-charcoal">
                    {t('onboarding.city')}
                  </label>
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-brand-charcoal">
                    {t('onboarding.addressLine')}
                  </label>
                  <input
                    required
                    value={addressLine}
                    onChange={(e) => setAddressLine(e.target.value)}
                    className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                  />
                </div>
              </div>

              {track === OnboardingTrack.DEALER_PARTNERSHIP && (
                <div>
                  <label className="block text-xs font-medium text-brand-charcoal">
                    {t('onboarding.notes')}
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="mt-1 w-full rounded-md border border-gray-300 p-3 text-sm"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={submitMutation.isPending}
                className="min-h-[44px] px-6 rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark disabled:opacity-60"
              >
                {submitMutation.isPending
                  ? t('onboarding.submitting')
                  : t('onboarding.submitApplication')}
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
