import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatInrFromPaise } from '@udaan/shared';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { apiFetch } from '../../lib/api';

export function NationalAdminPortal() {
  const queryClient = useQueryClient();

  const budgetsQuery = useQuery({
    queryKey: ['budgets', 'national'],
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          fiscalYear: string;
          allocatedPaise: number;
          reservedPaise: number;
          committedPaise: number;
          spentPaise: number;
          availablePaise: number;
          region: { code: string; name: string };
        }>;
      }>('/budgets'),
  });

  const catalogQuery = useQuery({
    queryKey: ['benefits', 'catalog', 'all'],
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          sku: string;
          name: string;
          category: string;
          unitPricePaise: number;
          currentVersion: number;
          isActive: boolean;
        }>;
      }>('/benefits/catalog?includeInactive=true'),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiFetch(`/benefits/catalog/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['benefits', 'catalog'] });
    },
  });

  if (budgetsQuery.isLoading || catalogQuery.isLoading) {
    return <LoadingState label="Loading national program overview..." />;
  }
  if (budgetsQuery.isError) {
    return <ErrorState message={(budgetsQuery.error as Error).message} />;
  }

  const budgets = budgetsQuery.data?.data ?? [];
  const catalog = catalogQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
        <strong>Demo Financial Boundary:</strong> Regional budgets below are
        synthetic demonstration allocations. Reserved funds represent pending
        allocations, not actual expenditure.
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-brand-charcoal">
          National Regional Budgets Overview
        </h2>
        <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs text-gray-600 uppercase">
                <th className="py-3 px-4">Region</th>
                <th className="py-3 px-4">Allocated</th>
                <th className="py-3 px-4">Reserved</th>
                <th className="py-3 px-4">Spent</th>
                <th className="py-3 px-4">Available</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {budgets.map((b) => (
                <tr key={b.id}>
                  <td className="py-3 px-4 font-semibold">{b.region.name}</td>
                  <td className="py-3 px-4">
                    {formatInrFromPaise(b.allocatedPaise)}
                  </td>
                  <td className="py-3 px-4 text-amber-700">
                    {formatInrFromPaise(b.reservedPaise)}
                  </td>
                  <td className="py-3 px-4">
                    {formatInrFromPaise(b.spentPaise)}
                  </td>
                  <td className="py-3 px-4 font-bold text-brand-orange">
                    {formatInrFromPaise(b.availablePaise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-brand-charcoal">
          Program Catalog Management (Versioned)
        </h2>
        <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs text-gray-600 uppercase">
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Planning Price</th>
                <th className="py-3 px-4">Version</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {catalog.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 px-4 font-mono text-xs">{item.sku}</td>
                  <td className="py-3 px-4 font-medium">{item.name}</td>
                  <td className="py-3 px-4">
                    {formatInrFromPaise(item.unitPricePaise)}
                  </td>
                  <td className="py-3 px-4">v{item.currentVersion}</td>
                  <td className="py-3 px-4 text-xs font-semibold">
                    {item.isActive ? 'ACTIVE' : 'INACTIVE'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      disabled={toggleActiveMutation.isPending}
                      onClick={() =>
                        toggleActiveMutation.mutate({
                          id: item.id,
                          isActive: !item.isActive,
                        })
                      }
                      className="min-h-[36px] px-3 rounded border border-gray-300 text-xs font-semibold hover:border-brand-orange"
                    >
                      {item.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
