import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';

interface DealerShipmentRow {
  id: string;
  shipmentNumber: string;
  status: string;
  items: Array<{
    id: string;
    quantity: number;
    catalogItem: { name: string };
    allocation: {
      id: string;
      status: string;
      workshop: { name: string; influenceId: string | null };
    };
  }>;
}

interface HandoverRow {
  id: string;
  status: string;
  quantity: number;
  workshop: { name: string; influenceId: string | null };
  catalogItem: { name: string };
}

export function DealerFulfilmentPortal() {
  const queryClient = useQueryClient();
  const [banner, setBanner] = useState<string | null>(null);

  const shipmentsQuery = useQuery({
    queryKey: ['shipments', 'dealer'],
    queryFn: () => apiFetch<{ data: DealerShipmentRow[] }>('/shipments'),
  });

  const handoversQuery = useQuery({
    queryKey: ['handovers', 'dealer'],
    queryFn: () => apiFetch<{ data: HandoverRow[] }>('/handovers'),
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['shipments'] });
    queryClient.invalidateQueries({ queryKey: ['handovers'] });
    queryClient.invalidateQueries({ queryKey: ['inventory'] });
  };

  const receiveMutation = useMutation({
    mutationFn: (shipmentId: string) =>
      apiFetch(`/shipments/${shipmentId}/receive`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `dlr-rec-${shipmentId}-${Date.now()}` },
        body: JSON.stringify({}),
      }),
    onSuccess: () => {
      setBanner(
        'Shipment received at Dealer Hub! Allocations are now ready for mechanic handover.',
      );
      refreshAll();
    },
  });

  const handoverMutation = useMutation({
    mutationFn: (allocationId: string) =>
      apiFetch('/handovers', {
        method: 'POST',
        body: JSON.stringify({
          allocationId,
          evidenceNotes: 'Handed over at Dealer Hub counter (Demo)',
        }),
      }),
    onSuccess: () => {
      setBanner(
        'Handover initiated! Awaiting mechanic receipt confirmation.',
      );
      refreshAll();
    },
  });

  if (shipmentsQuery.isLoading || handoversQuery.isLoading) {
    return <LoadingState label="Loading dealer shipments and handovers..." />;
  }

  const shipments = shipmentsQuery.data?.data ?? [];
  const handovers = handoversQuery.data?.data ?? [];
  const handoverAllocationIds = new Set(
    handovers.map((h) => h.workshop.name + h.catalogItem.name),
  );

  const readyAllocations = shipments
    .filter((s) => s.status === 'RECEIVED')
    .flatMap((s) => s.items)
    .filter(
      (item) =>
        item.allocation.status === 'AT_DEALER' &&
        !handoverAllocationIds.has(
          item.allocation.workshop.name + item.catalogItem.name,
        ),
    );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-brand-charcoal">
          Incoming Shipments & Equipment Handover
        </h2>
        <p className="text-xs text-gray-500">
          Confirm hub receipt and initiate mechanic handover · Mechanic must
          acknowledge receipt independently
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

      {(receiveMutation.isError || handoverMutation.isError) && (
        <ErrorState
          message={
            ((receiveMutation.error || handoverMutation.error) as ApiError)
              .message
          }
        />
      )}

      {/* Incoming Shipments */}
      <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-brand-charcoal">
          Shipments to Your Hub ({shipments.length})
        </h3>
        {shipments.length === 0 ? (
          <EmptyState
            title="No shipments assigned"
            description="Dispatched equipment shipments for your workshops will appear here."
          />
        ) : (
          <div className="space-y-2.5">
            {shipments.map((s) => (
              <div
                key={s.id}
                className="rounded-md border border-gray-200 p-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-brand-charcoal">
                    {s.shipmentNumber} · Status: {s.status}
                  </p>
                  <p className="text-xs text-gray-500">
                    {s.items
                      .map(
                        (i) =>
                          `${i.catalogItem.name} × ${i.quantity} (${i.allocation.workshop.name})`,
                      )
                      .join(', ')}
                  </p>
                </div>
                {s.status === 'IN_TRANSIT' && (
                  <button
                    type="button"
                    disabled={receiveMutation.isPending}
                    onClick={() => receiveMutation.mutate(s.id)}
                    className="min-h-[40px] px-3 rounded-md bg-brand-orange text-white text-xs font-semibold hover:bg-brand-orangeDark"
                  >
                    Confirm Hub Receipt
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Ready for Handover */}
      <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-brand-charcoal">
          Ready for Mechanic Handover ({readyAllocations.length})
        </h3>
        {readyAllocations.length === 0 ? (
          <p className="text-xs text-gray-500">
            No allocations currently awaiting handover initiation.
          </p>
        ) : (
          <div className="space-y-2.5">
            {readyAllocations.map((item) => (
              <div
                key={item.id}
                className="rounded-md border border-gray-200 p-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-brand-charcoal">
                    {item.allocation.workshop.name} — {item.catalogItem.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    {item.allocation.workshop.influenceId} · Qty {item.quantity}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={handoverMutation.isPending}
                  onClick={() => handoverMutation.mutate(item.allocation.id)}
                  className="min-h-[40px] px-3 rounded-md bg-brand-charcoal text-white text-xs font-semibold hover:bg-gray-800"
                >
                  Initiate Handover
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Handovers & Acknowledgements */}
      <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-brand-charcoal">
          Handover & Delivery Acknowledgements ({handovers.length})
        </h3>
        {handovers.length === 0 ? (
          <p className="text-xs text-gray-500">No handovers initiated yet.</p>
        ) : (
          <div className="space-y-2">
            {handovers.map((h) => (
              <div
                key={h.id}
                className="rounded-md border border-gray-100 bg-gray-50 p-3 flex items-center justify-between text-sm"
              >
                <div>
                  <span className="font-semibold text-brand-charcoal">
                    {h.workshop.name}
                  </span>{' '}
                  — {h.catalogItem.name} (×{h.quantity})
                </div>
                <span className="text-xs font-semibold text-brand-orange">
                  {h.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
