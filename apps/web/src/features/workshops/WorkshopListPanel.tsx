import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  StockingType,
  VerificationStatus,
  WorkshopCategory,
} from '@udaan/shared';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PermissionDeniedState,
} from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';

export interface WorkshopListItem {
  id: string;
  influenceId: string | null;
  name: string;
  ownerName: string | null;
  category: WorkshopCategory;
  stockingType: StockingType;
  locationTier: string;
  verificationStatus: VerificationStatus;
  duplicateFlag: boolean;
  city: string;
  region: { id: string; code: string; name: string };
  cluster: { id: string; code: string; name: string };
  dealerHub: { id: string; code: string; name: string } | null;
  growthPassport: {
    id: string;
    tierLabel: string;
    participationStatus: string;
  } | null;
}

const STATUS_BADGE: Record<string, string> = {
  VERIFIED: 'bg-green-100 text-green-800',
  PENDING: 'bg-amber-100 text-amber-800',
  CORRECTION_REQUIRED: 'bg-orange-100 text-orange-900',
  REJECTED: 'bg-red-100 text-red-800',
};

export function WorkshopListPanel({
  detailBasePath,
  registerPath,
  title,
}: {
  detailBasePath: string;
  registerPath?: string;
  title: string;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [stockingFilter, setStockingFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const queryParams = new URLSearchParams();
  if (search.trim()) queryParams.set('search', search.trim());
  if (statusFilter) queryParams.set('verificationStatus', statusFilter);
  if (stockingFilter) queryParams.set('stockingType', stockingFilter);
  if (categoryFilter) queryParams.set('category', categoryFilter);
  queryParams.set('pageSize', '50');

  const workshopsQuery = useQuery({
    queryKey: [
      'workshops',
      search,
      statusFilter,
      stockingFilter,
      categoryFilter,
    ],
    queryFn: () =>
      apiFetch<{
        data: WorkshopListItem[];
        meta: { page: number; pageSize: number; total: number };
      }>(`/workshops?${queryParams.toString()}`),
  });

  const rows = workshopsQuery.data?.data ?? [];
  const totalCount = workshopsQuery.data?.meta.total ?? 0;
  const verifiedCount = rows.filter(
    (w) => w.verificationStatus === VerificationStatus.VERIFIED,
  ).length;
  const pendingCount = rows.filter(
    (w) => w.verificationStatus === VerificationStatus.PENDING,
  ).length;
  const nonStockingCount = rows.filter(
    (w) => w.stockingType === StockingType.NON_STOCKING,
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-brand-charcoal">{title}</h2>
          <p className="text-xs text-gray-500">
            Database-driven scoped view · Stocking and non-stocking workshops
            supported equally
          </p>
        </div>
        {registerPath && (
          <Link
            to={registerPath}
            className="min-h-[44px] inline-flex items-center px-4 rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark"
          >
            + Register Workshop
          </Link>
        )}
      </div>

      {/* Real DB-computed KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Visible Workshops</p>
          <p className="text-2xl font-bold text-brand-charcoal mt-1">
            {totalCount}
          </p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Verified (Current Page)</p>
          <p className="text-2xl font-bold text-green-700 mt-1">
            {verifiedCount}
          </p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Pending Verification</p>
          <p className="text-2xl font-bold text-amber-700 mt-1">
            {pendingCount}
          </p>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-4">
          <p className="text-xs text-gray-500">Non-Stocking</p>
          <p className="text-2xl font-bold text-brand-orange mt-1">
            {nonStockingCount}
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="rounded-lg border border-gray-200 bg-white p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <input
          type="search"
          aria-label="Search workshops"
          placeholder="Search name, owner, ID, city..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
        />
        <select
          aria-label="Filter by verification status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
        >
          <option value="">All Verification Statuses</option>
          <option value={VerificationStatus.PENDING}>Pending</option>
          <option value={VerificationStatus.VERIFIED}>Verified</option>
          <option value={VerificationStatus.CORRECTION_REQUIRED}>
            Correction Required
          </option>
          <option value={VerificationStatus.REJECTED}>Rejected</option>
        </select>
        <select
          aria-label="Filter by stocking status"
          value={stockingFilter}
          onChange={(e) => setStockingFilter(e.target.value)}
          className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
        >
          <option value="">All Stocking Types</option>
          <option value={StockingType.NON_STOCKING}>Non-Stocking</option>
          <option value={StockingType.STOCKING}>Stocking</option>
        </select>
        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
        >
          <option value="">All Categories</option>
          <option value={WorkshopCategory.ROADSIDE_PUNCTURE_SHOP}>
            Roadside Puncture Shop
          </option>
          <option value={WorkshopCategory.INDEPENDENT_TWO_WHEELER_MECHANIC}>
            Independent 2W Mechanic
          </option>
          <option value={WorkshopCategory.TYRE_RETAILER_AND_FITTER}>
            Tyre Retailer & Fitter
          </option>
          <option value={WorkshopCategory.ESTABLISHED_MULTI_MECHANIC_WORKSHOP}>
            Multi-Mechanic Workshop
          </option>
        </select>
      </div>

      {workshopsQuery.isLoading && (
        <LoadingState label="Loading scoped workshops..." />
      )}
      {workshopsQuery.isError &&
        (workshopsQuery.error instanceof ApiError &&
        workshopsQuery.error.status === 403 ? (
          <PermissionDeniedState />
        ) : (
          <ErrorState
            message={(workshopsQuery.error as Error).message}
            onRetry={() => workshopsQuery.refetch()}
          />
        ))}
      {workshopsQuery.data && rows.length === 0 && (
        <EmptyState
          title="No workshops found"
          description="Try clearing filters or register a new workshop in your territory."
        />
      )}
      {workshopsQuery.data && rows.length > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs text-gray-600 uppercase">
                <th className="py-3 px-4">Workshop</th>
                <th className="py-3 px-4">Influence ID</th>
                <th className="py-3 px-4">Stocking</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Cluster</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {rows.map((ws) => (
                <tr key={ws.id} className="hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-brand-charcoal">
                      {ws.name}
                    </div>
                    <div className="text-xs text-gray-500">
                      {ws.ownerName || '—'} · {ws.city}
                      {ws.duplicateFlag && (
                        <span className="ml-2 text-amber-700 font-semibold">
                          [Duplicate Flag]
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs">
                    {ws.influenceId ?? 'Pending'}
                  </td>
                  <td className="py-3 px-4 text-xs font-medium">
                    {ws.stockingType === StockingType.NON_STOCKING
                      ? 'Non-Stocking'
                      : 'Stocking'}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${
                        STATUS_BADGE[ws.verificationStatus] || 'bg-gray-100'
                      }`}
                    >
                      {ws.verificationStatus}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-gray-600">
                    {ws.cluster.name}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <Link
                      to={`${detailBasePath}/${ws.id}`}
                      className="inline-flex items-center min-h-[36px] px-3 rounded border border-gray-300 text-xs font-semibold text-brand-charcoal hover:border-brand-orange hover:text-brand-orange"
                    >
                      Open
                    </Link>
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
