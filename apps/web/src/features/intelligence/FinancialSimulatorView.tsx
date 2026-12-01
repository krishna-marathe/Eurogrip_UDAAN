import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { apiFetch } from '../../lib/api';
import { DataClassificationBadge } from './DataClassificationBadge';
import { formatCroresFromPaise } from './types';

interface RolloutScenario {
  yearly: Array<{
    year: number;
    workshops: number;
    activeWorkshops: number;
    incrementalTyres: number;
    contributionPaise: number;
    costPaise: number;
  }>;
  cumulativeCostPaise: number;
  cumulativeContributionPaise: number;
  netContributionPaise: number;
  cumulativeRoiPercent: number;
}

interface CalculateScenarioResponse {
  dataClassification: string;
  outputs: {
    activeWorkshops: number;
    incrementalTyres: number;
    incrementalRevenuePaise: number;
    incrementalContributionPaise: number;
    totalCostPaise: number;
    netContributionPaise: number;
    roiPercent: number;
    breakEvenTyres: number;
    breakEvenTyresPerActive: number;
  };
  affordabilityBenchmark: {
    availableBudgetPaise: number;
    affordableWorkshops: number;
  };
  threeYearRollout: {
    fullExposure: RolloutScenario;
    gradualOnboardingStress: RolloutScenario;
  };
}

