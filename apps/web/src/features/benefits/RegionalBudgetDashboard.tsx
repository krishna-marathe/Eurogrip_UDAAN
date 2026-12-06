import { useQuery } from '@tanstack/react-query';
import { formatInrFromPaise } from '@udaan/shared';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { apiFetch } from '../../lib/api';

interface BudgetSummary {
  id: string;
  fiscalYear: string;
  category: string;
  allocatedPaise: number;
  reservedPaise: number;
  committedPaise: number;
  spentPaise: number;
  availablePaise: number;
  region: { id: string; code: string; name: string };
}

interface LedgerEntry {
  id: string;
  eventType: string;
  amountPaise: number;
  balanceAfterPaise: number;
  notes: string | null;
  createdAt: string;
  actor: { displayName: string };
}

export function RegionalBudgetDashboard() {
  const budgetsQuery = useQuery({
    queryKey: ['budgets', 'dashboard'],
    queryFn: () => apiFetch<{ data: BudgetSummary[] }>('/budgets'),
  });

  const primaryBudget = budgetsQuery.data?.data[0];

  const ledgerQuery = useQuery({
    queryKey: ['budgets', 'ledger', primaryBudget?.id],
    enabled: Boolean(primaryBudget?.id),
    queryFn: () =>
      apiFetch<{ data: LedgerEntry[] }>(
        `/budgets/${primaryBudget!.id}/ledger`,
      ),
  });

  if (budgetsQuery.isLoading) {
    return <LoadingState label="Loading regional budgets..." />;
  }
  if (budgetsQuery.isError) {
    return (
      <ErrorState
        message={(budgetsQuery.error as Error).message}
        onRetry={() => budgetsQuery.refetch()}
      />
    );
  }
  if (!primaryBudget) {
    return (
      <EmptyState
        title="No regional budget found"
        description="No equipment support budget is assigned to your region."
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-brand-charcoal">
          Regional Budget & Financial Ledger — {primaryBudget.region.name}
        </h2>
        <p className="text-xs text-gray-500">
          Invariant: Available = Allocated − Reserved − Committed − Spent ≥ 0 ·
          Reserved funds are not yet spent
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Allocated Budget</p>
          <p className="text-xl font-bold text-brand-charcoal mt-1">
            {formatInrFromPaise(primaryBudget.allocatedPaise)}
          </p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Reserved</p>
          <p className="text-xl font-bold text-amber-700 mt-1">
            {formatInrFromPaise(primaryBudget.reservedPaise)}
          </p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Committed</p>
          <p className="text-xl font-bold text-gray-700 mt-1">
            {formatInrFromPaise(primaryBudget.committedPaise)}
          </p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Actual Spent</p>
          <p className="text-xl font-bold text-gray-700 mt-1">
            {formatInrFromPaise(primaryBudget.spentPaise)}
          </p>
        </div>
        <div className="rounded-lg border-2 border-brand-orange bg-white p-4">
          <p className="text-xs text-gray-500">Available</p>
          <p className="text-xl font-bold text-brand-orange mt-1">
            {formatInrFromPaise(primaryBudget.availablePaise)}
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-brand-charcoal mb-3">
          Append-Only Financial Ledger
        </h3>
        {ledgerQuery.isLoading && <LoadingState label="Loading ledger..." />}
        {ledgerQuery.data && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-xs text-gray-600 uppercase">
                  <th className="py-2.5 px-3">Event</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Available After</th>
                  <th className="py-2.5 px-3">Actor</th>
                  <th className="py-2.5 px-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {ledgerQuery.data.data.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-2.5 px-3 font-semibold text-xs">
                      {entry.eventType}
                    </td>
                    <td className="py-2.5 px-3 font-medium">
                      {formatInrFromPaise(entry.amountPaise)}
                    </td>
                    <td className="py-2.5 px-3">
                      {formatInrFromPaise(entry.balanceAfterPaise)}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-gray-600">
                      {entry.actor.displayName}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-gray-500">
                      {entry.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
