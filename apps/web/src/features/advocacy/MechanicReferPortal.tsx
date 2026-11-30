import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import {
  PurchaseSourceType,
  TyreVehicleCategory,
} from '@udaan/shared';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';

interface ProductItem {
  id: string;
  sku: string;
  name: string;
  vehicleCategory: TyreVehicleCategory;
  tyreSize: string;
  position: string;
}

interface AdvocacySummary {
  workshopId: string;
  workshopName: string;
  influenceId: string | null;
  stockingType: string;
  isAuthorizedSeller: boolean;
  totalReferralsGenerated: number;
  activeReferrals: number;
  expiredOrCancelledReferrals: number;
  pendingVerificationPurchases: number;
  verifiedDealerPurchases: number;
  verifiedStockingPurchases: number;
  reversedPurchases: number;
  netAttributedTyreUnits: number;
  separationNotice: string;
}

interface ReferralRow {
  id: string;
  shortCode: string;
  status: string;
  vehicleCategory: string | null;
  tyrePosition: string | null;
  requestedTyreSize: string | null;
  expiresAt: string;
}

export function MechanicReferPortal({ workshopId }: { workshopId: string }) {
  const queryClient = useQueryClient();
  const [vehicleCategory, setVehicleCategory] = useState<TyreVehicleCategory>(
    TyreVehicleCategory.SCOOTER,
  );
  const [tyrePosition, setTyrePosition] = useState('Rear');
  const [requestedTyreSize, setRequestedTyreSize] = useState('90/100-10');
  const [requestedProductId, setRequestedProductId] = useState('');
  const [generated, setGenerated] = useState<{
    publicUrl: string;
    shortCode: string;
    expiresAt: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Stocking self-sale form state
  const [selfInvoice, setSelfInvoice] = useState('');
  const [selfProductId, setSelfProductId] = useState('');
  const [selfQty, setSelfQty] = useState(1);
  const [selfBanner, setSelfBanner] = useState<string | null>(null);

  const productsQuery = useQuery({
    queryKey: ['products'],
    queryFn: () => apiFetch<{ data: ProductItem[] }>('/products'),
  });

  const advocacyQuery = useQuery({
    queryKey: ['advocacy', workshopId],
    queryFn: () =>
      apiFetch<{ advocacy: AdvocacySummary }>(
        `/workshops/${workshopId}/advocacy`,
      ),
  });

  const referralsQuery = useQuery({
    queryKey: ['referrals', 'mechanic'],
    queryFn: () => apiFetch<{ data: ReferralRow[] }>('/referrals'),
  });

  const createRefMutation = useMutation({
    mutationFn: () =>
      apiFetch<{
        referral: { shortCode: string; expiresAt: string };
        rawToken: string;
        publicUrl: string;
      }>('/referrals', {
        method: 'POST',
        body: JSON.stringify({
          workshopId,
          vehicleCategory,
          tyrePosition,
          requestedTyreSize,
          requestedProductId: requestedProductId || undefined,
        }),
      }),
    onSuccess: (res) => {
      setGenerated({
        publicUrl: res.publicUrl,
        shortCode: res.referral.shortCode,
        expiresAt: res.referral.expiresAt,
      });
      setCopied(false);
      queryClient.invalidateQueries({ queryKey: ['referrals'] });
      queryClient.invalidateQueries({ queryKey: ['advocacy', workshopId] });
    },
  });

  const selfSaleMutation = useMutation({
    mutationFn: () =>
      apiFetch('/tyre-purchases', {
        method: 'POST',
        headers: { 'Idempotency-Key': `self-${workshopId}-${Date.now()}` },
        body: JSON.stringify({
          sourceType: PurchaseSourceType.STOCKING_SELF_SALE,
          workshopId,
          invoiceNumber: selfInvoice,
          invoiceDate: new Date().toISOString().slice(0, 10),
          items: [{ productId: selfProductId, quantity: selfQty }],
          evidenceRef: `SELF-DEMO-${Date.now()}`,
        }),
      }),
    onSuccess: () => {
      setSelfBanner(
        'Self-sale evidence submitted for independent review (not counted as a referral conversion).',
      );
      setSelfInvoice('');
      queryClient.invalidateQueries({ queryKey: ['advocacy', workshopId] });
    },
  });

  if (advocacyQuery.isLoading || productsQuery.isLoading) {
    return <LoadingState label="Loading referral & advocacy record..." />;
  }
  if (advocacyQuery.isError) {
    return (
      <ErrorState
        message={(advocacyQuery.error as Error).message}
        onRetry={() => advocacyQuery.refetch()}
      />
    );
  }

  const adv = advocacyQuery.data!.advocacy;
  const products = productsQuery.data?.data ?? [];
  const referrals = referralsQuery.data?.data ?? [];

  return (
    <div className="space-y-5">
      {/* Separate Advocacy Record Summary */}
      <section className="rounded-lg bg-brand-charcoal text-white p-5 border-t-4 border-brand-orange space-y-3">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs uppercase text-orange-300 font-semibold">
              Workshop Advocacy Record (Separate from Growth Record)
            </p>
            <h2 className="text-lg font-bold mt-0.5">{adv.workshopName}</h2>
            <p className="text-xs text-gray-300">
              Influence ID: {adv.influenceId ?? 'Pending'} · {adv.stockingType}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-gray-300">Net Attributed Tyres</p>
            <p className="text-2xl font-bold text-brand-orange">
              {adv.netAttributedTyreUnits}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-700 text-xs">
          <div>
            <span className="text-gray-400 block">Referrals</span>
            <strong>{adv.totalReferralsGenerated}</strong>
          </div>
          <div>
            <span className="text-gray-400 block">Pending Review</span>
            <strong>{adv.pendingVerificationPurchases}</strong>
          </div>
          <div>
            <span className="text-gray-400 block">Reversed</span>
            <strong>{adv.reversedPurchases}</strong>
          </div>
        </div>
        <p className="text-[11px] text-gray-300">{adv.separationNotice}</p>
      </section>

      {/* Create Referral Form */}
      <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-brand-charcoal">
          Refer a Customer (No Customer Phone/Login Required)
        </h3>

        {createRefMutation.isError && (
          <ErrorState message={(createRefMutation.error as ApiError).message} />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="ref-cat"
              className="block text-xs font-medium text-brand-charcoal"
            >
              Vehicle Category
            </label>
            <select
              id="ref-cat"
              value={vehicleCategory}
              onChange={(e) =>
                setVehicleCategory(e.target.value as TyreVehicleCategory)
              }
              className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
            >
              <option value={TyreVehicleCategory.SCOOTER}>Scooter</option>
              <option value={TyreVehicleCategory.COMMUTER_MOTORCYCLE}>
                Commuter Motorcycle
              </option>
              <option value={TyreVehicleCategory.SPORTS_MOTORCYCLE}>
                Sports Motorcycle
              </option>
            </select>
          </div>
          <div>
            <label
              htmlFor="ref-pos"
              className="block text-xs font-medium text-brand-charcoal"
            >
              Tyre Position
            </label>
            <select
              id="ref-pos"
              value={tyrePosition}
              onChange={(e) => setTyrePosition(e.target.value)}
              className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
            >
              <option value="Rear">Rear</option>
              <option value="Front">Front</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="ref-size"
              className="block text-xs font-medium text-brand-charcoal"
            >
              Requested Tyre Size
            </label>
            <input
              id="ref-size"
              value={requestedTyreSize}
              onChange={(e) => setRequestedTyreSize(e.target.value)}
              placeholder="e.g. 90/100-10"
              className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="ref-prod"
              className="block text-xs font-medium text-brand-charcoal"
            >
              Demo Tyre Reference (optional)
            </label>
            <select
              id="ref-prod"
              value={requestedProductId}
              onChange={(e) => setRequestedProductId(e.target.value)}
              className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
            >
              <option value="">Any suitable option</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          disabled={createRefMutation.isPending}
          onClick={() => createRefMutation.mutate()}
          className="w-full min-h-[44px] rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark"
        >
          {createRefMutation.isPending
            ? 'Generating...'
            : 'Generate Referral QR & Link'}
        </button>

        {generated && (
          <div className="mt-3 rounded-lg border-2 border-brand-orange bg-orange-50/40 p-4 text-center space-y-3">
            <p className="text-xs font-semibold text-brand-charcoal">
              Code: <span className="font-mono">{generated.shortCode}</span> ·
              Valid until {new Date(generated.expiresAt).toLocaleDateString()}
            </p>
            <div className="inline-block bg-white p-3 rounded border border-gray-200">
              <QRCodeSVG value={generated.publicUrl} size={160} />
            </div>
            <p className="text-[11px] font-mono break-all text-gray-600">
              {generated.publicUrl}
            </p>
            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(generated.publicUrl);
                  setCopied(true);
                }}
                className="min-h-[40px] px-4 rounded-md bg-brand-charcoal text-white text-xs font-semibold"
              >
                {copied ? 'Link Copied' : 'Copy Referral Link'}
              </button>
              <a
                href={generated.publicUrl}
                target="_blank"
                rel="noreferrer"
                className="min-h-[40px] inline-flex items-center px-4 rounded-md border border-gray-300 bg-white text-xs font-semibold"
              >
                Open Public Page
              </a>
            </div>
          </div>
        )}
      </section>

      {/* Stocking Self-Sale (ONLY for explicitly authorized stocking sellers) */}
      {adv.isAuthorizedSeller && (
        <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
          <h3 className="text-sm font-bold text-brand-charcoal">
            Authorized Stocking Workshop Self-Sale
          </h3>
          <p className="text-xs text-gray-500">
            Requires independent verification · Never counted as a referral
            conversion
          </p>
          {selfBanner && (
            <div
              role="status"
              className="rounded bg-green-50 border border-green-200 p-2.5 text-xs text-green-900"
            >
              {selfBanner}
            </div>
          )}
          {selfSaleMutation.isError && (
            <ErrorState message={(selfSaleMutation.error as ApiError).message} />
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              aria-label="Self-sale invoice number"
              placeholder="Invoice # (e.g. INV-SS-01)"
              value={selfInvoice}
              onChange={(e) => setSelfInvoice(e.target.value)}
              className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
            />
            <select
              aria-label="Self-sale product"
              value={selfProductId}
              onChange={(e) => setSelfProductId(e.target.value)}
              className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
            >
              <option value="">Select tyre SKU...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={20}
              aria-label="Self-sale quantity"
              value={selfQty}
              onChange={(e) => setSelfQty(Number(e.target.value))}
              className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
            />
          </div>
          <button
            type="button"
            disabled={!selfInvoice.trim() || !selfProductId || selfSaleMutation.isPending}
            onClick={() => selfSaleMutation.mutate()}
            className="min-h-[44px] px-4 rounded-md bg-brand-charcoal text-white text-xs font-semibold disabled:opacity-50"
          >
            Submit Self-Sale for Review
          </button>
        </section>
      )}

      {/* My Referrals History */}
      <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-brand-charcoal">
          My Referrals ({referrals.length})
        </h3>
        {referrals.length === 0 ? (
          <EmptyState
            title="No referrals created yet"
            description="Generate a referral QR code above when recommending a tyre to a customer."
          />
        ) : (
          <div className="space-y-2">
            {referrals.map((r) => (
              <div
                key={r.id}
                className="rounded border border-gray-100 bg-gray-50 p-3 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-brand-charcoal">
                    {r.shortCode}
                  </span>{' '}
                  · {r.vehicleCategory || 'Any'} {r.requestedTyreSize || ''}
                </div>
                <span className="font-semibold text-brand-orange">
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
