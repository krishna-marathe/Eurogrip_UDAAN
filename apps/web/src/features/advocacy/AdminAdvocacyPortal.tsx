import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PermissionDeniedState,
} from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';

interface AdminPurchaseRow {
  id: string;
  sourceType: string;
  invoiceNumberRaw: string;
  totalTyreUnits: number;
  status: string;
  evidenceRef: string | null;
  workshop: {
    id: string;
    name: string;
    influenceId: string | null;
    stockingType: string;
  };
  items: Array<{
    id: string;
    quantity: number;
    product: { sku: string; name: string };
  }>;
  referral: { shortCode: string } | null;
}

interface OverviewPayload {
  overview: {
    uniqueReferralsCreated: number;
    referralsPresented: number;
    referralsWithVerifiedPurchase: number;
    pendingVerificationCount: number;
    verifiedNonStockingPurchases: number;
    verifiedStockingSelfSales: number;
    reversedTransactionCount: number;
    netAttributedEligibleTyreUnits: number;
    disclaimer: string;
  };
}

export function AdminAdvocacyPortal() {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [banner, setBanner] = useState<string | null>(null);

  const overviewQuery = useQuery({
    queryKey: ['advocacy', 'overview'],
    queryFn: () => apiFetch<OverviewPayload>('/advocacy/overview'),
  });

  const purchasesQuery = useQuery({
    queryKey: ['tyre-purchases', 'admin'],
    queryFn: () =>
      apiFetch<{ data: AdminPurchaseRow[] }>('/tyre-purchases'),
  });

  const actionMutation = useMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: string;
      action: 'verify' | 'reject' | 'reverse';
    }) =>
      apiFetch(`/tyre-purchases/${id}/${action}`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `adm-${action}-${id}-${Date.now()}` },
        body: JSON.stringify({
          reason:
            reason.trim() ||
            (action === 'reverse'
              ? 'Authorized reversal by administrator'
              : action === 'reject'
                ? 'Rejected by independent reviewer'
                : undefined),
        }),
      }),
    onSuccess: (_res, vars) => {
      setBanner(`Purchase ${vars.action} completed.`);
      setReason('');
      queryClient.invalidateQueries({ queryKey: ['tyre-purchases'] });
      queryClient.invalidateQueries({ queryKey: ['advocacy'] });
    },
  });

  if (overviewQuery.isLoading || purchasesQuery.isLoading) {
    return <LoadingState label="Loading purchase verification queue..." />;
  }
  if (purchasesQuery.isError) {
    if (
      purchasesQuery.error instanceof ApiError &&
      purchasesQuery.error.status === 403
    ) {
      return <PermissionDeniedState />;
    }
    return <ErrorState message={(purchasesQuery.error as Error).message} />;
  }

  const ov = overviewQuery.data?.overview;
  const purchases = purchasesQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-brand-charcoal">
          Purchase Verification & Advocacy Control Center
        </h2>
        <p className="text-xs text-gray-500">
          {ov?.disclaimer ||
            'Operational demo metrics only. Verified attribution ≠ incremental sales.'}
        </p>
      </div>

      {ov && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-lg border border-gray-200 bg-white p-4">
            <p className="text-xs text-gray-500">Net Attributed Tyres</p>
            <p className="text-2xl font-bold text-brand-orange mt-1">
              {ov.netAttributedEligibleTyreUnits}
            </p>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-4">
            <p className="text-xs text-gray-500">Pending Verification</p>
            <p className="text-2xl font-bold text-amber-700 mt-1">
              {ov.pendingVerificationCount}
            </p>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-4">
            <p className="text-xs text-gray-500">Non-Stocking / Stocking</p>
            <p className="text-2xl font-bold text-brand-charcoal mt-1">
              {ov.verifiedNonStockingPurchases} / {ov.verifiedStockingSelfSales}
            </p>
          </div>
          <div className="rounded-lg border border-gray-200 bg-white p-4">
            <p className="text-xs text-gray-500">Reversed Purchases</p>
            <p className="text-2xl font-bold text-gray-700 mt-1">
              {ov.reversedTransactionCount}
            </p>
          </div>
        </div>
      )}

      {banner && (
        <div
          role="status"
          className="rounded-md border border-green-200 bg-green-50 p-3 text-xs font-medium text-green-900"
        >
          {banner}
        </div>
      )}

      {actionMutation.isError && (
        <ErrorState message={(actionMutation.error as ApiError).message} />
      )}

      <div className="rounded-lg border border-gray-200 bg-white p-4">
        <input
          type="text"
          placeholder="Verification / rejection / reversal reason..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
        />
      </div>

      {purchases.length === 0 ? (
        <EmptyState
          title="No tyre purchase submissions"
          description="Dealer referral purchases and stocking self-sales in your scope will appear here."
        />
      ) : (
        <div className="space-y-3">
          {purchases.map((p) => (
            <div
              key={p.id}
              className="rounded-lg border border-gray-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-brand-charcoal">
                    {p.workshop.name}
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-gray-100 font-semibold">
                    {p.sourceType}
                  </span>
                </div>
                <p className="text-xs text-gray-600 mt-0.5">
                  Invoice: <strong>{p.invoiceNumberRaw}</strong> ·{' '}
                  {p.totalTyreUnits} unit(s) ·{' '}
                  {p.items.map((i) => `${i.product.name} × ${i.quantity}`).join(', ')}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  Status: <strong>{p.status}</strong>
                  {p.referral ? ` · Referral ${p.referral.shortCode}` : ''}
                  {p.evidenceRef ? ` · Evidence: ${p.evidenceRef}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {p.status === 'PENDING_VERIFICATION' && (
                  <>
                    <button
                      type="button"
                      disabled={actionMutation.isPending}
                      onClick={() =>
                        actionMutation.mutate({ id: p.id, action: 'verify' })
                      }
                      className="min-h-[40px] px-3 rounded-md bg-green-700 text-white text-xs font-semibold hover:bg-green-800"
                    >
                      Verify Purchase
                    </button>
                    <button
                      type="button"
                      disabled={actionMutation.isPending}
                      onClick={() =>
                        actionMutation.mutate({ id: p.id, action: 'reject' })
                      }
                      className="min-h-[40px] px-3 rounded-md bg-red-700 text-white text-xs font-semibold hover:bg-red-800"
                    >
                      Reject
                    </button>
                  </>
                )}
                {p.status === 'VERIFIED' && (
                  <button
                    type="button"
                    disabled={actionMutation.isPending}
                    onClick={() =>
                      actionMutation.mutate({ id: p.id, action: 'reverse' })
                    }
                    className="min-h-[40px] px-3 rounded-md border border-red-300 text-red-700 text-xs font-semibold hover:bg-red-50"
                  >
                    Reverse Purchase
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
