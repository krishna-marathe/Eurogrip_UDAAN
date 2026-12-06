import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';

interface PoForDistributor {
  id: string;
  poNumber: string;
  status: string;
  distributorId: string;
  supplier: { name: string };
  batch: {
    id: string;
    items: Array<{
      allocationId: string;
      catalogItemId: string;
      quantity: number;
    }>;
  };
  items: Array<{
    id: string;
    catalogItemId: string;
    quantity: number;
    catalogItem: { sku: string; name: string };
  }>;
}

interface InventoryRow {
  id: string;
  locationType: string;
  locationId: string;
  onHandQuantity: number;
  reservedQuantity: number;
  catalogItem: { sku: string; name: string };
}

interface ShipmentRow {
  id: string;
  shipmentNumber: string;
  status: string;
  dealerHub: { name: string; city: string };
  items: Array<{
    id: string;
    quantity: number;
    catalogItem: { name: string };
    allocation: { id: string };
  }>;
}

export function DistributorPortal() {
  const queryClient = useQueryClient();
  const [banner, setBanner] = useState<string | null>(null);
  const [trackingRef, setTrackingRef] = useState('');

  const posQuery = useQuery({
    queryKey: ['purchase-orders', 'distributor'],
    queryFn: () => apiFetch<{ data: PoForDistributor[] }>('/purchase-orders'),
  });

  const invQuery = useQuery({
    queryKey: ['inventory'],
    queryFn: () => apiFetch<{ data: InventoryRow[] }>('/inventory'),
  });

  const shipmentsQuery = useQuery({
    queryKey: ['shipments'],
    queryFn: () => apiFetch<{ data: ShipmentRow[] }>('/shipments'),
  });

  const hubsQuery = useQuery({
    queryKey: ['dealer-hubs'],
    queryFn: () =>
      apiFetch<{ data: Array<{ id: string; name: string; city: string }> }>(
        '/dealer-hubs',
      ),
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
    queryClient.invalidateQueries({ queryKey: ['inventory'] });
    queryClient.invalidateQueries({ queryKey: ['shipments'] });
  };

  const receiveMutation = useMutation({
    mutationFn: (po: PoForDistributor) =>
      apiFetch(`/purchase-orders/${po.id}/receipts`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `grn-${po.id}-${Date.now()}` },
        body: JSON.stringify({
          lines: po.items.map((item) => ({
            purchaseOrderItemId: item.id,
            receivedQuantity: item.quantity,
            acceptedQuantity: item.quantity,
            rejectedQuantity: 0,
          })),
          notes: 'Full accepted receipt at distributor warehouse',
        }),
      }),
    onSuccess: () => {
      setBanner('Goods receipt recorded and added to Distributor Inventory.');
      refreshAll();
    },
  });

  const createShipmentMutation = useMutation({
    mutationFn: async (po: PoForDistributor) => {
      const hubId = hubsQuery.data?.data[0]?.id;
      return apiFetch('/shipments', {
        method: 'POST',
        body: JSON.stringify({
          distributorId: po.distributorId,
          dealerHubId: hubId,
          allocationIds: po.batch.items.map((i) => i.allocationId),
          trackingRef: trackingRef.trim() || `TRK-${Date.now().toString().slice(-6)}`,
        }),
      });
    },
    onSuccess: () => {
      setBanner('Dealer shipment created (READY_TO_DISPATCH).');
      refreshAll();
    },
  });

  const dispatchMutation = useMutation({
    mutationFn: (shipmentId: string) =>
      apiFetch(`/shipments/${shipmentId}/dispatch`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `disp-${shipmentId}-${Date.now()}` },
        body: JSON.stringify({}),
      }),
    onSuccess: () => {
      setBanner('Shipment dispatched! Stock moved to IN_TRANSIT.');
      refreshAll();
    },
  });

  if (posQuery.isLoading || invQuery.isLoading || shipmentsQuery.isLoading) {
    return <LoadingState label="Loading distributor logistics..." />;
  }

  const pos = posQuery.data?.data ?? [];
  const inventory = invQuery.data?.data ?? [];
  const shipments = shipmentsQuery.data?.data ?? [];
  const shippedAllocationIds = new Set(
    shipments.flatMap((s) => s.items.map((i) => i.allocation.id)),
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-brand-charcoal">
          Distributor Warehouse & Dispatch Portal
        </h2>
        <p className="text-xs text-gray-500">
          Goods receipt against confirmed POs, inventory balances, and dealer
          shipments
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

      {(receiveMutation.isError ||
        createShipmentMutation.isError ||
        dispatchMutation.isError) && (
        <ErrorState
          message={
            ((receiveMutation.error ||
              createShipmentMutation.error ||
              dispatchMutation.error) as ApiError).message
          }
        />
      )}

      {/* Incoming POs */}
      <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-brand-charcoal">
            Purchase Orders ({pos.length})
          </h3>
          <input
            type="text"
            aria-label="Tracking reference"
            placeholder="e.g. TRK-MH-2026-001"
            value={trackingRef}
            onChange={(e) => setTrackingRef(e.target.value)}
            className="min-h-[36px] rounded-md border border-gray-300 px-2.5 text-xs"
          />
        </div>
        {pos.length === 0 ? (
          <EmptyState
            title="No purchase orders"
            description="Confirmed regional purchase orders will appear here."
          />
        ) : (
          <div className="space-y-2.5">
            {pos.map((po) => (
              <div
                key={po.id}
                className="rounded-md border border-gray-200 p-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-brand-charcoal">
                    {po.poNumber} · {po.supplier.name}
                  </p>
                  <p className="text-xs text-gray-500">
                    Status: <strong>{po.status}</strong> ·{' '}
                    {po.items
                      .map((i) => `${i.catalogItem.name} × ${i.quantity}`)
                      .join(', ')}
                  </p>
                </div>
                <div className="flex gap-2">
                  {po.status === 'CONFIRMED' && (
                    <button
                      type="button"
                      disabled={receiveMutation.isPending}
                      onClick={() => receiveMutation.mutate(po)}
                      className="min-h-[40px] px-3 rounded-md bg-brand-orange text-white text-xs font-semibold hover:bg-brand-orangeDark"
                    >
                      Receive Goods
                    </button>
                  )}
                  {(po.status === 'RECEIVED' || po.status === 'RECONCILED') &&
                    po.batch.items.some(
                      (i) => !shippedAllocationIds.has(i.allocationId),
                    ) && (
                      <button
                        type="button"
                        disabled={createShipmentMutation.isPending}
                        onClick={() => createShipmentMutation.mutate(po)}
                        className="min-h-[40px] px-3 rounded-md bg-brand-charcoal text-white text-xs font-semibold hover:bg-gray-800"
                      >
                        Create Dealer Shipment
                      </button>
                    )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Shipments */}
      <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-brand-charcoal">
          Dealer Shipments ({shipments.length})
        </h3>
        {shipments.length === 0 ? (
          <p className="text-xs text-gray-500">No shipments created yet.</p>
        ) : (
          <div className="space-y-2.5">
            {shipments.map((s) => (
              <div
                key={s.id}
                className="rounded-md border border-gray-200 p-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-semibold text-brand-charcoal">
                    {s.shipmentNumber} → {s.dealerHub.name} ({s.dealerHub.city})
                  </p>
                  <p className="text-xs text-gray-500">
                    Status: <strong>{s.status}</strong> ·{' '}
                    {s.items
                      .map((i) => `${i.catalogItem.name} × ${i.quantity}`)
                      .join(', ')}
                  </p>
                </div>
                {s.status === 'READY_TO_DISPATCH' && (
                  <button
                    type="button"
                    disabled={dispatchMutation.isPending}
                    onClick={() => dispatchMutation.mutate(s.id)}
                    className="min-h-[40px] px-3 rounded-md bg-brand-orange text-white text-xs font-semibold hover:bg-brand-orangeDark"
                  >
                    Dispatch Shipment
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Inventory Balances */}
      <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <h3 className="text-sm font-bold text-brand-charcoal">
          Inventory Balances
        </h3>
        {inventory.length === 0 ? (
          <p className="text-xs text-gray-500">No inventory balances yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-xs text-gray-600 uppercase">
                  <th className="py-2 px-3">Location</th>
                  <th className="py-2 px-3">Item</th>
                  <th className="py-2 px-3">On Hand</th>
                  <th className="py-2 px-3">Reserved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {inventory.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2 px-3 text-xs font-semibold">
                      {b.locationType}
                    </td>
                    <td className="py-2 px-3">{b.catalogItem.name}</td>
                    <td className="py-2 px-3 font-bold">{b.onHandQuantity}</td>
                    <td className="py-2 px-3">{b.reservedQuantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
