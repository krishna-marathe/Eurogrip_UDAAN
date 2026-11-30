import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapPin, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../../layouts/RoleLayouts';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { apiFetch } from '../../lib/api';

interface PublicReferralPayload {
  referral: {
    shortCode: string;
    status: string;
    isExpired: boolean;
    expiresAt: string;
    vehicleCategory: string | null;
    tyrePosition: string | null;
    requestedTyreSize: string | null;
    workshopName: string;
    workshopInfluenceId: string | null;
    workshopCity: string;
    compatibilityDisclaimer: string;
  };
  participatingDealers: Array<{
    id: string;
    name: string;
    city: string;
    regionName: string;
    straightLineDistanceKm: number | null;
    distanceNote: string | null;
    availabilityStatus: string;
    availabilityConfirmedAt: string | null;
  }>;
}

export function PublicReferralPage() {
  const { token } = useParams<{ token: string }>();

  const query = useQuery({
    queryKey: ['public-referral', token],
    enabled: Boolean(token),
    queryFn: () =>
      apiFetch<PublicReferralPayload>(`/public/referrals/${token}`),
  });

  return (
    <PublicLayout>
      <div className="max-w-xl mx-auto px-4 py-6 space-y-5">
        {query.isLoading && <LoadingState label="Verifying referral link..." />}
        {query.isError && (
          <ErrorState
            message={
              (query.error as Error).message ||
              'This referral link is invalid or unavailable.'
            }
          />
        )}
        {query.data && (
          <>
            <div className="rounded-lg bg-brand-charcoal text-white p-5 border-t-4 border-brand-orange">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs uppercase text-orange-300 font-semibold">
                    Customer Tyre Referral
                  </p>
                  <h1 className="text-xl font-bold mt-1">
                    {query.data.referral.workshopName}
                  </h1>
                  <p className="text-xs text-gray-300">
                    {query.data.referral.workshopCity} · ID:{' '}
                    {query.data.referral.workshopInfluenceId ?? '—'}
                  </p>
                </div>
                <span className="font-mono text-xs px-2.5 py-1 rounded bg-gray-700">
                  {query.data.referral.shortCode}
                </span>
              </div>

              <div className="mt-4 pt-3 border-t border-gray-700 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-gray-400 block">Status</span>
                  <span className="font-semibold">
                    {query.data.referral.isExpired
                      ? 'EXPIRED'
                      : query.data.referral.status}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block">Valid Until</span>
                  <span>
                    {new Date(
                      query.data.referral.expiresAt,
                    ).toLocaleDateString()}
                  </span>
                </div>
                {query.data.referral.requestedTyreSize && (
                  <div className="col-span-2">
                    <span className="text-gray-400 block">
                      Requested Tyre Requirement
                    </span>
                    <span className="font-semibold">
                      {query.data.referral.vehicleCategory} ·{' '}
                      {query.data.referral.tyrePosition} ·{' '}
                      {query.data.referral.requestedTyreSize}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {query.data.referral.isExpired && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-900 font-medium"
              >
                This referral has expired and can no longer be redeemed. You may
                still visit any participating dealer independently.
              </div>
            )}

            <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950 flex items-start gap-2">
              <ShieldCheck className="h-4 w-4 text-brand-orange shrink-0 mt-0.5" />
              <span>{query.data.referral.compatibilityDisclaimer}</span>
            </div>

            <section className="space-y-3">
              <h2 className="text-sm font-bold text-brand-charcoal">
                Participating Dealer Hubs (Voluntary Choice)
              </h2>
              {query.data.participatingDealers.map((d) => (
                <div
                  key={d.id}
                  className="rounded-lg border border-gray-200 bg-white p-4 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-brand-charcoal">
                        {d.name}
                      </h3>
                      <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3.5 w-3.5" />
                        {d.city}, {d.regionName}
                        {d.straightLineDistanceKm !== null &&
                          ` · ~${d.straightLineDistanceKm} km (straight-line demo)`}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-gray-100 text-brand-charcoal">
                      {d.availabilityStatus}
                    </span>
                  </div>
                </div>
              ))}
            </section>
          </>
        )}
      </div>
    </PublicLayout>
  );
}
