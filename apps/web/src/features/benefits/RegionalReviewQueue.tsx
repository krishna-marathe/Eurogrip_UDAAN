import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { formatInrFromPaise } from '@udaan/shared';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PermissionDeniedState,
} from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';

interface ReviewQueueRow {
  id: string;
  status: string;
  requestedTotalPaise: number;
  createdAt: string;
  workshop: {
    id: string;
    name: string;
    category: string;
    stockingType: string;
    influenceId: string | null;
  };
  catalogItem: { name: string; sku: string };
  needAssessments: Array<{
    computedScore: number;
    priorityBand: string;
  }>;
}

export function RegionalReviewQueue() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [bandFilter, setBandFilter] = useState('');

  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (statusFilter) params.set('status', statusFilter);
  if (bandFilter) params.set('priorityBand', bandFilter);
  params.set('pageSize', '50');

  const requestsQuery = useQuery({
    queryKey: ['benefit-requests', 'regional', search, statusFilter, bandFilter],
    queryFn: () =>
      apiFetch<{ data: ReviewQueueRow[]; meta: { total: number } }>(
        `/benefit-requests?${params.toString()}`,
      ),
  });

  const budgetsQuery = useQuery({
    queryKey: ['budgets', 'regional'],
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          allocatedPaise: number;
          reservedPaise: number;
          availablePaise: number;
          region: { name: string };
        }>;
      }>('/budgets'),
  });

  const budget = budgetsQuery.data?.data[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-brand-charcoal">
            Support Request Review Queue
          </h2>
          <p className="text-xs text-gray-500">
            Ordered deterministically by Needs-to-Value score and request age
          </p>
        </div>
        {budget && (
          <div className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-right">
            <p className="text-[11px] text-gray-500">
              {budget.region.name} Available Budget
            </p>
            <p className="text-base font-bold text-brand-orange">
              {formatInrFromPaise(budget.availablePaise)}{' '}
              <span className="text-xs font-normal text-gray-500">
                / {formatInrFromPaise(budget.allocatedPaise)}
              </span>
            </p>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <input
          type="search"
          aria-label="Search requests"
          placeholder="Search workshop, ID, or item..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
        />
        <select
          aria-label="Filter by request status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
        >
          <option value="">All Statuses</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="UNDER_REVIEW">Under Review</option>
          <option value="APPROVED">Approved</option>
          <option value="WAITLISTED">Waitlisted</option>
          <option value="REJECTED">Rejected</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <select
          aria-label="Filter by priority band"
          value={bandFilter}
          onChange={(e) => setBandFilter(e.target.value)}
          className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
        >
          <option value="">All Priority Bands</option>
          <option value="HIGH">HIGH (80–100)</option>
          <option value="STANDARD">STANDARD (60–79.9)</option>
          <option value="LOW">LOW (&lt;60)</option>
        </select>
      </div>

      {requestsQuery.isLoading && (
        <LoadingState label="Loading regional review queue..." />
      )}
      {requestsQuery.isError &&
        (requestsQuery.error instanceof ApiError &&
        requestsQuery.error.status === 403 ? (
          <PermissionDeniedState />
        ) : (
          <ErrorState
            message={(requestsQuery.error as Error).message}
            onRetry={() => requestsQuery.refetch()}
          />
        ))}
      {requestsQuery.data && requestsQuery.data.data.length === 0 && (
        <EmptyState
          title="No matching support requests"
          description="No requests match your current filters in this region."
        />
      )}
      {requestsQuery.data && requestsQuery.data.data.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs text-gray-600 uppercase">
                <th className="py-3 px-4">Workshop</th>
                <th className="py-3 px-4">Equipment</th>
                <th className="py-3 px-4">N2V Score</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {requestsQuery.data.data.map((req) => {
                const latest = req.needAssessments[0];
                return (
                  <tr key={req.id} className="hover:bg-gray-50">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-brand-charcoal">
                        {req.workshop.name}
                      </div>
                      <div className="text-xs text-gray-500">
                        {req.workshop.stockingType} ·{' '}
                        {req.workshop.category.replace(/_/g, ' ')}
                      </div>
                    </td>
                    <td className="py-3 px-4">{req.catalogItem.name}</td>
                    <td className="py-3 px-4 font-semibold">
                      {latest
                        ? `${latest.computedScore}/100 (${latest.priorityBand})`
                        : 'Unscored'}
                    </td>
                    <td className="py-3 px-4 font-medium">
                      {formatInrFromPaise(req.requestedTotalPaise)}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      {req.status}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        to={`/regional/requests/${req.id}`}
                        className="inline-flex items-center min-h-[36px] px-3 rounded border border-gray-300 text-xs font-semibold hover:border-brand-orange hover:text-brand-orange"
                      >
                        Inspect
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
