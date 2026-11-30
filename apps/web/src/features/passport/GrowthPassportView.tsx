import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { formatInrFromPaise } from '@udaan/shared';
import { CheckCircle2, Circle, Clock } from 'lucide-react';
import {
  ErrorState,
  LoadingState,
  PermissionDeniedState,
} from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';

interface PassportData {
  workshopId: string;
  workshopName: string;
  ownerName: string | null;
  category: string;
  stockingType: string;
  locationTier: string;
  verificationStatus: string;
  influenceId: string | null;
  servicesOffered: string[];
  workerCount: number;
  city: string;
  addressLine: string;
  region: { name: string };
  cluster: { name: string };
  dealerHub: { name: string; city: string } | null;
  growthPassport: {
    id: string;
    tierLabel: string;
    participationStatus: string;
    issuedAt: string;
  } | null;
  existingEquipment: Array<{
    id: string;
    condition: string;
    quantity: number;
    source: string;
    equipmentItem: { name: string; category: string };
  }>;
  requiredEquipment: Array<{
    id: string;
    condition: string;
    quantity: number;
    source: string;
    equipmentItem: { name: string; category: string };
  }>;
  assessments: Array<{
    id: string;
    assessmentType: string;
    source: string;
    priorityRequirements: string;
    expectedBenefit: string;
    observations: string | null;
    assessedAt: string;
    assessor: { displayName: string };
  }>;
  milestones: Array<{
    key: string;
    title: string;
    completed: boolean;
    futurePhase: string | null;
  }>;
  progressPercent: number;
  completedMilestones: number;
  totalActiveMilestones: number;
  certificationDisclaimer: string;
}

