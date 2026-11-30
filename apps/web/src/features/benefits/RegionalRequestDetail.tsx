import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatInrFromPaise } from '@udaan/shared';
import {
  ErrorState,
  LoadingState,
  PermissionDeniedState,
} from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';

interface RequestDetailPayload {
  request: {
    id: string;
    status: string;
    statusReason: string | null;
    quantity: number;
    requestedUnitPricePaise: number;
    requestedTotalPaise: number;
    reason: string;
    expectedUtilization: string;
    expectedBenefit: string;
    workshop: {
      id: string;
      name: string;
      influenceId: string | null;
      category: string;
      stockingType: string;
      city: string;
    };
    catalogItem: {
      id: string;
      sku: string;
      name: string;
      unitPricePaise: number;
      currentVersion: number;
      isActive: boolean;
    };
    needAssessments: Array<{
      id: string;
      need: number;
      utilization: number;
      businessImpact: number;
      costEffectiveness: number;
      priorHistory: number;
      computedScore: number;
      priorityBand: string;
      rationale: string;
      isLatest: boolean;
      assessedAt: string;
      assessor: { displayName: string };
    }>;
    allocation: {
      id: string;
      approvedTotalPaise: number;
      status: string;
      reservation: { id: string; status: string; amountPaise: number } | null;
    } | null;
  };
  regionalBudget: {
    id: string;
    allocatedPaise: number;
    reservedPaise: number;
    committedPaise: number;
    spentPaise: number;
    availablePaise: number;
  } | null;
  workshopSupportLimit: {
    fiscalYear: string;
    capTier: string;
    annualCapPaise: number;
    usedPaise: number;
  };
}

