import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { VerificationStatus } from '@udaan/shared';
import {
  ErrorState,
  LoadingState,
  PermissionDeniedState,
} from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';
import { GrowthPassportView } from '../passport/GrowthPassportView';
import { NeedsAssessmentForm } from '../passport/NeedsAssessmentForm';

interface WorkshopDetail {
  id: string;
  influenceId: string | null;
  name: string;
  ownerName: string | null;
  category: string;
  stockingType: string;
  locationTier: string;
  verificationStatus: VerificationStatus;
  duplicateFlag: boolean;
  duplicateReason: string | null;
  city: string;
  addressLine: string;
  region: { name: string };
  cluster: { name: string };
  dealerHub: { name: string } | null;
  verifications: Array<{
    id: string;
    decision: VerificationStatus;
    reason: string | null;
    notes: string | null;
    createdAt: string;
    actor: { displayName: string };
  }>;
}

export function WorkshopDetailPage({
  allowVerify = false,
  allowAssess = false,
}: {
  allowVerify?: boolean;
  allowAssess?: boolean;
}) {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [activeTab, setActiveTab] = useState<'passport' | 'assess'>('passport');

  const detailQuery = useQuery({
    queryKey: ['workshop', id],
    enabled: Boolean(id),
    queryFn: () => apiFetch<{ workshop: WorkshopDetail }>(`/workshops/${id}`),
  });

  const verifyMutation = useMutation({
    mutationFn: (decision: VerificationStatus) =>
      apiFetch(`/workshops/${id}/verify`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          reason: reason.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['workshop', id] });
      queryClient.invalidateQueries({ queryKey: ['passport', id] });
      queryClient.invalidateQueries({ queryKey: ['workshops'] });
    },
  });

  if (detailQuery.isLoading) {
    return <LoadingState label="Loading workshop details..." />;
  }
  if (detailQuery.isError) {
    if (
      detailQuery.error instanceof ApiError &&
      detailQuery.error.status === 403
    ) {
      return <PermissionDeniedState />;
    }
    return (
      <ErrorState
        message={(detailQuery.error as Error).message}
        onRetry={() => detailQuery.refetch()}
      />
    );
  }

  const ws = detailQuery.data!.workshop;

  return (
    <div className="space-y-6">
      {ws.duplicateFlag && (
        <div
          role="alert"
          className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <strong>Potential Duplicate Flag:</strong>{' '}
          {ws.duplicateReason || 'Flagged for human verification review.'}
        </div>
      )}

      {/* Verification Action Panel */}
      {allowVerify && (
        <div className="rounded-lg border border-gray-200 bg-white p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-brand-charcoal">
                Workshop Verification ({ws.verificationStatus})
              </h3>
              <p className="text-xs text-gray-500">
                Verifying atomically issues a permanent Influence ID and Growth
                Passport.
              </p>
            </div>
          </div>

          {verifyMutation.isError && (
            <ErrorState
              message={
                verifyMutation.error instanceof ApiError
                  ? verifyMutation.error.message
                  : 'Verification failed'
              }
            />
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Verification notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Reason (required if Reject or Correction Required)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={verifyMutation.isPending}
              onClick={() => verifyMutation.mutate(VerificationStatus.VERIFIED)}
              className="min-h-[44px] px-4 rounded-md bg-green-700 text-white text-xs font-semibold hover:bg-green-800 disabled:opacity-60"
            >
              Verify Workshop
            </button>
            <button
              type="button"
              disabled={verifyMutation.isPending}
              onClick={() =>
                verifyMutation.mutate(VerificationStatus.CORRECTION_REQUIRED)
              }
              className="min-h-[44px] px-4 rounded-md bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-60"
            >
              Request Correction
            </button>
            <button
              type="button"
              disabled={verifyMutation.isPending}
              onClick={() => verifyMutation.mutate(VerificationStatus.REJECTED)}
              className="min-h-[44px] px-4 rounded-md bg-red-700 text-white text-xs font-semibold hover:bg-red-800 disabled:opacity-60"
            >
              Reject
            </button>
          </div>

          {ws.verifications.length > 0 && (
            <div className="pt-3 border-t border-gray-100 text-xs text-gray-600 space-y-1">
              <p className="font-semibold text-brand-charcoal">
                Verification Log:
              </p>
              {ws.verifications.map((v) => (
                <p key={v.id}>
                  {v.decision} by {v.actor.displayName} (
                  {new Date(v.createdAt).toLocaleString()})
                  {v.reason ? ` — Reason: ${v.reason}` : ''}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tabs: Growth Passport vs Needs Assessment */}
      {allowAssess && (
        <div className="flex gap-2 border-b border-gray-200 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('passport')}
            className={`min-h-[44px] px-4 rounded-md text-sm font-semibold ${
              activeTab === 'passport'
                ? 'bg-brand-charcoal text-white'
                : 'bg-white border border-gray-300 text-brand-charcoal'
            }`}
          >
            Growth Passport
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('assess')}
            className={`min-h-[44px] px-4 rounded-md text-sm font-semibold ${
              activeTab === 'assess'
                ? 'bg-brand-orange text-white'
                : 'bg-white border border-gray-300 text-brand-charcoal'
            }`}
          >
            Record Needs Assessment
          </button>
        </div>
      )}

      {activeTab === 'passport' && id && (
        <GrowthPassportView
          workshopId={id}
          onRecordNeeds={
            allowAssess ? () => setActiveTab('assess') : undefined
          }
        />
      )}

      {activeTab === 'assess' && id && allowAssess && (
        <NeedsAssessmentForm
          workshopId={id}
          onSuccess={() => setActiveTab('passport')}
        />
      )}
    </div>
  );
}
