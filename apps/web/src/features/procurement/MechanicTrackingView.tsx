import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { EquipmentCondition } from '@udaan/shared';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';

interface DeliveryTimelineItem {
  id: string;
  status: string;
  quantity: number;
  catalogItem: { name: string; sku: string };
  shipmentItem: {
    shipment: {
      shipmentNumber: string;
      status: string;
      dealerHub: { name: string; city: string };
    };
  } | null;
  handover: {
    id: string;
    status: string;
    initiatedAt: string;
    acknowledgedAt: string | null;
  } | null;
  utilizationReview: {
    id: string;
    status: string;
    dueDate: string;
  } | null;
}

export function MechanicTrackingView({ workshopId }: { workshopId: string }) {
  const queryClient = useQueryClient();
  const [banner, setBanner] = useState<string | null>(null);
  const [usageFreq, setUsageFreq] = useState('Daily (10–15 vehicles)');
  const [feedback, setFeedback] = useState('');

  const deliveriesQuery = useQuery({
    queryKey: ['workshop-deliveries', workshopId],
    queryFn: () =>
      apiFetch<{ data: DeliveryTimelineItem[] }>(
        `/workshops/${workshopId}/deliveries`,
      ),
  });

  const ackMutation = useMutation({
    mutationFn: (handoverId: string) =>
      apiFetch(`/handovers/${handoverId}/acknowledge`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `ack-${handoverId}-${Date.now()}` },
        body: JSON.stringify({
          evidenceNotes: 'Confirmed received in good condition by workshop',
        }),
      }),
    onSuccess: () => {
      setBanner(
        'Equipment receipt confirmed! Your Growth Passport and equipment inventory have been updated.',
      );
      queryClient.invalidateQueries({ queryKey: ['workshop-deliveries'] });
      queryClient.invalidateQueries({ queryKey: ['passport', workshopId] });
      queryClient.invalidateQueries({ queryKey: ['allocations', workshopId] });
    },
  });

  const utilMutation = useMutation({
    mutationFn: (reviewId: string) =>
      apiFetch(`/utilization-reviews/${reviewId}/complete`, {
        method: 'POST',
        body: JSON.stringify({
          equipmentCondition: EquipmentCondition.GOOD,
          isInUse: true,
          usageFrequency: usageFreq,
          mechanicFeedback: feedback || 'Working well in daily repairs',
        }),
      }),
    onSuccess: () => {
      setBanner('Thank you! Your equipment utilization feedback is saved.');
      queryClient.invalidateQueries({ queryKey: ['workshop-deliveries'] });
    },
  });

  if (deliveriesQuery.isLoading) {
    return <LoadingState label="Loading equipment tracking..." />;
  }
  if (deliveriesQuery.isError) {
    return (
      <ErrorState
        message={(deliveriesQuery.error as Error).message}
        onRetry={() => deliveriesQuery.refetch()}
      />
    );
  }

  const deliveries = deliveriesQuery.data?.data ?? [];
  if (deliveries.length === 0) {
    return null;
  }

  return (
    <section className="space-y-3">
      <h3 className="text-sm font-bold text-brand-charcoal">
        Equipment Delivery & Tracking Timeline
      </h3>

      {banner && (
        <div
          role="status"
          className="rounded-md border border-green-200 bg-green-50 p-3 text-xs font-medium text-green-900"
        >
          {banner}
        </div>
      )}

      {(ackMutation.isError || utilMutation.isError) && (
        <ErrorState
          message={
            ((ackMutation.error || utilMutation.error) as ApiError).message
          }
        />
      )}

      <div className="space-y-3">
        {deliveries.map((d) => (
          <div
            key={d.id}
            className="rounded-lg border border-gray-200 bg-white p-4 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-brand-charcoal">
                  {d.catalogItem.name} (×{d.quantity})
                </h4>
                <p className="text-xs text-gray-500">
                  {d.shipmentItem
                    ? `Dealer Hub: ${d.shipmentItem.shipment.dealerHub.name} · Shipment ${d.shipmentItem.shipment.status}`
                    : 'Awaiting shipment from regional distributor'}
                </p>
              </div>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-orange-100 text-brand-orangeDark">
                {d.status}
              </span>
            </div>

            {d.handover?.status === 'AWAITING_ACKNOWLEDGEMENT' && (
              <div className="rounded-md bg-amber-50 border border-amber-200 p-3 space-y-2">
                <p className="text-xs font-medium text-amber-950">
                  Your dealer has initiated equipment handover. Confirm only
                  after physically receiving this tool.
                </p>
                <button
                  type="button"
                  disabled={ackMutation.isPending}
                  onClick={() => ackMutation.mutate(d.handover!.id)}
                  className="min-h-[44px] px-4 rounded-md bg-green-700 text-white text-xs font-semibold hover:bg-green-800"
                >
                  {ackMutation.isPending
                    ? 'Confirming...'
                    : 'Confirm Equipment Receipt'}
                </button>
              </div>
            )}

            {d.handover?.status === 'DELIVERED' &&
              d.utilizationReview?.status === 'PENDING' && (
                <div className="rounded-md bg-gray-50 border border-gray-200 p-3 space-y-2">
                  <p className="text-xs font-semibold text-brand-charcoal">
                    30-Day Utilization Follow-Up (Due{' '}
                    {new Date(d.utilizationReview.dueDate).toLocaleDateString()}
                    )
                  </p>
                  <input
                    type="text"
                    value={usageFreq}
                    onChange={(e) => setUsageFreq(e.target.value)}
                    placeholder="How often do you use this tool?"
                    className="w-full min-h-[40px] rounded border border-gray-300 px-2.5 text-xs bg-white"
                  />
                  <input
                    type="text"
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Optional feedback on practical benefit"
                    className="w-full min-h-[40px] rounded border border-gray-300 px-2.5 text-xs bg-white"
                  />
                  <button
                    type="button"
                    disabled={utilMutation.isPending}
                    onClick={() =>
                      utilMutation.mutate(d.utilizationReview!.id)
                    }
                    className="min-h-[40px] px-3 rounded-md bg-brand-charcoal text-white text-xs font-semibold"
                  >
                    Submit Utilization Feedback
                  </button>
                </div>
              )}

            {d.utilizationReview?.status === 'COMPLETED' && (
              <p className="text-xs text-green-800 font-medium">
                Delivered & Utilization Feedback Recorded
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
