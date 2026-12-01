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

interface PilotSummary {
  id: string;
  code: string;
  name: string;
  objective: string;
  observationMonths: number;
  indicativeBudgetPaise: number;
  classification: string;
}

interface PilotImpactResponse {
  pilot: PilotSummary;
  cells: {
    tBefore?: { tyresSold: number; workshopCount: number; exposureMonths: number };
    tAfter?: { tyresSold: number; workshopCount: number; exposureMonths: number };
    cBefore?: { tyresSold: number; workshopCount: number; exposureMonths: number };
    cAfter?: { tyresSold: number; workshopCount: number; exposureMonths: number };
  };
  impact: {
    status: 'COMPUTED' | 'INSUFFICIENT_EVIDENCE';
    rawDifference: number | null;
    treatmentDelta: number | null;
    comparisonDelta: number | null;
    normalizedDifferencePerWorkshopMonth: number | null;
    recommendationShareDiffPp: number | null;
  };
  methodologyDisclaimer: string;
}

export function PilotImpactView() {
  const queryClient = useQueryClient();
  const [selectedPilotId, setSelectedPilotId] = useState<string>('');
  const [groupType, setGroupType] = useState<'INTERVENTION' | 'COMPARISON'>('INTERVENTION');
  const [periodType, setPeriodType] = useState<'BEFORE' | 'AFTER'>('AFTER');
  const [workshopCount, setWorkshopCount] = useState(60);
  const [exposureMonths, setExposureMonths] = useState(6);
  const [tyresSold, setTyresSold] = useState(320);
  const [recOpp, setRecOpp] = useState(1000);
  const [euroRec, setEuroRec] = useState(320);
  const [source, setSource] = useState('Manual Pilot Observation');

  const pilotsQuery = useQuery<{ data: PilotSummary[] }>({
    queryKey: ['intelligence', 'pilots'],
    queryFn: () => apiFetch('/pilots'),
  });

  const activePilotId =
    selectedPilotId || pilotsQuery.data?.data?.[0]?.id || '';

  const impactQuery = useQuery<PilotImpactResponse>({
    queryKey: ['intelligence', 'pilot-impact', activePilotId],
    queryFn: () => apiFetch(`/pilots/${activePilotId}/impact`),
    enabled: Boolean(activePilotId),
  });

  const addObsMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/pilots/${activePilotId}/observations`, {
        method: 'POST',
        body: JSON.stringify({
          groupType,
          periodType,
          workshopCount: Number(workshopCount),
          exposureMonths: Number(exposureMonths),
          tyresSold: Number(tyresSold),
          recommendationOpportunities: Number(recOpp),
          eurogripRecommendations: Number(euroRec),
          source,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['intelligence', 'pilot-impact', activePilotId],
      });
    },
  });

  if (pilotsQuery.isLoading) return <LoadingState label="Loading pilot cohorts..." />;
  if (pilotsQuery.isError)
    return (
      <ErrorState
        message={(pilotsQuery.error as Error).message}
        onRetry={() => pilotsQuery.refetch()}
      />
    );

  const pilots = pilotsQuery.data?.data ?? [];
  const impact = impactQuery.data?.impact;
  const cells = impactQuery.data?.cells;
  const isComputed = impact?.status === 'COMPUTED';
  const negativeWarning =
    isComputed && impact?.rawDifference !== null && impact.rawDifference < 0;

  const chartData = cells
    ? [
        {
          period: 'Baseline (Before)',
          Intervention: cells.tBefore?.tyresSold ?? 0,
          Comparison: cells.cBefore?.tyresSold ?? 0,
        },
        {
          period: 'Endline (After)',
          Intervention: cells.tAfter?.tyresSold ?? 0,
          Comparison: cells.cAfter?.tyresSold ?? 0,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-lg border border-gray-200">
        <div>
          <h2 className="text-lg font-semibold text-brand-charcoal">
            Pilot Impact Evaluation (Difference-in-Differences)
          </h2>
          <p className="text-xs text-gray-600 mt-0.5">
            Compares Intervention vs Matched Comparison clusters before and after launch.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="pilot-select" className="text-xs font-medium text-gray-600">
            Pilot Cohort:
          </label>
          <select
            id="pilot-select"
            value={activePilotId}
            onChange={(e) => setSelectedPilotId(e.target.value)}
            className="text-sm border border-gray-300 rounded-md px-3 py-1.5 bg-white"
          >
            {pilots.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {impactQuery.isLoading ? (
        <LoadingState label="Computing Difference-in-Differences impact..." />
      ) : impactQuery.isError ? (
        <ErrorState
          message={(impactQuery.error as Error).message}
          onRetry={() => impactQuery.refetch()}
        />
      ) : impact ? (
        <>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 flex items-center justify-between gap-2">
            <span>{impactQuery.data?.methodologyDisclaimer}</span>
            <DataClassificationBadge classification="ESTIMATED_IMPACT" />
          </div>

          {!isComputed && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm text-red-800">
              <strong>Insufficient Evidence:</strong> Baseline and endline observations for both
              Intervention and Comparison cohorts are required before computing DiD impact.
            </div>
          )}

          {negativeWarning && (
            <div className="bg-red-50 border border-red-300 rounded-lg p-4 text-sm text-red-900">
              <strong>Negative Impact Warning:</strong> Net Difference-in-Differences effect is
              negative ({impact.rawDifference}). Do not scale without root-cause investigation.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-lg border border-gray-200">
              <div className="text-xs text-gray-500">Intervention Change</div>
              <div className="text-2xl font-bold text-brand-charcoal mt-1">
                {impact.treatmentDelta !== null
                  ? `${impact.treatmentDelta >= 0 ? '+' : ''}${impact.treatmentDelta}`
                  : 'N/A'}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                {cells?.tBefore?.tyresSold ?? '—'} → {cells?.tAfter?.tyresSold ?? '—'} tyres
              </div>
            </div>
            <div className="bg-white p-4 rounded-lg border border-gray-200">
              <div className="text-xs text-gray-500">Comparison Change</div>
              <div className="text-2xl font-bold text-brand-charcoal mt-1">
                {impact.comparisonDelta !== null
                  ? `${impact.comparisonDelta >= 0 ? '+' : ''}${impact.comparisonDelta}`
                  : 'N/A'}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                {cells?.cBefore?.tyresSold ?? '—'} → {cells?.cAfter?.tyresSold ?? '—'} tyres
              </div>
            </div>
            <div className="bg-white p-4 rounded-lg border border-orange-200 bg-orange-50/30">
              <div className="text-xs text-gray-600 font-medium">Net DiD Effect</div>
              <div className="text-2xl font-bold text-brand-orange mt-1">
                {impact.rawDifference !== null
                  ? `${impact.rawDifference >= 0 ? '+' : ''}${impact.rawDifference} tyres`
                  : 'Insufficient'}
              </div>
              <div className="text-xs text-gray-600 mt-1">
                Status: {impact.status}
              </div>
            </div>
            <div className="bg-white p-4 rounded-lg border border-gray-200">
              <div className="text-xs text-gray-500">Rec. Share DiD Shift</div>
              <div className="text-2xl font-bold text-brand-charcoal mt-1">
                {impact.recommendationShareDiffPp !== null
                  ? `${impact.recommendationShareDiffPp >= 0 ? '+' : ''}${impact.recommendationShareDiffPp} pp`
                  : 'N/A'}
              </div>
              <div className="text-xs text-gray-500 mt-1">
                Per-workshop/mo: {impact.normalizedDifferencePerWorkshopMonth ?? 'N/A'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-4 rounded-lg border border-gray-200">
              <h3 className="text-sm font-semibold text-brand-charcoal mb-3">
                Before vs After Cohort Comparison
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Intervention" fill="#EA580C" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Comparison" fill="#475569" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-4 rounded-lg border border-gray-200 space-y-3">
              <h3 className="text-sm font-semibold text-brand-charcoal">
                Record Pilot Observation
              </h3>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-gray-600 mb-1">Cohort Group</label>
                  <select
                    value={groupType}
                    onChange={(e) =>
                      setGroupType(e.target.value as 'INTERVENTION' | 'COMPARISON')
                    }
                    className="w-full border border-gray-300 rounded px-2 py-1.5"
                  >
                    <option value="INTERVENTION">INTERVENTION</option>
                    <option value="COMPARISON">COMPARISON</option>
                  </select>
                </div>
                <div>
                  <label className="block text-gray-600 mb-1">Period</label>
                  <select
                    value={periodType}
                    onChange={(e) => setPeriodType(e.target.value as 'BEFORE' | 'AFTER')}
                    className="w-full border border-gray-300 rounded px-2 py-1.5"
                  >
                    <option value="BEFORE">BEFORE</option>
                    <option value="AFTER">AFTER</option>
                  </select>
                </div>
                <div>
                  <label className="block text-gray-600 mb-1">Workshops</label>
                  <input
                    type="number"
                    value={workshopCount}
                    onChange={(e) => setWorkshopCount(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded px-2 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 mb-1">Exposure Months</label>
                  <input
                    type="number"
                    value={exposureMonths}
                    onChange={(e) => setExposureMonths(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded px-2 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 mb-1">Tyres Sold</label>
                  <input
                    type="number"
                    value={tyresSold}
                    onChange={(e) => setTyresSold(Number(e.target.value))}
                    className="w-full border border-gray-300 rounded px-2 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-gray-600 mb-1">Eurogrip Recs / Opps</label>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      value={euroRec}
                      onChange={(e) => setEuroRec(Number(e.target.value))}
                      className="w-1/2 border border-gray-300 rounded px-2 py-1.5"
                    />
                    <input
                      type="number"
                      value={recOpp}
                      onChange={(e) => setRecOpp(Number(e.target.value))}
                      className="w-1/2 border border-gray-300 rounded px-2 py-1.5"
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-600 mb-1">Observation Source</label>
                <input
                  type="text"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="w-full text-xs border border-gray-300 rounded px-2 py-1.5"
                />
              </div>
              <button
                type="button"
                onClick={() => addObsMutation.mutate()}
                disabled={addObsMutation.isPending}
                className="px-4 py-2 bg-brand-orange text-white text-xs font-semibold rounded-md hover:bg-orange-700 disabled:opacity-50"
              >
                {addObsMutation.isPending ? 'Saving...' : 'Save Pilot Observation'}
              </button>
              {addObsMutation.isError && (
                <p className="text-xs text-red-600">
                  {(addObsMutation.error as Error).message}
                </p>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
