import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, Printer, RefreshCw, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../app/AuthContext';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { apiFetch } from '../../lib/api';
import {
  OfflineDraftRecord,
  deleteOfflineDraft,
  listOfflineDrafts,
  saveOfflineDraft,
  updateDraftSyncState,
} from '../../lib/offlineDrafts';

type ObsState = 'OBSERVED' | 'NOT_OBSERVED' | 'UNCERTAIN';

interface TyreHealthCheck {
  id: string;
  vehicleCategory: string;
  tyrePosition: string;
  tyreSize: string | null;
  pressurePsi: number | null;
  outcome: string;
  notes: string | null;
  recordedAt: string;
  observations: Array<{ aspect: string; state: ObsState }>;
}

const ASPECTS = [
  'VISIBLE_DAMAGE',
  'TREAD_WEAR',
  'UNEVEN_WEAR',
  'VALVE_CONDITION',
];

export function TyreHealthView({ workshopId }: { workshopId: string }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [vehicleCategory, setVehicleCategory] = useState('SCOOTER');
  const [tyrePosition, setTyrePosition] = useState('REAR');
  const [tyreSize, setTyreSize] = useState('90/100-10');
  const [pressurePsi, setPressurePsi] = useState('32');
  const [outcome, setOutcome] = useState('FURTHER_ASSESSMENT_REQUIRED');
  const [notes, setNotes] = useState('');
  const [obsStates, setObsStates] = useState<Record<string, ObsState>>({
    VISIBLE_DAMAGE: 'NOT_OBSERVED',
    TREAD_WEAR: 'OBSERVED',
    UNEVEN_WEAR: 'UNCERTAIN',
    VALVE_CONDITION: 'NOT_OBSERVED',
  });
  const [drafts, setDrafts] = useState<OfflineDraftRecord[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  const refreshDrafts = async () => {
    if (!user) return;
    const all = await listOfflineDrafts(user.id, workshopId);
    setDrafts(all.filter((d) => d.draftType === 'TYRE_HEALTH'));
  };

  useEffect(() => {
    refreshDrafts();
  }, [user?.id, workshopId]);

  const checksQuery = useQuery<{ checks: TyreHealthCheck[] }>({
    queryKey: ['tyre-health', workshopId],
    queryFn: () => apiFetch(`/tyre-health/checks?workshopId=${workshopId}`),
  });

  const createMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      apiFetch('/tyre-health/checks', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      setNotes('');
      setStatusMsg(t('common.synced'));
      queryClient.invalidateQueries({ queryKey: ['tyre-health', workshopId] });
    },
  });

  const buildPayload = () => ({
    workshopId,
    vehicleCategory,
    tyrePosition,
    tyreSize: tyreSize || undefined,
    pressurePsi: pressurePsi ? Number(pressurePsi) : undefined,
    outcome,
    notes: notes || undefined,
    observations: ASPECTS.map((aspect) => ({
      aspect,
      state: obsStates[aspect] ?? 'NOT_OBSERVED',
    })),
  });

  const handleSubmit = async () => {
    setStatusMsg('');
    const payload = buildPayload();
    if (!navigator.onLine) {
      if (!user) return;
      await saveOfflineDraft({
        userId: user.id,
        workshopId,
        draftType: 'TYRE_HEALTH',
        payload,
        syncState: 'DRAFT_SAVED',
      });
      await refreshDrafts();
      setStatusMsg(t('common.draftSaved'));
      return;
    }
    await createMutation.mutateAsync({
      ...payload,
      clientOperationId: `online-${crypto.randomUUID()}`,
    });
  };

  const handleSyncDrafts = async () => {
    for (const d of drafts) {
      try {
        await updateDraftSyncState(d.id, 'PENDING_SYNC');
        await createMutation.mutateAsync({
          ...d.payload,
          clientOperationId: d.clientOperationId,
        });
        await deleteOfflineDraft(d.id);
      } catch (err) {
        await updateDraftSyncState(
          d.id,
          'SYNC_FAILED',
          (err as Error).message,
        );
      }
    }
    await refreshDrafts();
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-brand-orange" />
            <h1 className="text-lg font-bold text-brand-charcoal">
              {t('tyreHealth.title')}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-gray-300 rounded hover:bg-gray-50 print:hidden"
          >
            <Printer className="w-3.5 h-3.5" />
            {t('tyreHealth.printSummary')}
          </button>
        </div>
        <p className="text-xs text-gray-600">{t('tyreHealth.subtitle')}</p>
      </div>

      {/* Observation Form */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-3">
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block text-gray-600 mb-1">Vehicle Category</label>
            <select
              value={vehicleCategory}
              onChange={(e) => setVehicleCategory(e.target.value)}
              className="w-full border border-gray-300 rounded px-2 py-2"
            >
              <option value="SCOOTER">Scooter</option>
              <option value="COMMUTER_MOTORCYCLE">Commuter Motorcycle</option>
              <option value="SPORTS_MOTORCYCLE">Sports Motorcycle</option>
            </select>
          </div>
          <div>
            <label className="block text-gray-600 mb-1">Tyre Position</label>
            <select
              value={tyrePosition}
              onChange={(e) => setTyrePosition(e.target.value)}
              className="w-full border border-gray-300 rounded px-2 py-2"
            >
              <option value="FRONT">Front</option>
              <option value="REAR">Rear</option>
            </select>
          </div>
          <div>
            <label className="block text-gray-600 mb-1">Tyre Size (Optional)</label>
            <input
              type="text"
              value={tyreSize}
              onChange={(e) => setTyreSize(e.target.value)}
              className="w-full border border-gray-300 rounded px-2 py-2"
            />
          </div>
          <div>
            <label className="block text-gray-600 mb-1">Pressure PSI (Optional)</label>
            <input
              type="number"
              value={pressurePsi}
              onChange={(e) => setPressurePsi(e.target.value)}
              className="w-full border border-gray-300 rounded px-2 py-2"
            />
          </div>
        </div>

        <div className="space-y-2 text-xs">
          <p className="font-semibold text-brand-charcoal">
            Inspection Aspects (Unchecked ≠ Safe)
          </p>
          {ASPECTS.map((aspect) => (
            <div
              key={aspect}
              className="flex flex-wrap items-center justify-between gap-2 p-2 rounded bg-gray-50 border border-gray-200"
            >
              <span className="font-medium text-brand-charcoal">
                {aspect.replace(/_/g, ' ')}
              </span>
              <select
                aria-label={aspect}
                value={obsStates[aspect]}
                onChange={(e) =>
                  setObsStates((p) => ({
                    ...p,
                    [aspect]: e.target.value as ObsState,
                  }))
                }
                className="border border-gray-300 rounded px-2 py-1 bg-white"
              >
                <option value="OBSERVED">Observed</option>
                <option value="NOT_OBSERVED">Not Observed</option>
                <option value="UNCERTAIN">Uncertain</option>
              </select>
            </div>
          ))}
        </div>

        <div className="text-xs">
          <label className="block text-gray-600 mb-1">Recommended Follow-Up</label>
          <select
            value={outcome}
            onChange={(e) => setOutcome(e.target.value)}
            className="w-full border border-gray-300 rounded px-2 py-2"
          >
            <option value="NO_OBVIOUS_CONCERNS">No obvious concerns observed</option>
            <option value="FURTHER_ASSESSMENT_REQUIRED">
              Further professional assessment required
            </option>
            <option value="REPLACEMENT_DISCUSSION_RECOMMENDED">
              Replacement discussion recommended
            </option>
          </select>
        </div>

        <div className="text-xs">
          <label className="block text-gray-600 mb-1">Notes</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Neutral observation notes (no customer PII needed)"
            className="w-full border border-gray-300 rounded px-2 py-1.5"
          />
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          disabled={createMutation.isPending}
          className="min-h-[44px] w-full px-4 py-2 bg-brand-orange text-white text-xs font-semibold rounded-md hover:bg-orange-700 disabled:opacity-50"
        >
          {createMutation.isPending ? 'Saving...' : t('tyreHealth.recordCheck')}
        </button>

        {statusMsg && (
          <p className="text-xs font-medium text-emerald-700">{statusMsg}</p>
        )}
      </div>

      {/* Offline Drafts Queue */}
      {drafts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-amber-900 inline-flex items-center gap-1">
              <WifiOff className="w-4 h-4" />
              Offline Drafts ({drafts.length})
            </span>
            <button
              type="button"
              onClick={handleSyncDrafts}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-brand-charcoal text-white font-semibold"
            >
              <RefreshCw className="w-3 h-3" />
              {t('common.syncPending')}
            </button>
          </div>
          {drafts.map((d) => (
            <div key={d.id} className="bg-white p-2 rounded border border-amber-200 flex justify-between">
              <span>Tyre Health Draft ({d.syncState})</span>
              <span className="text-gray-500">{d.errorMessage || 'Ready'}</span>
            </div>
          ))}
        </div>
      )}

      {/* Recent Checks */}
      {checksQuery.isLoading ? (
        <LoadingState label={t('common.loading')} />
      ) : checksQuery.isError ? (
        <ErrorState message={(checksQuery.error as Error).message} />
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-2">
          <h2 className="text-xs font-semibold uppercase text-gray-600">
            Recent Observations ({checksQuery.data?.checks.length ?? 0})
          </h2>
          {checksQuery.data?.checks.map((c) => (
            <div
              key={c.id}
              className="p-2.5 rounded border border-gray-100 text-xs space-y-1"
            >
              <div className="flex justify-between font-semibold text-brand-charcoal">
                <span>
                  {c.vehicleCategory} · {c.tyrePosition} {c.tyreSize ?? ''}
                </span>
                <span className="text-brand-orange">{c.outcome.replace(/_/g, ' ')}</span>
              </div>
              {c.notes && <p className="text-gray-600">{c.notes}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
