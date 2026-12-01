import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { useAuth } from '../../app/AuthContext';
import { apiFetch } from '../../lib/api';
import { FinancialSimulatorView } from './FinancialSimulatorView';
import { NationalGtmAndFraudView } from './NationalGtmAndFraudView';
import { PilotImpactView } from './PilotImpactView';
import { DataClassificationBadge } from './DataClassificationBadge';
import { OverviewResponse, formatInrFromPaise } from './types';

type CenterTab =
  | 'overview'
  | 'advocacy'
  | 'pilot-impact'
  | 'simulator'
  | 'gtm-fraud';

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api/v1';

export function IntelligenceDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState<CenterTab>('overview');
  const [stockingFilter, setStockingFilter] = useState<string>('');

  const queryParams = stockingFilter
    ? `?stockingType=${encodeURIComponent(stockingFilter)}`
    : '';

  const overviewQuery = useQuery<OverviewResponse>({
    queryKey: ['intelligence', 'overview', stockingFilter],
    queryFn: () => apiFetch(`/analytics/overview${queryParams}`),
  });

  const advocacyQuery = useQuery<{
    dataClassification: string;
    disclaimer: string;
    funnel: {
      created: number;
      presented: number;
      purchaseSubmitted: number;
      verified: number;
      expiredOrCancelled: number;
    };
    verifiedDealerPurchases: number;
    verifiedStockingSelfSales: number;
    reversedPurchaseCount: number;
    grossAttributedUnits: number;
    reversedUnits: number;
    netAttributedUnits: number;
  }>({
    queryKey: ['intelligence', 'advocacy', stockingFilter],
    queryFn: () => apiFetch(`/analytics/advocacy${queryParams}`),
    enabled: tab === 'overview' || tab === 'advocacy',
  });

  const handleExportCsv = (reportType: string) => {
    window.open(
      `${API_BASE}/reports/export?reportType=${encodeURIComponent(reportType)}${
        stockingFilter ? `&stockingType=${encodeURIComponent(stockingFilter)}` : ''
      }`,
      '_blank',
    );
  };

  const kpis = overviewQuery.data?.kpis;
  const advocacy = advocacyQuery.data;

  const stockingPieData = kpis
    ? [
        { name: 'Stocking', value: kpis.stockingWorkshops },
        { name: 'Non-Stocking', value: kpis.nonStockingWorkshops },
      ]
    : [];

  const budgetChartData = kpis
    ? [
        {
          name: 'Program Budget (₹)',
          Allocated: Math.round(kpis.budgetAllocatedPaise / 100),
          Reserved: Math.round(kpis.budgetReservedPaise / 100),
          Committed: Math.round(kpis.budgetCommittedPaise / 100),
          Spent: Math.round(kpis.budgetSpentPaise / 100),
        },
      ]
    : [];

  const funnelChartData = advocacy
    ? [
        { stage: 'Created', count: advocacy.funnel.created },
        { stage: 'Presented', count: advocacy.funnel.presented },
        { stage: 'Submitted', count: advocacy.funnel.purchaseSubmitted },
        { stage: 'Verified', count: advocacy.funnel.verified },
      ]
    : [];

  const tabs: Array<{ id: CenterTab; label: string }> = [
    { id: 'overview', label: 'Operational Overview' },
    { id: 'advocacy', label: 'Advocacy & Attribution' },
    { id: 'pilot-impact', label: 'Pilot Impact (DiD)' },
    { id: 'simulator', label: 'Financial Simulator' },
    { id: 'gtm-fraud', label: 'National GTM & Fraud' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-brand-charcoal">
            Eurogrip Udaan Intelligence Center
          </h1>
          <p className="text-sm text-gray-600">
            Database-backed analytics, Difference-in-Differences impact, financial
            modeling &amp; fraud governance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by stocking type"
            value={stockingFilter}
            onChange={(e) => setStockingFilter(e.target.value)}
            className="text-xs border border-gray-300 rounded-md px-2.5 py-1.5 bg-white"
          >
            <option value="">All Workshop Types</option>
            <option value="STOCKING">Stocking Workshops</option>
            <option value="NON_STOCKING">Non-Stocking Workshops</option>
          </select>
          <button
            type="button"
            onClick={() => handleExportCsv('workshops')}
            className="px-3 py-1.5 text-xs font-semibold border border-gray-300 rounded-md bg-white hover:bg-gray-50"
          >
            Export Workshops CSV
          </button>
          <button
            type="button"
            onClick={() => handleExportCsv('budgets')}
            className="px-3 py-1.5 text-xs font-semibold border border-gray-300 rounded-md bg-white hover:bg-gray-50"
          >
            Export Budgets CSV
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition ${
              tab === t.id
                ? 'bg-brand-orange text-white'
                : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <>
          {overviewQuery.isLoading ? (
            <LoadingState label="Loading intelligence overview..." />
          ) : overviewQuery.isError ? (
            <ErrorState
              message={(overviewQuery.error as Error).message}
              onRetry={() => overviewQuery.refetch()}
            />
          ) : kpis && overviewQuery.data ? (
            <div className="space-y-6">
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
                <span>
                  {overviewQuery.data.classificationNote} (Scope:{' '}
                  <strong>{overviewQuery.data.scope}</strong>)
                </span>
                <DataClassificationBadge
                  classification={overviewQuery.data.dataClassification}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                  <div className="text-xs text-gray-500">
                    Verified Workshops (In Scope)
                  </div>
                  <div className="text-2xl font-bold text-brand-charcoal mt-1">
                    {kpis.verifiedEnrolledWorkshops.value}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    Active (90d): {kpis.activeWorkshops90d.value} (
                    {kpis.activeParticipationRatePct.value ?? 'N/A'}%)
                  </div>
                </div>
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                  <div className="text-xs text-gray-500">
                    Equipment Allocations / Delivered
                  </div>
                  <div className="text-2xl font-bold text-brand-charcoal mt-1">
                    {kpis.equipmentAllocations} / {kpis.deliveredEquipment}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    Utilization: {kpis.utilizationRatePct ?? 'N/A'}%
                  </div>
                </div>
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                  <div className="text-xs text-gray-500">
                    Net Attributed Units (Not Incremental)
                  </div>
                  <div className="text-2xl font-bold text-brand-orange mt-1">
                    {kpis.netAttributedUnits}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    Referrals: {kpis.generatedReferrals} | Verified:{' '}
                    {kpis.verifiedPurchases}
                  </div>
                </div>
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                  <div className="text-xs text-gray-500">
                    Budget Allocated / Open Fraud Cases
                  </div>
                  <div className="text-2xl font-bold text-brand-charcoal mt-1">
                    {formatInrFromPaise(kpis.budgetAllocatedPaise)}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    Open Fraud Cases: <strong>{kpis.openFraudCases}</strong>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                  <h3 className="text-sm font-semibold text-brand-charcoal mb-3">
                    Workshop Composition (Stocking vs Non-Stocking)
                  </h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={stockingPieData}
                          dataKey="value"
                          nameKey="name"
                          outerRadius={80}
                          label
                        >
                          <Cell fill="#EA580C" />
                          <Cell fill="#0F766E" />
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-lg border border-gray-200">
                  <h3 className="text-sm font-semibold text-brand-charcoal mb-3">
                    Budget Allocation Lifecycle (INR)
                  </h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={budgetChartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="Allocated" fill="#334155" />
                        <Bar dataKey="Reserved" fill="#F59E0B" />
                        <Bar dataKey="Committed" fill="#EA580C" />
                        <Bar dataKey="Spent" fill="#0F766E" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          ) : null}
        </>
      )}

      {tab === 'advocacy' && (
        <>
          {advocacyQuery.isLoading ? (
            <LoadingState label="Loading advocacy funnel..." />
          ) : advocacyQuery.isError ? (
            <ErrorState message={(advocacyQuery.error as Error).message} />
          ) : advocacy ? (
            <div className="space-y-6">
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 flex items-center justify-between">
                <span>{advocacy.disclaimer}</span>
                <DataClassificationBadge
                  classification={advocacy.dataClassification}
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                  <div className="text-xs text-gray-500">Gross Attributed Units</div>
                  <div className="text-2xl font-bold text-brand-charcoal mt-1">
                    {advocacy.grossAttributedUnits}
                  </div>
                </div>
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                  <div className="text-xs text-gray-500">Reversed Units</div>
                  <div className="text-2xl font-bold text-red-600 mt-1">
                    {advocacy.reversedUnits}
                  </div>
                </div>
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                  <div className="text-xs text-gray-500">Net Attributed Units</div>
                  <div className="text-2xl font-bold text-brand-orange mt-1">
                    {advocacy.netAttributedUnits}
                  </div>
                </div>
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                  <div className="text-xs text-gray-500">
                    Dealer Referrals / Self-Sales
                  </div>
                  <div className="text-2xl font-bold text-brand-charcoal mt-1">
                    {advocacy.verifiedDealerPurchases} /{' '}
                    {advocacy.verifiedStockingSelfSales}
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-lg border border-gray-200">
                <h3 className="text-sm font-semibold text-brand-charcoal mb-3">
                  Referral-to-Purchase Conversion Funnel
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={funnelChartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="stage" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#EA580C" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          ) : null}
        </>
      )}

      {tab === 'pilot-impact' && <PilotImpactView />}
      {tab === 'simulator' && (
        <FinancialSimulatorView
          canSave={Boolean(
            user?.roleAssignments.some((r) => r.role === 'NATIONAL_ADMIN'),
          )}
        />
      )}
      {tab === 'gtm-fraud' && <NationalGtmAndFraudView />}
    </div>
  );
}
