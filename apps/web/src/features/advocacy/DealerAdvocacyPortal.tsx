import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AvailabilityStatus,
  PurchaseSourceType,
  formatInrFromPaise,
} from '@udaan/shared';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  indicativePricePaise: number;
}

interface ReferralItem {
  id: string;
  shortCode: string;
  status: string;
  requestedTyreSize: string | null;
  workshop: { name: string; influenceId: string | null; city: string };
}

interface PurchaseRow {
  id: string;
  invoiceNumberRaw: string;
  totalTyreUnits: number;
  totalAmountPaise: number;
  status: string;
  workshop: { name: string };
  referral: { shortCode: string } | null;
}

export function DealerAdvocacyPortal() {
  const queryClient = useQueryClient();
  const [shortCode, setShortCode] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [evidenceRef, setEvidenceRef] = useState('DEMO-INV-DOC-01');
  const [availProductId, setAvailProductId] = useState('');
  const [availStatus, setAvailStatus] = useState<AvailabilityStatus>(
    AvailabilityStatus.CONFIRMED_AVAILABLE,
  );
  const [banner, setBanner] = useState<string | null>(null);

  const hubsQuery = useQuery({
    queryKey: ['dealer-hubs'],
    queryFn: () =>
      apiFetch<{ data: Array<{ id: string; name: string }> }>('/dealer-hubs'),
  });

  const productsQuery = useQuery({
    queryKey: ['products'],
    queryFn: () => apiFetch<{ data: ProductRow[] }>('/products'),
  });

  const referralsQuery = useQuery({
    queryKey: ['referrals', 'dealer'],
    queryFn: () => apiFetch<{ data: ReferralItem[] }>('/referrals'),
  });

  const purchasesQuery = useQuery({
    queryKey: ['tyre-purchases', 'dealer'],
    queryFn: () => apiFetch<{ data: PurchaseRow[] }>('/tyre-purchases'),
  });

  const availMutation = useMutation({
    mutationFn: () => {
      const hubId = hubsQuery.data?.data[0]?.id;
      return apiFetch(`/dealers/${hubId}/availability`, {
        method: 'POST',
        body: JSON.stringify({
          productId: availProductId,
          status: availStatus,
        }),
      });
    },
    onSuccess: () => {
      setBanner('Dealer product availability confirmation updated.');
    },
  });

  const submitPurchaseMutation = useMutation({
    mutationFn: () =>
      apiFetch('/tyre-purchases', {
        method: 'POST',
        headers: { 'Idempotency-Key': `dlr-pur-${Date.now()}` },
        body: JSON.stringify({
          sourceType: PurchaseSourceType.NON_STOCKING_REFERRAL,
          referralShortCode: shortCode.trim().toUpperCase(),
          invoiceNumber: invoiceNumber.trim(),
          invoiceDate: new Date().toISOString().slice(0, 10),
          items: [{ productId, quantity }],
          evidenceRef,
        }),
      }),
    onSuccess: () => {
      setBanner(
        'Purchase evidence submitted! Status is PENDING_VERIFICATION until independent admin review.',
      );
      setShortCode('');
      setInvoiceNumber('');
      queryClient.invalidateQueries({ queryKey: ['referrals'] });
      queryClient.invalidateQueries({ queryKey: ['tyre-purchases'] });
    },
  });

  if (
    productsQuery.isLoading ||
    referralsQuery.isLoading ||
    purchasesQuery.isLoading
  ) {
    return <LoadingState label="Loading dealer referrals and purchases..." />;
  }

  const products = productsQuery.data?.data ?? [];
  const referrals = referralsQuery.data?.data ?? [];
  const purchases = purchasesQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-brand-charcoal">
          Customer Referrals & Tyre Purchase Evidence
        </h2>
        <p className="text-xs text-gray-500">
          Confirm product availability and submit synthetic customer purchase
          evidence for independent verification
        </p>
      </div>

      {banner && (
        <div
          role="status"
          className="rounded-md border border-green-200 bg-green-50 p-3 text-xs font-medium text-green-900"
        >
          {banner}
        </div>
      )}

      {(availMutation.isError || submitPurchaseMutation.isError) && (
        <ErrorState
          message={
            ((availMutation.error || submitPurchaseMutation.error) as ApiError)
              .message
          }
        />
      )}

      {/* Availability Confirmation */}
      <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-brand-charcoal">
          Confirm Tyre Product Availability
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            aria-label="Availability product"
            value={availProductId}
            onChange={(e) => setAvailProductId(e.target.value)}
            className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
          >
            <option value="">Select tyre SKU...</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Availability status"
            value={availStatus}
            onChange={(e) =>
              setAvailStatus(e.target.value as AvailabilityStatus)
            }
            className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
          >
            <option value={AvailabilityStatus.CONFIRMED_AVAILABLE}>
              CONFIRMED_AVAILABLE
            </option>
            <option value={AvailabilityStatus.CONFIRMED_UNAVAILABLE}>
              CONFIRMED_UNAVAILABLE
            </option>
          </select>
          <button
            type="button"
            disabled={!availProductId || availMutation.isPending}
            onClick={() => availMutation.mutate()}
            className="min-h-[44px] px-4 rounded-md bg-brand-charcoal text-white text-xs font-semibold disabled:opacity-50"
          >
            Confirm Availability
          </button>
        </div>
      </section>

      {/* Submit Referral Purchase Evidence */}
      <section className="rounded-lg border border-orange-200 bg-orange-50/30 p-5 space-y-3">
        <h3 className="text-sm font-bold text-brand-charcoal">
          Redeem Referral & Submit Purchase Evidence (Synthetic Demo)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            aria-label="Referral short code"
            placeholder="Referral Code (e.g. A1B2C3D4)"
            value={shortCode}
            onChange={(e) => setShortCode(e.target.value)}
            className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
          />
          <input
            type="text"
            aria-label="Customer invoice number"
            placeholder="Invoice # (e.g. INV-PUNE-101)"
            value={invoiceNumber}
            onChange={(e) => setInvoiceNumber(e.target.value)}
            className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
          />
          <input
            type="text"
            aria-label="Evidence reference"
            placeholder="Evidence Ref"
            value={evidenceRef}
            onChange={(e) => setEvidenceRef(e.target.value)}
            className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            aria-label="Purchased tyre SKU"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white md:col-span-2"
          >
            <option value="">Select eligible tyre SKU...</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({formatInrFromPaise(p.indicativePricePaise)})
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={20}
            aria-label="Tyre quantity"
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
            className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
          />
        </div>
        <button
          type="button"
          disabled={
            !shortCode.trim() ||
            !invoiceNumber.trim() ||
            !productId ||
            submitPurchaseMutation.isPending
          }
          onClick={() => submitPurchaseMutation.mutate()}
          className="min-h-[44px] px-5 rounded-md bg-brand-orange text-white text-xs font-semibold hover:bg-brand-orangeDark disabled:opacity-50"
        >
          {submitPurchaseMutation.isPending
            ? 'Submitting...'
            : 'Submit Purchase Evidence'}
        </button>
      </section>

      {/* Incoming Referrals */}
      <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-brand-charcoal">
          Incoming Referrals ({referrals.length})
        </h3>
        {referrals.length === 0 ? (
          <EmptyState
            title="No incoming referrals"
            description="Referrals directed to your hub will appear here."
          />
        ) : (
          <div className="space-y-2">
            {referrals.map((r) => (
              <div
                key={r.id}
                className="rounded border border-gray-200 p-3 flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <div>
                  <span className="font-mono font-bold text-brand-charcoal">
                    {r.shortCode}
                  </span>{' '}
                  · {r.workshop.name} ({r.requestedTyreSize || 'Any size'})
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-brand-orange">
                    {r.status}
                  </span>
                  {(r.status === 'CREATED' || r.status === 'PRESENTED') && (
                    <button
                      type="button"
                      onClick={() => setShortCode(r.shortCode)}
                      className="min-h-[32px] px-2.5 rounded border border-gray-300 text-xs font-medium"
                    >
                      Select Code
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Submitted Purchases */}
      <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-brand-charcoal">
          Submitted Purchase Evidence ({purchases.length})
        </h3>
        {purchases.length === 0 ? (
          <p className="text-xs text-gray-500">No purchases submitted yet.</p>
        ) : (
          <div className="space-y-2">
            {purchases.map((p) => (
              <div
                key={p.id}
                className="rounded border border-gray-100 bg-gray-50 p-3 flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-semibold text-brand-charcoal">
                    {p.invoiceNumberRaw}
                  </span>{' '}
                  · {p.workshop.name} · {p.totalTyreUnits} unit(s)
                </div>
                <span className="font-semibold text-brand-orange">
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