export function FinancialSimulatorView({ canSave }: { canSave: boolean }) {
  const queryClient = useQueryClient();
  const [enrolledWorkshops, setEnrolledWorkshops] = useState(10000);
  const [activeParticipationRate, setActiveParticipationRate] = useState(0.7);
  const [incrementalTyresPerActive, setIncrementalTyresPerActive] = useState(10);
  const [exposureFactor, setExposureFactor] = useState(1.0);
  const [realizationPerTyreInr, setRealizationPerTyreInr] = useState(1500);
  const [contributionPerTyreInr, setContributionPerTyreInr] = useState(200);
  const [variableCostPerEnrolledInr, setVariableCostPerEnrolledInr] = useState(1100);
  const [fixedCostInr, setFixedCostInr] = useState(3000000);
  const [scenarioName, setScenarioName] = useState('Custom Feasibility Run');

  const payload = {
    enrolledWorkshops,
    activeParticipationRate,
    incrementalTyresPerActive,
    exposureFactor,
    realizationPerTyrePaise: Math.round(realizationPerTyreInr * 100),
    contributionPerTyrePaise: Math.round(contributionPerTyreInr * 100),
    variableCostPerEnrolledPaise: Math.round(variableCostPerEnrolledInr * 100),
    fixedCostPaise: Math.round(fixedCostInr * 100),
  };

  const simQuery = useQuery<CalculateScenarioResponse>({
    queryKey: ['intelligence', 'sim', payload],
    queryFn: () =>
      apiFetch('/financial-scenarios/calculate', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  });

  const savedQuery = useQuery<{
    data: Array<{
      id: string;
      name: string;
      description: string | null;
      versions: Array<{ version: number; createdAt: string }>;
    }>;
  }>({
    queryKey: ['intelligence', 'scenarios'],
    queryFn: () => apiFetch('/financial-scenarios'),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      apiFetch('/financial-scenarios', {
        method: 'POST',
        body: JSON.stringify({
          name: scenarioName,
          description: `Saved from simulator (${enrolledWorkshops} workshops)`,
          ...payload,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['intelligence', 'scenarios'] });
    },
  });

  const data = simQuery.data;

  const rolloutChartData =
    data?.threeYearRollout.fullExposure.yearly.map((y, idx) => {
      const gradual = data.threeYearRollout.gradualOnboardingStress.yearly[idx];
      return {
        name: `Year ${y.year}`,
        'Full-Exposure Net (₹ Cr)': Number(
          ((y.contributionPaise - y.costPaise) / 100 / 10_000_000).toFixed(2),
        ),
        'Gradual Stress Net (₹ Cr)': Number(
          (
            ((gradual?.contributionPaise ?? 0) - (gradual?.costPaise ?? 0)) /
            100 /
            10_000_000
          ).toFixed(2),
        ),
      };
    }) ?? [];

  return (
    <div className="space-y-6">
      <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 text-xs text-purple-900 flex flex-wrap items-center justify-between gap-2">
        <span>
          Financial Scenario Projections are sensitivity models, NOT measured operational
          revenue or audited P&amp;L.
        </span>
        <DataClassificationBadge classification="SCENARIO_PROJECTION" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white p-4 rounded-lg border border-gray-200 space-y-3">
          <h3 className="text-sm font-semibold text-brand-charcoal">
            Scenario Parameters
          </h3>
          <div className="space-y-2.5 text-xs">
            <div>
              <label className="block text-gray-600 mb-1">
                Enrolled Workshops: <strong>{enrolledWorkshops.toLocaleString()}</strong>
              </label>
              <input
                type="range"
                min={500}
                max={35000}
                step={500}
                value={enrolledWorkshops}
                onChange={(e) => setEnrolledWorkshops(Number(e.target.value))}
                className="w-full accent-brand-orange"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-gray-600 mb-1">Active Rate (0–1)</label>
                <input
                  type="number"
                  step="0.05"
                  min="0.1"
                  max="1"
                  value={activeParticipationRate}
                  onChange={(e) => setActiveParticipationRate(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded px-2 py-1.5"
                />
              </div>
              <div>
                <label className="block text-gray-600 mb-1">Exposure (0–1)</label>
                <input
                  type="number"
                  step="0.05"
                  min="0.1"
                  max="1"
                  value={exposureFactor}
                  onChange={(e) => setExposureFactor(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded px-2 py-1.5"
                />
              </div>
            </div>
            <div>
              <label className="block text-gray-600 mb-1">
                Incremental Tyres / Active Workshop / Yr
              </label>
              <input
                type="number"
                value={incrementalTyresPerActive}
                onChange={(e) => setIncrementalTyresPerActive(Number(e.target.value))}
                className="w-full border border-gray-300 rounded px-2 py-1.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-gray-600 mb-1">Realization (₹)</label>
                <input
                  type="number"
                  value={realizationPerTyreInr}
                  onChange={(e) => setRealizationPerTyreInr(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded px-2 py-1.5"
                />
              </div>
              <div>
                <label className="block text-gray-600 mb-1">Contribution (₹)</label>
                <input
                  type="number"
                  value={contributionPerTyreInr}
                  onChange={(e) => setContributionPerTyreInr(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded px-2 py-1.5"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-gray-600 mb-1">Var Cost / Ws (₹)</label>
                <input
                  type="number"
                  value={variableCostPerEnrolledInr}
                  onChange={(e) => setVariableCostPerEnrolledInr(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded px-2 py-1.5"
                />
              </div>
              <div>
                <label className="block text-gray-600 mb-1">Fixed Cost (₹)</label>
                <input
                  type="number"
                  value={fixedCostInr}
                  onChange={(e) => setFixedCostInr(Number(e.target.value))}
                  className="w-full border border-gray-300 rounded px-2 py-1.5"
                />
              </div>
            </div>
          </div>

          {canSave && (
            <div className="pt-3 border-t border-gray-100 space-y-2">
              <input
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                placeholder="Scenario name"
                className="w-full text-xs border border-gray-300 rounded px-2 py-1.5"
              />
              <button
                type="button"
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
                className="w-full px-3 py-2 bg-brand-charcoal text-white text-xs font-semibold rounded hover:bg-gray-800 disabled:opacity-50"
              >
                {saveMutation.isPending ? 'Saving...' : 'Save Scenario Version'}
              </button>
              {saveMutation.isSuccess && (
                <p className="text-xs text-emerald-700">Scenario version saved.</p>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          {simQuery.isLoading ? (
            <LoadingState label="Calculating financial scenario..." />
          ) : simQuery.isError ? (
            <ErrorState message={(simQuery.error as Error).message} />
          ) : data ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="bg-white p-3.5 rounded-lg border border-gray-200">
                  <div className="text-xs text-gray-500">Total Program Cost</div>
                  <div className="text-xl font-bold text-brand-charcoal mt-1">
                    {formatCroresFromPaise(data.outputs.totalCostPaise)}
                  </div>
                </div>
                <div className="bg-white p-3.5 rounded-lg border border-gray-200">
                  <div className="text-xs text-gray-500">Incremental Revenue</div>
                  <div className="text-xl font-bold text-brand-charcoal mt-1">
                    {formatCroresFromPaise(data.outputs.incrementalRevenuePaise)}
                  </div>
                </div>
                <div className="bg-white p-3.5 rounded-lg border border-gray-200">
                  <div className="text-xs text-gray-500">Net Contribution</div>
                  <div className="text-xl font-bold text-emerald-700 mt-1">
                    {formatCroresFromPaise(data.outputs.netContributionPaise)}
                  </div>
                </div>
                <div className="bg-white p-3.5 rounded-lg border border-gray-200">
                  <div className="text-xs text-gray-500">ROI (%)</div>
                  <div className="text-xl font-bold text-brand-orange mt-1">
                    {data.outputs.roiPercent}%
                  </div>
                </div>
                <div className="bg-white p-3.5 rounded-lg border border-gray-200">
                  <div className="text-xs text-gray-500">Break-even / Active</div>
                  <div className="text-xl font-bold text-brand-charcoal mt-1">
                    {data.outputs.breakEvenTyresPerActive} tyres
                  </div>
                </div>
                <div
                  className={`p-3.5 rounded-lg border ${
                    enrolledWorkshops <= data.affordabilityBenchmark.affordableWorkshops
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-red-50 border-red-200'
                  }`}
                >
                  <div className="text-xs text-gray-600">
                    Affordability ({formatCroresFromPaise(data.affordabilityBenchmark.availableBudgetPaise)})
                  </div>
                  <div className="text-lg font-bold text-brand-charcoal mt-1">
                    {data.affordabilityBenchmark.affordableWorkshops.toLocaleString()} max ws
                  </div>
                </div>
              </div>

              <div className="bg-white p-4 rounded-lg border border-gray-200">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-semibold text-brand-charcoal">
                    3-Year National Rollout Net Contribution: Full-Exposure vs Gradual Stress
                  </h3>
                  <span className="text-xs text-gray-600">
                    Full ROI: <strong>{data.threeYearRollout.fullExposure.cumulativeRoiPercent}%</strong>{' '}
                    | Gradual Stress ROI:{' '}
                    <strong>{data.threeYearRollout.gradualOnboardingStress.cumulativeRoiPercent}%</strong>
                  </span>
                </div>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={rolloutChartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="Full-Exposure Net (₹ Cr)" fill="#EA580C" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Gradual Stress Net (₹ Cr)" fill="#0F766E" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {savedQuery.data?.data?.length ? (
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                  <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-2">
                    Saved Scenario Versions ({savedQuery.data.data.length})
                  </h4>
                  <ul className="divide-y divide-gray-100 text-xs">
                    {savedQuery.data.data.map((s) => (
                      <li key={s.id} className="py-1.5 flex justify-between">
                        <span className="font-medium text-brand-charcoal">{s.name}</span>
                        <span className="text-gray-500">
                          Latest v{s.versions[0]?.version ?? 1}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