export function GrowthPassportView({
  workshopId,
  onRecordNeeds,
}: {
  workshopId: string;
  onRecordNeeds?: () => void;
}) {
  const { t } = useTranslation();
  const passportQuery = useQuery({
    queryKey: ['passport', workshopId],
    queryFn: () =>
      apiFetch<{ passport: PassportData }>(`/workshops/${workshopId}/passport`),
  });

  const allocationsQuery = useQuery({
    queryKey: ['allocations', workshopId],
    queryFn: () =>
      apiFetch<{
        data: Array<{
          id: string;
          approvedTotalPaise: number;
          status: string;
          approvedAt: string;
          catalogItem: { name: string; sku: string };
        }>;
      }>(`/workshops/${workshopId}/allocations`),
  });

  if (passportQuery.isLoading) {
    return <LoadingState label="Loading Growth Passport..." />;
  }
  if (passportQuery.isError) {
    if (
      passportQuery.error instanceof ApiError &&
      passportQuery.error.status === 403
    ) {
      return <PermissionDeniedState />;
    }
    return (
      <ErrorState
        message={(passportQuery.error as Error).message}
        onRetry={() => passportQuery.refetch()}
      />
    );
  }

  const p = passportQuery.data!.passport;

  return (
    <div className="space-y-5">
      {/* Passport Identity Card */}
      <div className="rounded-lg bg-brand-charcoal text-white p-5 border-t-4 border-brand-orange">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wider text-orange-300 font-semibold">
              {t('passport.title')} · {p.growthPassport?.tierLabel ?? 'Pending'}
            </p>
            <h2 className="text-xl font-bold mt-1">{p.workshopName}</h2>
            <p className="text-xs text-gray-300 mt-0.5">
              {p.ownerName || '—'} · {p.city} ({p.locationTier})
            </p>
          </div>
          <div className="text-left md:text-right">
            <p className="text-[11px] uppercase text-gray-300">
              {t('passport.influenceId')}
            </p>
            <p className="font-mono text-base font-bold text-brand-orange">
              {p.influenceId ?? t('passport.pendingId')}
            </p>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-gray-700 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-gray-400 block">{t('passport.category')}</span>
            <span className="font-medium">{p.category.replace(/_/g, ' ')}</span>
          </div>
          <div>
            <span className="text-gray-400 block">{t('passport.stocking')}</span>
            <span className="font-medium">{p.stockingType}</span>
          </div>
          <div>
            <span className="text-gray-400 block">Verification</span>
            <span className="font-medium">{p.verificationStatus}</span>
          </div>
          <div>
            <span className="text-gray-400 block">
              {t('passport.dealerHub')}
            </span>
            <span className="font-medium">{p.dealerHub?.name ?? '—'}</span>
          </div>
        </div>
      </div>

      {/* Disclaimer */}
      <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
        {p.certificationDisclaimer}
      </div>

      {/* Real-DB Development Milestones */}
      <div className="rounded-lg border border-gray-200 bg-white p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-brand-charcoal">
            {t('passport.milestones')}
          </h3>
          <span className="text-xs font-semibold text-brand-orange">
            {p.completedMilestones}/{p.totalActiveMilestones} ({p.progressPercent}
            %)
          </span>
        </div>
        <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden mb-4">
          <div
            className="h-full bg-brand-orange transition-all"
            style={{ width: `${p.progressPercent}%` }}
          />
        </div>
        <ul className="space-y-2.5">
          {p.milestones.map((m) => (
            <li
              key={m.key}
              className="flex items-center justify-between text-sm"
            >
              <div className="flex items-center gap-2">
                {m.completed ? (
                  <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0" />
                ) : m.futurePhase ? (
                  <Clock className="h-4 w-4 text-gray-400 shrink-0" />
                ) : (
                  <Circle className="h-4 w-4 text-amber-500 shrink-0" />
                )}
                <span
                  className={
                    m.futurePhase ? 'text-gray-500' : 'text-brand-charcoal'
                  }
                >
                  {m.title}
                </span>
              </div>
              {m.futurePhase && (
                <span className="text-[11px] px-2 py-0.5 rounded bg-gray-100 text-gray-600">
                  {m.futurePhase}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>

      {/* Capabilities & Equipment */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-lg border border-gray-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-brand-charcoal mb-3">
            {t('passport.existingEquipment')}
          </h3>
          {p.existingEquipment.length === 0 ? (
            <p className="text-xs text-gray-500">
              No existing equipment recorded yet.
            </p>
          ) : (
            <ul className="space-y-2 text-sm">
              {p.existingEquipment.map((eq) => (
                <li
                  key={eq.id}
                  className="flex items-center justify-between border-b border-gray-100 pb-1.5"
                >
                  <span>{eq.equipmentItem.name}</span>
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-gray-100">
                    {eq.condition} · {eq.source === 'SELF_REPORTED' ? 'Self' : 'Verified'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-gray-200 bg-white p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-brand-charcoal">
              {t('passport.requiredEquipment')}
            </h3>
            {onRecordNeeds && (
              <button
                type="button"
                onClick={onRecordNeeds}
                className="text-xs font-semibold text-brand-orange hover:underline"
              >
                + {t('passport.recordNeeds')}
              </button>
            )}
          </div>
          {p.requiredEquipment.length === 0 ? (
            <p className="text-xs text-gray-500">
              No equipment requirements recorded yet.
            </p>
          ) : (
            <ul className="space-y-2 text-sm">
              {p.requiredEquipment.map((eq) => (
                <li
                  key={eq.id}
                  className="flex items-center justify-between border-b border-gray-100 pb-1.5"
                >
                  <span>{eq.equipmentItem.name}</span>
                  <span className="text-xs font-medium px-2 py-0.5 rounded bg-orange-100 text-brand-orangeDark">
                    {eq.condition}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Approved Support Allocations (Awaiting Procurement — NOT delivered) */}
      {(allocationsQuery.data?.data.length ?? 0) > 0 && (
        <div className="rounded-lg border border-green-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-brand-charcoal mb-3">
            Approved Equipment Support
          </h3>
          <div className="space-y-2">
            {allocationsQuery.data!.data.map((al) => (
              <div
                key={al.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gray-100 bg-green-50/40 p-3 text-sm"
              >
                <div>
                  <span className="font-semibold text-brand-charcoal">
                    {al.catalogItem.name}
                  </span>
                  <p className="text-xs text-gray-500">
                    Approved Value: {formatInrFromPaise(al.approvedTotalPaise)}{' '}
                    · {new Date(al.approvedAt).toLocaleDateString()}
                  </p>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 rounded bg-amber-100 text-amber-900">
                  {al.status === 'AWAITING_PROCUREMENT'
                    ? 'Awaiting Procurement (Not Delivered)'
                    : al.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Assessment History */}
      <div className="rounded-lg border border-gray-200 bg-white p-5">
        <h3 className="text-sm font-semibold text-brand-charcoal mb-3">
          {t('passport.assessments')}
        </h3>
        {p.assessments.length === 0 ? (
          <p className="text-xs text-gray-500">
            No needs assessments recorded yet.
          </p>
        ) : (
          <div className="space-y-3">
            {p.assessments.map((a) => (
              <div
                key={a.id}
                className="rounded-md border border-gray-200 p-3 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-brand-charcoal">
                    {a.assessmentType} Assessment
                  </span>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                      a.source === 'VERIFIED_FIELD'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {a.source === 'VERIFIED_FIELD'
                      ? 'Verified Observation'
                      : 'Self-Reported'}
                  </span>
                </div>
                <p className="text-xs text-gray-600 mt-1">
                  <strong>Priority Needs:</strong> {a.priorityRequirements}
                </p>
                <p className="text-xs text-gray-600 mt-0.5">
                  <strong>Expected Benefit:</strong> {a.expectedBenefit}
                </p>
                {a.observations && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    <strong>Notes:</strong> {a.observations}
                  </p>
                )}
                <p className="text-[11px] text-gray-400 mt-1.5">
                  Recorded by {a.assessor.displayName} ·{' '}
                  {new Date(a.assessedAt).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
