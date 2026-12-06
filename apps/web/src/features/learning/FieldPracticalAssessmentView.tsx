import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { apiFetch } from '../../lib/api';

interface WorkshopRow {
  id: string;
  name: string;
  influenceId: string | null;
  verificationStatus: string;
}

export function FieldPracticalAssessmentView() {
  const queryClient = useQueryClient();
  const [selectedWorkshopId, setSelectedWorkshopId] = useState('');
  const [targetUserId, setTargetUserId] = useState('');
  const [targetLevel, setTargetLevel] = useState<'SKILLED' | 'EXPERT'>('SKILLED');
  const [outcome, setOutcome] = useState<'COMPETENT' | 'NEEDS_PRACTICE'>('COMPETENT');
  const [evidenceNotes, setEvidenceNotes] = useState('');
  const [msg, setMsg] = useState('');

  const workshopsQuery = useQuery<{ data: WorkshopRow[] }>({
    queryKey: ['field', 'workshops'],
    queryFn: () => apiFetch('/workshops?pageSize=25'),
  });

  const activeWsId =
    selectedWorkshopId ||
    workshopsQuery.data?.data?.find((w) => w.verificationStatus === 'VERIFIED')
      ?.id ||
    '';

  const recQuery = useQuery<{
    workshop: {
      members: Array<{ userId: string; displayName: string }>;
    };
  }>({
    queryKey: ['recognition', activeWsId],
    queryFn: () => apiFetch(`/workshops/${activeWsId}/recognition`),
    enabled: Boolean(activeWsId),
  });

  const activeUserId =
    targetUserId || recQuery.data?.workshop?.members?.[0]?.userId || '';

  const practicalMutation = useMutation({
    mutationFn: () =>
      apiFetch('/learning/practical-assessments', {
        method: 'POST',
        body: JSON.stringify({
          userId: activeUserId,
          workshopId: activeWsId,
          targetLevel,
          outcome,
          rubricScores: {
            pressureCheck: 5,
            treadInspection: 5,
            valveCare: 4,
            customerCommunication: 5,
          },
          evidenceNotes,
        }),
      }),
    onSuccess: () => {
      setMsg('Practical competency assessment recorded.');
      queryClient.invalidateQueries({ queryKey: ['recognition', activeWsId] });
    },
  });

  const issueMutation = useMutation({
    mutationFn: () =>
      apiFetch('/recognition/issue', {
        method: 'POST',
        body: JSON.stringify({
          workshopId: activeWsId,
          userId: activeUserId,
          level: targetLevel,
        }),
      }),
    onSuccess: () => {
      setMsg(`Issued Udaan ${targetLevel} recognition!`);
      queryClient.invalidateQueries({ queryKey: ['recognition', activeWsId] });
    },
  });

  if (workshopsQuery.isLoading)
    return <LoadingState label="Loading workshops for assessment..." />;
  if (workshopsQuery.isError)
    return <ErrorState message={(workshopsQuery.error as Error).message} />;

  const verifiedWorkshops = (workshopsQuery.data?.data ?? []).filter(
    (w) => w.verificationStatus === 'VERIFIED',
  );

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Award className="w-5 h-5 text-brand-orange" />
        <h2 className="text-lg font-bold text-brand-charcoal">
          Practical Competency Assessment &amp; Recognition Issuance
        </h2>
      </div>
      <p className="text-xs text-gray-600">
        Authorized field assessors verify hands-on tyre inspection competency
        independently of tyre sales or referral counts.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div>
          <label className="block text-gray-600 mb-1">Verified Workshop</label>
          <select
            value={activeWsId}
            onChange={(e) => {
              setSelectedWorkshopId(e.target.value);
              setTargetUserId('');
            }}
            className="w-full border border-gray-300 rounded px-2.5 py-2"
          >
            {verifiedWorkshops.map((w) => (
              <option key={w.id} value={w.id}>
                {w.influenceId} — {w.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-gray-600 mb-1">Workshop Mechanic</label>
          <select
            value={activeUserId}
            onChange={(e) => setTargetUserId(e.target.value)}
            className="w-full border border-gray-300 rounded px-2.5 py-2"
          >
            {recQuery.data?.workshop?.members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.displayName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-gray-600 mb-1">Target Recognition Level</label>
          <select
            value={targetLevel}
            onChange={(e) =>
              setTargetLevel(e.target.value as 'SKILLED' | 'EXPERT')
            }
            className="w-full border border-gray-300 rounded px-2.5 py-2"
          >
            <option value="SKILLED">Udaan Skilled</option>
            <option value="EXPERT">Udaan Expert</option>
          </select>
        </div>
        <div>
          <label className="block text-gray-600 mb-1">Competency Outcome</label>
          <select
            value={outcome}
            onChange={(e) =>
              setOutcome(e.target.value as 'COMPETENT' | 'NEEDS_PRACTICE')
            }
            className="w-full border border-gray-300 rounded px-2.5 py-2"
          >
            <option value="COMPETENT">COMPETENT</option>
            <option value="NEEDS_PRACTICE">NEEDS_PRACTICE</option>
          </select>
        </div>
      </div>

      <div className="text-xs">
        <label className="block text-gray-600 mb-1">Assessor Evidence Notes</label>
        <textarea
          rows={2}
          placeholder="Describe observed practical skills (pressure check, tread depth, valve care, neutral communication)..."
          value={evidenceNotes}
          onChange={(e) => setEvidenceNotes(e.target.value)}
          className="w-full border border-gray-300 rounded px-2.5 py-2"
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={!activeWsId || !activeUserId || practicalMutation.isPending}
          onClick={() => practicalMutation.mutate()}
          className="px-4 py-2 bg-brand-charcoal text-white text-xs font-semibold rounded-md disabled:opacity-50"
        >
          {practicalMutation.isPending
            ? 'Recording...'
            : 'Record Practical Assessment'}
        </button>
        <button
          type="button"
          disabled={!activeWsId || !activeUserId || issueMutation.isPending}
          onClick={() => issueMutation.mutate()}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-brand-orange text-white text-xs font-semibold rounded-md disabled:opacity-50"
        >
          <CheckCircle2 className="w-4 h-4" />
          {issueMutation.isPending
            ? 'Evaluating...'
            : `Issue Udaan ${targetLevel} Recognition`}
        </button>
      </div>

      {msg && <p className="text-xs font-semibold text-emerald-700">{msg}</p>}
      {(practicalMutation.isError || issueMutation.isError) && (
        <p className="text-xs font-semibold text-red-600">
          {((practicalMutation.error || issueMutation.error) as Error).message}
        </p>
      )}
    </div>
  );
}
