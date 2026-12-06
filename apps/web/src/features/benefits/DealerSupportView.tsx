import { useQuery } from '@tanstack/react-query';
import { formatInrFromPaise } from '@udaan/shared';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { apiFetch } from '../../lib/api';

interface DealerRequestRow {
  id: string;
  status: string;
  requestedTotalPaise: number;
  reason: string;
  workshop: { name: string; influenceId: string | null; stockingType: string };
  catalogItem: { name: string; sku: string };
  needAssessments: Array<{ computedScore: number; priorityBand: string }>;
}

export function DealerSupportView() {
  const requestsQuery = useQuery({
    queryKey: ['benefit-requests', 'dealer'],
    queryFn: () =>
      apiFetch<{ data: DealerRequestRow[] }>('/benefit-requests?pageSize=50'),
  });

  if (requestsQuery.isLoading) {
    return <LoadingState label="Loading cluster support requests..." />;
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
      <div>
        <h2 className="text-lg font-bold text-brand-charcoal">
          Cluster Equipment Support Requests
        </h2>
        <p className="text-xs text-gray-500">
          Read-only visibility for your cluster · Physical equipment handover
          unlocks in Phase 4
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No support requests in your cluster"
          description="Verified mechanics in your hub can submit requests from their Growth Passport."
        />
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs text-gray-600 uppercase">
                <th className="py-3 px-4">Workshop</th>
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Planning Value</th>
                <th className="py-3 px-4">N2V Score</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-brand-charcoal">
                      {r.workshop.name}
                    </div>
                    <div className="text-xs text-gray-500">
                      {r.workshop.influenceId ?? 'Pending'} ·{' '}
                      {r.workshop.stockingType}
                    </div>
                  </td>
                  <td className="py-3 px-4">{r.catalogItem.name}</td>
                  <td className="py-3 px-4 font-medium">
                    {formatInrFromPaise(r.requestedTotalPaise)}
                  </td>
                  <td className="py-3 px-4">
                    {r.needAssessments[0]
                      ? `${r.needAssessments[0].computedScore}/100 (${r.needAssessments[0].priorityBand})`
                      : 'Pending'}
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold">
                    {r.status === 'APPROVED'
                      ? 'APPROVED (Awaiting Procurement)'
                      : r.status}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