export function RegionalRequestDetail() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [reasonInput, setReasonInput] = useState('');
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [approveIdemKey] = useState(() => `approve-${id}-${Date.now()}`);

  const detailQuery = useQuery({
    queryKey: ['benefit-request', id],
    enabled: Boolean(id),
    queryFn: () => apiFetch<RequestDetailPayload>(`/benefit-requests/${id}`),
  });

  const approveMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/benefit-requests/${id}/approve`, {
        method: 'POST',
        headers: { 'Idempotency-Key': approveIdemKey },
        body: JSON.stringify({
          overrideReason: reasonInput.trim() || undefined,
        }),
      }),
    onSuccess: () => {
      setActionBanner(
        'Approved atomically! Regional budget reserved and allocation created.',
      );
      queryClient.invalidateQueries({ queryKey: ['benefit-request', id] });
      queryClient.invalidateQueries({ queryKey: ['benefit-requests'] });
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
    },
  });

  const decisionMutation = useMutation({
    mutationFn: (action: 'waitlist' | 'reject' | 'cancel') =>
      apiFetch(`/benefit-requests/${id}/${action}`, {
        method: 'POST',
        headers:
          action === 'cancel'
            ? { 'Idempotency-Key': `cancel-${id}-${Date.now()}` }
            : undefined,
        body: JSON.stringify({
          reason: reasonInput.trim() || `Marked ${action} by Regional Admin`,
        }),
      }),
    onSuccess: (_res, action) => {
      setActionBanner(`Request updated (${action}).`);
      queryClient.invalidateQueries({ queryKey: ['benefit-request', id] });
      queryClient.invalidateQueries({ queryKey: ['benefit-requests'] });
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
    },
  });

  if (detailQuery.isLoading) {
    return <LoadingState label="Loading request review details..." />;
  }
  if (detailQuery.isError) {
    if (
      detailQuery.error instanceof ApiError &&
      detailQuery.error.status === 403
    ) {
      return <PermissionDeniedState />;
    }
    return (
      <ErrorState
        message={(detailQuery.error as Error).message}
        onRetry={() => detailQuery.refetch()}
      />
    );
  }

  const { request: req, regionalBudget, workshopSupportLimit } =
    detailQuery.data!;
  const latestAssessment = req.needAssessments.find((a) => a.isLatest);

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-gray-200 bg-white p-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="text-xs font-mono text-gray-500">
            {req.workshop.influenceId ?? 'Pending ID'} ·{' '}
            {req.workshop.stockingType}
          </span>
          <h2 className="text-xl font-bold text-brand-charcoal mt-0.5">
            {req.workshop.name} — {req.catalogItem.name}
          </h2>
          <p className="text-sm text-gray-600 mt-1">{req.reason}</p>
        </div>
        <div className="text-right">
          <span className="inline-block px-3 py-1 rounded bg-orange-100 text-brand-orangeDark text-xs font-bold">
            {req.status}
          </span>
          <p className="text-lg font-bold text-brand-charcoal mt-1">
            {formatInrFromPaise(
              req.catalogItem.unitPricePaise * req.quantity,
            )}
          </p>
        </div>
      </div>

      {actionBanner && (
        <div
          role="status"
          className="rounded-md border border-green-200 bg-green-50 p-3 text-xs font-medium text-green-900"
        >
          {actionBanner}
        </div>
      )}

      {(approveMutation.isError || decisionMutation.isError) && (
        <ErrorState
          message={
            ((approveMutation.error || decisionMutation.error) as Error).message
          }
        />
      )}

      {/* Financial & Cap Context */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-lg border border-gray-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-brand-charcoal mb-2">
            Regional Budget Availability
          </h3>
          {regionalBudget ? (
            <div className="space-y-1 text-sm">
              <p>
                Available:{' '}
                <strong className="text-brand-orange">
                  {formatInrFromPaise(regionalBudget.availablePaise)}
                </strong>
              </p>
              <p className="text-xs text-gray-500">
                Allocated: {formatInrFromPaise(regionalBudget.allocatedPaise)} ·
                Reserved: {formatInrFromPaise(regionalBudget.reservedPaise)}
              </p>
            </div>
          ) : (
            <p className="text-xs text-red-600">No regional budget configured.</p>
          )}
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-brand-charcoal mb-2">
            Annual Workshop Support Cap ({workshopSupportLimit.fiscalYear})
          </h3>
          <p className="text-sm">
            Used:{' '}
            <strong>
              {formatInrFromPaise(workshopSupportLimit.usedPaise)}
            </strong>{' '}
            / {formatInrFromPaise(workshopSupportLimit.annualCapPaise)} (
            {workshopSupportLimit.capTier})
          </p>
        </div>
      </div>

      {/* N2V Score Breakdown */}
      <div className="rounded-lg border border-gray-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-brand-charcoal mb-3">
          Needs-to-Value (N2V) Score Breakdown
        </h3>
        {latestAssessment ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-2xl font-bold text-brand-orange">
                {latestAssessment.computedScore}/100 (
                {latestAssessment.priorityBand})
              </span>
              <span className="text-xs text-gray-500">
                Assessed by {latestAssessment.assessor.displayName}
              </span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
              <div className="p-2 rounded bg-gray-50">
                Need (35%): <strong>{latestAssessment.need}/5</strong>
              </div>
              <div className="p-2 rounded bg-gray-50">
                Utilization (25%):{' '}
                <strong>{latestAssessment.utilization}/5</strong>
              </div>
              <div className="p-2 rounded bg-gray-50">
                Impact (20%):{' '}
                <strong>{latestAssessment.businessImpact}/5</strong>
              </div>
              <div className="p-2 rounded bg-gray-50">
                Cost Eff. (15%):{' '}
                <strong>{latestAssessment.costEffectiveness}/5</strong>
              </div>
              <div className="p-2 rounded bg-gray-50">
                Prior Hist. (5%):{' '}
                <strong>{latestAssessment.priorHistory}/5</strong>
              </div>
            </div>
            <p className="text-xs text-gray-700">
              <strong>Rationale:</strong> {latestAssessment.rationale}
            </p>
          </div>
        ) : (
          <p className="text-xs text-amber-800">
            Awaiting Field Representative N2V assessment before approval.
          </p>
        )}
      </div>

      {/* Allocation & Reservation Status */}
      {req.allocation && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm">
          <p className="font-semibold text-green-900">
            Allocation ID: {req.allocation.id} · Status: {req.allocation.status}
          </p>
          {req.allocation.reservation && (
            <p className="text-xs text-green-800 mt-1">
              Reservation: {req.allocation.reservation.status} (
              {formatInrFromPaise(req.allocation.reservation.amountPaise)})
            </p>
          )}
        </div>
      )}

      {/* Decision Actions */}
      <div className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <h3 className="text-sm font-semibold text-brand-charcoal">
          Regional Allocation Decision
        </h3>
        <input
          type="text"
          placeholder="Decision / override / cancellation reason..."
          value={reasonInput}
          onChange={(e) => setReasonInput(e.target.value)}
          className="w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
        />
        <div className="flex flex-wrap gap-2">
          {req.status === 'UNDER_REVIEW' && (
            <button
              type="button"
              disabled={approveMutation.isPending}
              onClick={() => approveMutation.mutate()}
              className="min-h-[44px] px-4 rounded-md bg-green-700 text-white text-xs font-semibold hover:bg-green-800 disabled:opacity-60"
            >
              {approveMutation.isPending
                ? 'Reserving...'
                : 'Approve & Reserve Budget'}
            </button>
          )}
          {(req.status === 'SUBMITTED' || req.status === 'UNDER_REVIEW') && (
            <>
              <button
                type="button"
                disabled={decisionMutation.isPending}
                onClick={() => decisionMutation.mutate('waitlist')}
                className="min-h-[44px] px-4 rounded-md bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
              >
                Waitlist
              </button>
              <button
                type="button"
                disabled={decisionMutation.isPending}
                onClick={() => decisionMutation.mutate('reject')}
                className="min-h-[44px] px-4 rounded-md bg-red-700 text-white text-xs font-semibold hover:bg-red-800"
              >
                Reject
              </button>
            </>
          )}
          {(req.status === 'APPROVED' ||
            req.status === 'UNDER_REVIEW' ||
            req.status === 'SUBMITTED' ||
            req.status === 'WAITLISTED') && (
            <button
              type="button"
              disabled={decisionMutation.isPending}
              onClick={() => decisionMutation.mutate('cancel')}
              className="min-h-[44px] px-4 rounded-md border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel & Release Funds
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
