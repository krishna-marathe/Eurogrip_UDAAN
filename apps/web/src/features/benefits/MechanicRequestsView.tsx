import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatInrFromPaise } from '@udaan/shared';
import { useTranslation } from 'react-i18next';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';

interface BenefitRequestRow {
  id: string;
  status: string;
  statusReason: string | null;
  requestedTotalPaise: number;
  quantity: number;
  reason: string;
  createdAt: string;
  catalogItem: { name: string; sku: string };
  needAssessments: Array<{
    computedScore: number;
    priorityBand: string;
  }>;
  allocation: {
    id: string;
    approvedTotalPaise: number;
    status: string;
  } | null;
}

const STATUS_STYLE: Record<string, string> = {
  SUBMITTED: 'bg-blue-100 text-blue-800',
  UNDER_REVIEW: 'bg-amber-100 text-amber-800',
  APPROVED: 'bg-green-100 text-green-800',
  WAITLISTED: 'bg-purple-100 text-purple-800',
  REJECTED: 'bg-red-100 text-red-800',
  CANCELLED: 'bg-gray-200 text-gray-700',
};

export function MechanicRequestsView() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const requestsQuery = useQuery({
    queryKey: ['benefit-requests', 'mechanic'],
    queryFn: () =>
      apiFetch<{ data: BenefitRequestRow[] }>('/benefit-requests?pageSize=50'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/benefit-requests/${id}/cancel`, {
        method: 'POST',
        headers: {
          'Idempotency-Key': `mech-cancel-${id}-${Date.now()}`,
        },
        body: JSON.stringify({ reason: 'Cancelled by workshop mechanic' }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['benefit-requests'] });
      queryClient.invalidateQueries({ queryKey: ['passport'] });
    },
  });

  if (requestsQuery.isLoading) {
    return <LoadingState label="Loading support requests..." />;
  }
  if (requestsQuery.isError) {
    return (
      <ErrorState
        message={(requestsQuery.error as Error).message}
        onRetry={() => requestsQuery.refetch()}
      />
    );
  }

  const rows = requestsQuery.data?.data ?? [];

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-bold text-brand-charcoal">
        {t('benefits.myRequests')}
      </h3>

      {cancelMutation.isError && (
        <ErrorState
          message={
            cancelMutation.error instanceof ApiError
              ? cancelMutation.error.message
              : 'Cancellation failed'
          }
        />
      )}

      {rows.length === 0 ? (
        <EmptyState
          title="No support requests yet"
          description="Browse the Functional Support Catalog to request tools matched to your workshop needs."
        />
      ) : (
        <div className="space-y-3">
          {rows.map((req) => (
            <div
              key={req.id}
              className="rounded-lg border border-gray-200 bg-white p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-brand-charcoal">
                    {req.catalogItem.name}
                  </h4>
                  <p className="text-xs text-gray-500">
                    {formatInrFromPaise(req.requestedTotalPaise)} · Qty{' '}
                    {req.quantity}
                  </p>
                </div>
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                    STATUS_STYLE[req.status] || 'bg-gray-100'
                  }`}
                >
                  {req.status === 'APPROVED'
                    ? t('benefits.awaitingProcurement')
                    : req.status}
                </span>
              </div>

              <p className="text-xs text-gray-600">{req.reason}</p>

              {req.statusReason && (
                <p className="text-xs text-gray-700 bg-gray-50 rounded p-2">
                  <strong>Note:</strong> {req.statusReason}
                </p>
              )}

              {req.allocation && (
                <p className="text-xs font-medium text-green-800 bg-green-50 rounded p-2">
                  Approved Value:{' '}
                  {formatInrFromPaise(req.allocation.approvedTotalPaise)} ·
                  Status: Awaiting Procurement (Not yet delivered)
                </p>
              )}

              {(req.status === 'SUBMITTED' ||
                req.status === 'UNDER_REVIEW' ||
                req.status === 'WAITLISTED') && (
                <button
                  type="button"
                  disabled={cancelMutation.isPending}
                  onClick={() => cancelMutation.mutate(req.id)}
                  className="min-h-[36px] px-3 rounded border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel Request
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
