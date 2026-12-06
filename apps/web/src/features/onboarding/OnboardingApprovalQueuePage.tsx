import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { OnboardingApplicationStatus, OnboardingTrack } from '@udaan/shared';
import { apiFetch, ApiError } from '../../lib/api';
import { EmptyState, ErrorState, LoadingState } from '../../components/StateViews';

interface QueueApplication {
  id: string;
  track: OnboardingTrack;
  status: OnboardingApplicationStatus;
  businessName: string;
  ownerName: string;
  city: string | null;
  addressLine: string | null;
  reviewNotes: string | null;
  createdAt: string;
  user: {
    id: string;
    displayName: string;
    emailNormalized: string | null;
    isTestAccount: boolean;
  };
}

export function OnboardingApprovalQueuePage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [actionErr, setActionErr] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['onboarding', 'applications'],
    queryFn: () =>
      apiFetch<{ applications: QueueApplication[] }>('/onboarding/applications'),
  });

  const reviewMutation = useMutation({
    mutationFn: ({
      id,
      decision,
    }: {
      id: string;
      decision: 'APPROVE' | 'REJECT' | 'REQUEST_CORRECTION';
    }) =>
      apiFetch(`/onboarding/applications/${id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          reviewNotes: notesById[id] || undefined,
        }),
      }),
    onSuccess: async () => {
      setActionErr(null);
      await qc.invalidateQueries({ queryKey: ['onboarding', 'applications'] });
    },
    onError: (err) => {
      setActionErr(err instanceof ApiError ? err.message : 'Review failed');
    },
  });

  if (query.isLoading) return <LoadingState label={t('common.loading')} />;
  if (query.isError) return <ErrorState message="Unable to load applications" />;

  const apps = query.data?.applications ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-brand-charcoal">
          {t('onboarding.queueTitle')}
        </h2>
      </div>

      {actionErr && <ErrorState message={actionErr} />}

      {apps.length === 0 ? (
        <EmptyState
          title={t('onboarding.noApplications')}
          description="New mechanic and dealer onboarding applications in your territory will appear here for review."
        />
      ) : (
        <div className="space-y-3">
          {apps.map((app) => (
            <div
              key={app.id}
              className="bg-white rounded-xl border border-gray-200 p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-brand-charcoal">
                    {app.businessName}
                  </h3>
                  <p className="text-xs text-gray-600">
                    {app.ownerName} · {app.user.emailNormalized} · {app.city}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-100 text-brand-orangeDark">
                  {t(`onboarding.statusLabels.${app.status}`)}
                </span>
              </div>

              {app.status === OnboardingApplicationStatus.PENDING_REVIEW && (
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <input
                    type="text"
                    placeholder={t('onboarding.reviewNotes')}
                    value={notesById[app.id] || ''}
                    onChange={(e) =>
                      setNotesById((prev) => ({
                        ...prev,
                        [app.id]: e.target.value,
                      }))
                    }
                    className="w-full min-h-[40px] rounded-md border border-gray-300 px-3 text-xs"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={reviewMutation.isPending}
                      onClick={() =>
                        reviewMutation.mutate({
                          id: app.id,
                          decision: 'APPROVE',
                        })
                      }
                      className="min-h-[40px] px-4 rounded-md bg-green-600 text-white text-xs font-semibold hover:bg-green-700"
                    >
                      {t('onboarding.approve')}
                    </button>
                    <button
                      type="button"
                      disabled={reviewMutation.isPending}
                      onClick={() =>
                        reviewMutation.mutate({
                          id: app.id,
                          decision: 'REQUEST_CORRECTION',
                        })
                      }
                      className="min-h-[40px] px-4 rounded-md border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold"
                    >
                      {t('onboarding.requestCorrection')}
                    </button>
                    <button
                      type="button"
                      disabled={reviewMutation.isPending}
                      onClick={() =>
                        reviewMutation.mutate({
                          id: app.id,
                          decision: 'REJECT',
                        })
                      }
                      className="min-h-[40px] px-4 rounded-md border border-red-300 bg-red-50 text-red-700 text-xs font-semibold"
                    >
                      {t('onboarding.reject')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
