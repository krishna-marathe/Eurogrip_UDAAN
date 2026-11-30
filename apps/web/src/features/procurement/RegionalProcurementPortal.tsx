import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatInrFromPaise } from '@udaan/shared';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';

interface QueueAllocation {
  id: string;
  quantity: number;
  approvedTotalPaise: number;
  approvedAt: string;
  workshop: {
    name: string;
    influenceId: string | null;
    stockingType: string;
    dealerHub: { name: string } | null;
  };
  catalogItem: { sku: string; name: string };
}

interface BatchRow {
  id: string;
  batchCode: string;
  status: string;
  totalQuantity: number;
  totalAmountPaise: number;
  items: Array<{ id: string; catalogItem: { sku: string; name: string } }>;
  purchaseOrders: Array<{ id: string; poNumber: string; status: string }>;
}

interface PurchaseOrderRow {
  id: string;
  poNumber: string;
  status: string;
  totalAmountPaise: number;
  supplier: { name: string };
  distributor: { name: string };
  invoice: { invoiceNumber: string; amountPaise: number } | null;
}

export function RegionalProcurementPortal() {
  const queryClient = useQueryClient();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [distributorId, setDistributorId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('INV-DEMO-2026-001');
  const [banner, setBanner] = useState<string | null>(null);

  const queueQuery = useQuery({
    queryKey: ['procurement', 'queue'],
    queryFn: () =>
      apiFetch<{ data: QueueAllocation[] }>('/procurement/queue'),
  });

  const batchesQuery = useQuery({
    queryKey: ['procurement', 'batches'],
    queryFn: () => apiFetch<{ data: BatchRow[] }>('/procurement/batches'),
  });

  const posQuery = useQuery({
    queryKey: ['purchase-orders'],
    queryFn: () => apiFetch<{ data: PurchaseOrderRow[] }>('/purchase-orders'),
  });

  const suppliersQuery = useQuery({
    queryKey: ['suppliers'],
    queryFn: () =>
      apiFetch<{ data: Array<{ id: string; code: string; name: string }> }>(
        '/suppliers',
      ),
  });

  const distributorsQuery = useQuery({
    queryKey: ['distributors'],
    queryFn: () =>
      apiFetch<{ data: Array<{ id: string; code: string; name: string }> }>(
        '/distributors',
      ),
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['procurement'] });
    queryClient.invalidateQueries({ queryKey: ['purchase-orders'] });
    queryClient.invalidateQueries({ queryKey: ['budgets'] });
  };

  const createBatchMutation = useMutation({
    mutationFn: () =>
      apiFetch('/procurement/batches', {
        method: 'POST',
        headers: { 'Idempotency-Key': `batch-${Date.now()}` },
        body: JSON.stringify({ allocationIds: selectedIds }),
      }),
    onSuccess: () => {
      setSelectedIds([]);
      setBanner('Consolidated procurement batch created.');
      refreshAll();
    },
  });

  const createPoMutation = useMutation({
    mutationFn: () =>
      apiFetch('/purchase-orders', {
        method: 'POST',
        body: JSON.stringify({
          batchId: selectedBatchId,
          supplierId,
          distributorId,
        }),
      }),
    onSuccess: () => {
      setSelectedBatchId('');
      setBanner('Simulated supplier Purchase Order created (DRAFT).');
      refreshAll();
    },
  });

  const confirmPoMutation = useMutation({
    mutationFn: (poId: string) =>
      apiFetch(`/purchase-orders/${poId}/confirm`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `confirm-po-${poId}-${Date.now()}` },
        body: JSON.stringify({}),
      }),
    onSuccess: () => {
      setBanner(
        'Purchase Order confirmed! Budget transferred RESERVED -> COMMITTED.',
      );
      refreshAll();
    },
  });

  const reconcileMutation = useMutation({
    mutationFn: ({ poId, amountPaise }: { poId: string; amountPaise: number }) =>
      apiFetch(`/purchase-orders/${poId}/reconcile`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `reconcile-${poId}-${Date.now()}` },
        body: JSON.stringify({
          invoiceNumber,
          amountPaise,
          notes: 'Synthetic demo invoice reconciled',
        }),
      }),
    onSuccess: () => {
      setBanner(
        'Synthetic supplier invoice reconciled! Budget transferred COMMITTED -> SPENT.',
      );
      refreshAll();
    },
  });

  if (queueQuery.isLoading || batchesQuery.isLoading || posQuery.isLoading) {
    return <LoadingState label="Loading regional procurement..." />;
  }

  const queue = queueQuery.data?.data ?? [];
  const batches = batchesQuery.data?.data ?? [];
  const pos = posQuery.data?.data ?? [];
  const draftBatches = batches.filter((b) => b.status === 'DRAFT');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-brand-charcoal">
          Regional Procurement & Purchase Orders (Demo)
        </h2>
        <p className="text-xs text-gray-500">
          Consolidated batching, simulated supplier POs, and invoice
          reconciliation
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

      {(createBatchMutation.isError ||
        createPoMutation.isError ||
        confirmPoMutation.isError ||
        reconcileMutation.isError) && (
        <ErrorState
          message={
            ((createBatchMutation.error ||
              createPoMutation.error ||
              confirmPoMutation.error ||
              reconcileMutation.error) as ApiError).message
          }
        />
      )}

      {/* 1. Procurement Queue */}
      <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-brand-charcoal">
            Approved Allocations Awaiting Procurement ({queue.length})
          </h3>
          <button
            type="button"
            disabled={selectedIds.length === 0 || createBatchMutation.isPending}
            onClick={() => createBatchMutation.mutate()}
            className="min-h-[44px] px-4 rounded-md bg-brand-orange text-white text-xs font-semibold hover:bg-brand-orangeDark disabled:opacity-50"
          >
            Create Consolidated Batch ({selectedIds.length})
          </button>
        </div>

        {queue.length === 0 ? (
          <EmptyState
            title="Procurement queue is empty"
            description="Approved regional benefit allocations awaiting batching will appear here."
          />
        ) : (
          <div className="space-y-2">
            {queue.map((al) => {
              const checked = selectedIds.includes(al.id);
              return (
                <label
                  key={al.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-gray-200 p-3 cursor-pointer hover:bg-gray-50"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked
                            ? [...prev, al.id]
                            : prev.filter((x) => x !== al.id),
                        )
                      }
                      className="h-4 w-4 accent-brand-orange"
                    />
                    <div>
                      <p className="text-sm font-semibold text-brand-charcoal">
                        {al.workshop.name} — {al.catalogItem.name}
                      </p>
                      <p className="text-xs text-gray-500">
                        {al.workshop.influenceId} · Qty {al.quantity} · Hub:{' '}
                        {al.workshop.dealerHub?.name ?? '—'}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-brand-charcoal">
                    {formatInrFromPaise(al.approvedTotalPaise)}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Create PO from Draft Batch */}
      {draftBatches.length > 0 && (
        <section className="rounded-lg border border-orange-200 bg-orange-50/40 p-5 space-y-3">
          <h3 className="text-sm font-bold text-brand-charcoal">
            Create Simulated Supplier Purchase Order
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              aria-label="Select batch"
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
            >
              <option value="">Select DRAFT Batch...</option>
              {draftBatches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batchCode} ({formatInrFromPaise(b.totalAmountPaise)})
                </option>
              ))}
            </select>
            <select
              aria-label="Select supplier"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
            >
              <option value="">Select Synthetic Supplier...</option>
              {(suppliersQuery.data?.data ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Select distributor"
              value={distributorId}
              onChange={(e) => setDistributorId(e.target.value)}
              className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
            >
              <option value="">Select Distributor...</option>
              {(distributorsQuery.data?.data ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={
              !selectedBatchId ||
              !supplierId ||
              !distributorId ||
              createPoMutation.isPending
            }
            onClick={() => createPoMutation.mutate()}
            className="min-h-[44px] px-4 rounded-md bg-brand-charcoal text-white text-xs font-semibold hover:bg-gray-800 disabled:opacity-50"
          >
            Create Draft Purchase Order
          </button>
        </section>
      )}

      {/* 3. Purchase Orders & Invoice Reconciliation */}
      <section className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-brand-charcoal">
            Simulated Purchase Orders ({pos.length})
          </h3>
          <input
            type="text"
            aria-label="Demo invoice number"
            value={invoiceNumber}
            onChange={(e) => setInvoiceNumber(e.target.value)}
            placeholder="Synthetic Invoice #"
            className="min-h-[36px] rounded-md border border-gray-300 px-2.5 text-xs"
          />
        </div>

        {pos.length === 0 ? (
          <p className="text-xs text-gray-500">No purchase orders yet.</p>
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
                    Distributor: {po.distributor.name} ·{' '}
                    {formatInrFromPaise(po.totalAmountPaise)} · Status:{' '}
                    <strong>{po.status}</strong>
                  </p>
                </div>
                <div className="flex gap-2">
                  {po.status === 'DRAFT' && (
                    <button
                      type="button"
                      disabled={confirmPoMutation.isPending}
                      onClick={() => confirmPoMutation.mutate(po.id)}
                      className="min-h-[40px] px-3 rounded-md bg-brand-orange text-white text-xs font-semibold hover:bg-brand-orangeDark"
                    >
                      Confirm PO (Commit)
                    </button>
                  )}
                  {po.status === 'RECEIVED' && (
                    <button
                      type="button"
                      disabled={reconcileMutation.isPending}
                      onClick={() =>
                        reconcileMutation.mutate({
                          poId: po.id,
                          amountPaise: po.totalAmountPaise,
                        })
                      }
                      className="min-h-[40px] px-3 rounded-md bg-green-700 text-white text-xs font-semibold hover:bg-green-800"
                    >
                      Reconcile Invoice (Spend)
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
