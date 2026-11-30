import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { calculateN2VScore, formatInrFromPaise } from '@udaan/shared';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';

interface RequestQueueItem {
  id: string;
  status: string;
  requestedTotalPaise: number;
  reason: string;
  expectedUtilization: string;
  expectedBenefit: string;
  createdAt: string;
  workshop: {
    id: string;
    name: string;
    influenceId: string | null;
    stockingType: string;
    cluster: { name: string };
  };
  catalogItem: { name: string; sku: string };
  needAssessments: Array<{
    computedScore: number;
    priorityBand: string;
  }>;
}

export function FieldAssessmentQueue() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [need, setNeed] = useState(5);
  const [utilization, setUtilization] = useState(5);
  const [businessImpact, setBusinessImpact] = useState(4);
  const [costEffectiveness, setCostEffectiveness] = useState(4);
  const [priorHistory, setPriorHistory] = useState(3);
  const [rationale, setRationale] = useState('');
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const queueQuery = useQuery({
    queryKey: ['benefit-requests', 'field-queue'],
    queryFn: () =>
      apiFetch<{ data: RequestQueueItem[] }>('/benefit-requests?pageSize=50'),
  });

  const reviewMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{
        assessment: { computedScore: number; priorityBand: string };
      }>(`/benefit-requests/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          need,
          utilization,
          businessImpact,
          costEffectiveness,
          priorHistory,
          rationale,
        }),
      }),
    onSuccess: (res) => {
      setSavedBanner(
        `N2V assessment saved! Server-computed score: ${res.assessment.computedScore}/100 (${res.assessment.priorityBand})`,
      );
      setSelectedId(null);
      setRationale('');
      queryClient.invalidateQueries({ queryKey: ['benefit-requests'] });
    },
  });

  const preview = calculateN2VScore({
    need,
    utilization,
    businessImpact,
    costEffectiveness,
    priorHistory,
  });

  if (queueQuery.isLoading) {
    return <LoadingState label="Loading support assessment queue..." />;
  }
  if (queueQuery.isError) {
    return (
      <ErrorState
        message={(queueQuery.error as Error).message}
        onRetry={() => queueQuery.refetch()}
      />
    );
  }

  const actionable = (queueQuery.data?.data ?? []).filter(
    (r) => r.status === 'SUBMITTED' || r.status === 'UNDER_REVIEW',
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-brand-charcoal">
          Needs-to-Value (N2V) Assessment Queue
        </h2>
        <p className="text-xs text-gray-500">
          5-factor rubric (1–5) · Sales volume and brand exclusivity are never
          used as scoring factors
        </p>
      </div>

      {savedBanner && (
        <div
          role="status"
          className="rounded-md border border-green-200 bg-green-50 p-3 text-xs font-medium text-green-900"
        >
          {savedBanner}
        </div>
      )}

      {selectedId && (
        <div className="rounded-lg border-2 border-brand-orange bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-brand-charcoal">
                5-Factor N2V Scoring Form
              </h3>
              <p className="text-xs text-gray-500">
                Rubric: 1 = minimal evidence, 3 = moderate/neutral, 5 = high
                verified need/impact
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-500">Preview Score</p>
              <p className="text-lg font-bold text-brand-orange">
                {preview.score}/100 ({preview.tier})
              </p>
            </div>
          </div>

          {reviewMutation.isError && (
            <ErrorState
              message={
                reviewMutation.error instanceof ApiError
                  ? reviewMutation.error.message
                  : 'Assessment submission failed'
              }
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            {[
              { id: 'n2v-need', label: 'Need (35%)', val: need, set: setNeed },
              {
                id: 'n2v-util',
                label: 'Utilization (25%)',
                val: utilization,
                set: setUtilization,
              },
              {
                id: 'n2v-impact',
                label: 'Impact (20%)',
                val: businessImpact,
                set: setBusinessImpact,
              },
              {
                id: 'n2v-cost',
                label: 'Cost Eff. (15%)',
                val: costEffectiveness,
                set: setCostEffectiveness,
              },
              {
                id: 'n2v-hist',
                label: 'Prior Hist. (5%)',
                val: priorHistory,
                set: setPriorHistory,
              },
            ].map((f) => (
              <div key={f.id}>
                <label
                  htmlFor={f.id}
                  className="block text-xs font-medium text-brand-charcoal"
                >
                  {f.label}
                </label>
                <select
                  id={f.id}
                  value={f.val}
                  onChange={(e) => f.set(Number(e.target.value))}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-2 text-sm bg-white"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div>
            <label
              htmlFor="n2v-rationale"
              className="block text-xs font-medium text-brand-charcoal"
            >
              Assessment Evidence & Rationale
            </label>
            <input
              id="n2v-rationale"
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="Document physical inspection evidence and expected utilization..."
              className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={reviewMutation.isPending || rationale.trim().length < 3}
              onClick={() => reviewMutation.mutate(selectedId)}
              className="min-h-[44px] px-4 rounded-md bg-brand-orange text-white text-xs font-semibold hover:bg-brand-orangeDark disabled:opacity-60"
            >
              {reviewMutation.isPending
                ? 'Saving...'
                : 'Submit N2V Assessment'}
            </button>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="min-h-[44px] px-4 rounded-md border border-gray-300 text-xs font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {actionable.length === 0 ? (
        <EmptyState
          title="No pending support assessments"
          description="Submitted equipment support requests in your territory will appear here."
        />
      ) : (
        <div className="space-y-3">
          {actionable.map((req) => (
            <div
              key={req.id}
              className="rounded-lg border border-gray-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-brand-charcoal">
                    {req.workshop.name}
                  </span>
                  <span className="text-[11px] font-mono text-gray-500">
                    {req.workshop.influenceId ?? 'Unverified'}
                  </span>
                </div>
                <p className="text-xs text-gray-600 mt-0.5">
                  {req.catalogItem.name} ·{' '}
                  {formatInrFromPaise(req.requestedTotalPaise)} · {req.status}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">{req.reason}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSavedBanner(null);
                  setSelectedId(req.id);
                }}
                className="min-h-[44px] px-4 rounded-md bg-brand-charcoal text-white text-xs font-semibold hover:bg-gray-800"
              >
                Assess (N2V)
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
