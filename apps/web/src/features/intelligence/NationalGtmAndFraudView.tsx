import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { apiFetch } from '../../lib/api';
import { DataClassificationBadge } from './DataClassificationBadge';

interface ProgramTargetRow {
  id: string;
  stateName: string;
  targetYear: number;
  targetWorkshops: number;
  targetDealerHubs: number;
  classification: string;
}

interface ReadinessGate {
  criterion: string;
  target: string;
  observed: string;
  status: 'PASS' | 'FAIL' | 'INSUFFICIENT_EVIDENCE';
}

interface FraudCase {
  id: string;
  caseNumber: string;
  ruleId: string;
  severity: string;
  status: string;
  summary: string;
  createdAt: string;
  decisions: Array<{
    id: string;
    decision: string;
    reasonCode: string;
    notes: string | null;
    createdAt: string;
  }>;
}

export function NationalGtmAndFraudView() {
  const queryClient = useQueryClient();
  const [activeCaseId, setActiveCaseId] = useState<string>('');
  const [decision, setDecision] = useState<
    'UNDER_REVIEW' | 'EVIDENCE_REQUIRED' | 'RESOLVED' | 'DISMISSED'
  >('RESOLVED');
  const [reasonCode, setReasonCode] = useState('INDEPENDENT_AUDIT_VERIFIED');
  const [notes, setNotes] = useState('');

  const targetsQuery = useQuery<{ targets: ProgramTargetRow[] }>({
    queryKey: ['intelligence', 'program-targets'],
    queryFn: () => apiFetch('/program-targets'),
  });

  const gatesQuery = useQuery<{
    policyNote: string;
    gates: ReadinessGate[];
  }>({
    queryKey: ['intelligence', 'expansion-readiness'],
    queryFn: () => apiFetch('/expansion-readiness'),
  });

  const fraudQuery = useQuery<{ data: FraudCase[] }>({
    queryKey: ['intelligence', 'fraud-cases'],
    queryFn: () => apiFetch('/fraud/cases'),
  });

  const reviewMutation = useMutation({
    mutationFn: (caseId: string) =>
      apiFetch(`/fraud/cases/${caseId}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision, notes: notes.trim() || 'Reviewed' }),
      }),
    onSuccess: () => {
      setNotes('');
      setActiveCaseId('');
      queryClient.invalidateQueries({ queryKey: ['intelligence', 'fraud-cases'] });
      queryClient.invalidateQueries({ queryKey: ['intelligence', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['intelligence', 'expansion-readiness'] });
    },
  });

  if (targetsQuery.isLoading || gatesQuery.isLoading || fraudQuery.isLoading) {
    return <LoadingState label="Loading GTM targets and fraud queue..." />;
  }
  if (targetsQuery.isError) {
    return <ErrorState message={(targetsQuery.error as Error).message} />;
  }

  const targets = targetsQuery.data?.targets ?? [];
  const gates = gatesQuery.data?.gates ?? [];
  const cases = fraudQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      {/* Expansion Readiness Gates */}
      <div className="bg-white p-4 rounded-lg border border-gray-200 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-brand-charcoal">
            National Expansion Readiness Stage-Gates (5 Evaluation Gates)
          </h3>
          <p className="text-xs text-gray-500">{gatesQuery.data?.policyNote}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {gates.map((g) => (
            <div
              key={g.criterion}
              className={`p-3 rounded-md border text-xs ${
                g.status === 'PASS'
                  ? 'bg-emerald-50/40 border-emerald-200'
                  : g.status === 'FAIL'
                    ? 'bg-red-50/40 border-red-200'
                    : 'bg-amber-50/40 border-amber-200'
              }`}
            >
              <div className="flex items-center justify-between font-semibold text-brand-charcoal">
                <span>{g.criterion}</span>
                <span
                  className={
                    g.status === 'PASS'
                      ? 'text-emerald-700'
                      : g.status === 'FAIL'
                        ? 'text-red-700'
                        : 'text-amber-700'
                  }
                >
                  {g.status}
                </span>
              </div>
              <p className="text-gray-600 mt-1">
                Target: {g.target} · Observed: {g.observed}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* State GTM Targets */}
      <div className="bg-white p-4 rounded-lg border border-gray-200">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-brand-charcoal">
            Year 3 National GTM Targets (25,000 Workshops / 500 Hubs)
          </h3>
          <DataClassificationBadge classification="PLANNING_TARGET" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="py-2 pr-3">State</th>
                <th className="py-2 pr-3">Target Year</th>
                <th className="py-2 pr-3">Target Workshops</th>
                <th className="py-2">Target Dealer Hubs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {targets.map((t) => (
                <tr key={t.id}>
                  <td className="py-2 pr-3 font-medium text-brand-charcoal">
                    {t.stateName}
                  </td>
                  <td className="py-2 pr-3">Year {t.targetYear}</td>
                  <td className="py-2 pr-3">{t.targetWorkshops.toLocaleString()}</td>
                  <td className="py-2">{t.targetDealerHubs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fraud Control Center */}
      <div className="bg-white p-4 rounded-lg border border-gray-200 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-brand-charcoal">
              Fraud Control Center &amp; Independent Review Queue
            </h3>
            <p className="text-xs text-gray-500">
              Explainable rule-based anomalies. Manual review decisions are audit-logged.
            </p>
          </div>
          <span className="text-xs font-medium text-gray-600">
            {cases.length} case(s) in scope
          </span>
        </div>

        <div className="space-y-3">
          {cases.map((c) => (
            <div
              key={c.id}
              className="border border-gray-200 rounded-md p-3 text-xs space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-brand-charcoal">
                  {c.caseNumber} · <span className="text-brand-orange">{c.ruleId}</span> ·{' '}
                  <span className="uppercase">{c.severity}</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-800 font-medium">
                  {c.status}
                </span>
              </div>
              <p className="text-gray-700">{c.summary}</p>
              {c.decisions.length > 0 && (
                <div className="bg-gray-50 p-2 rounded text-[11px] text-gray-600">
                  Latest decision: <strong>{c.decisions[0].decision}</strong> (
                  {c.decisions[0].reasonCode})
                  {c.decisions[0].notes ? ` — ${c.decisions[0].notes}` : ''}
                </div>
              )}

              {activeCaseId === c.id ? (
                <div className="pt-2 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={decision}
                    onChange={(e) =>
                      setDecision(
                        e.target.value as
                          | 'UNDER_REVIEW'
                          | 'EVIDENCE_REQUIRED'
                          | 'RESOLVED'
                          | 'DISMISSED',
                      )
                    }
                    className="border border-gray-300 rounded px-2 py-1"
                  >
                    <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                    <option value="EVIDENCE_REQUIRED">EVIDENCE_REQUIRED</option>
                    <option value="RESOLVED">RESOLVED</option>
                    <option value="DISMISSED">DISMISSED</option>
                  </select>
                  <input
                    type="text"
                    value={reasonCode}
                    onChange={(e) => setReasonCode(e.target.value)}
                    placeholder="Reason code"
                    className="border border-gray-300 rounded px-2 py-1"
                  />
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Review notes"
                    className="border border-gray-300 rounded px-2 py-1"
                  />
                  <div className="sm:col-span-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => reviewMutation.mutate(c.id)}
                      disabled={reviewMutation.isPending}
                      className="px-3 py-1.5 bg-brand-orange text-white rounded font-semibold"
                    >
                      {reviewMutation.isPending ? 'Submitting...' : 'Submit Review'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveCaseId('')}
                      className="px-3 py-1.5 border border-gray-300 rounded"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveCaseId(c.id)}
                  className="text-brand-orange font-semibold hover:underline"
                >
                  Review / Update Case
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
