import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { MobileMechanicLayout } from '../../layouts/RoleLayouts';
import { apiFetch } from '../../lib/api';
import { GrowthPassportView } from '../passport/GrowthPassportView';
import { NeedsAssessmentForm } from '../passport/NeedsAssessmentForm';
import { MechanicSupportCatalog } from '../benefits/MechanicSupportCatalog';
import { MechanicRequestsView } from '../benefits/MechanicRequestsView';
import { MechanicTrackingView } from '../procurement/MechanicTrackingView';
import { MechanicReferPortal } from '../advocacy/MechanicReferPortal';
import { WorkshopListItem } from '../workshops/WorkshopListPanel';

export function MechanicPortal({
  section,
}: {
  section: 'home' | 'passport' | 'tools' | 'refer' | 'growth' | 'help';
}) {
  const { t } = useTranslation();
  const [showNeedsForm, setShowNeedsForm] = useState(false);

  const workshopsQuery = useQuery({
    queryKey: ['workshops', 'mechanic-own'],
    queryFn: () =>
      apiFetch<{ data: WorkshopListItem[] }>('/workshops?pageSize=5'),
  });

  if (workshopsQuery.isLoading) {
    return (
      <MobileMechanicLayout>
        <LoadingState label="Loading your workshop..." />
      </MobileMechanicLayout>
    );
  }

  if (workshopsQuery.isError) {
    return (
      <MobileMechanicLayout>
        <ErrorState
          message={(workshopsQuery.error as Error).message}
          onRetry={() => workshopsQuery.refetch()}
        />
      </MobileMechanicLayout>
    );
  }

  const workshop = workshopsQuery.data?.data[0];

  if (!workshop) {
    return (
      <MobileMechanicLayout>
        <EmptyState
          title="No workshop linked"
          description="Ask your assigned Dealer Hub or Field Representative to register and verify your workshop."
        />
      </MobileMechanicLayout>
    );
  }

  return (
    <MobileMechanicLayout>
      {section === 'home' && (
        <div className="space-y-4">
          <div className="rounded-lg bg-brand-charcoal text-white p-5 border-t-4 border-brand-orange">
            <p className="text-xs text-orange-300 font-semibold uppercase">
              {t('passport.influenceId')}
            </p>
            <p className="font-mono text-xl font-bold mt-1">
              {workshop.influenceId ?? t('passport.pendingId')}
            </p>
            <p className="text-sm font-medium mt-2">{workshop.name}</p>
            <p className="text-xs text-gray-300">
              {workshop.stockingType} · {workshop.verificationStatus}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Link
              to="/m/passport"
              className="min-h-[64px] rounded-lg border border-gray-200 bg-white p-4 flex flex-col justify-center hover:border-brand-orange"
            >
              <span className="text-sm font-semibold text-brand-charcoal">
                {t('nav.passport')}
              </span>
              <span className="text-xs text-gray-500">
                Profile & Milestones
              </span>
            </Link>
            <Link
              to="/m/tools"
              className="min-h-[64px] rounded-lg border border-gray-200 bg-white p-4 flex flex-col justify-center hover:border-brand-orange"
            >
              <span className="text-sm font-semibold text-brand-charcoal">
                {t('nav.tools')}
              </span>
              <span className="text-xs text-gray-500">
                Inventory & Needs
              </span>
            </Link>
          </div>
        </div>
      )}

      {(section === 'passport' || section === 'growth') && (
        <GrowthPassportView
          workshopId={workshop.id}
          onRecordNeeds={() => setShowNeedsForm(true)}
        />
      )}

      {section === 'tools' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-brand-charcoal">
              {t('benefits.catalogTitle')}
            </h2>
            <button
              type="button"
              onClick={() => setShowNeedsForm((v) => !v)}
              className="min-h-[44px] px-3 rounded-md border border-gray-300 bg-white text-brand-charcoal text-xs font-semibold"
            >
              {showNeedsForm ? 'Back to Catalog' : `+ ${t('passport.recordNeeds')}`}
            </button>
          </div>
          {showNeedsForm ? (
            <NeedsAssessmentForm
              workshopId={workshop.id}
              onSuccess={() => setShowNeedsForm(false)}
            />
          ) : (
            <>
              <MechanicTrackingView workshopId={workshop.id} />
              <MechanicSupportCatalog workshopId={workshop.id} />
              <MechanicRequestsView />
            </>
          )}
        </div>
      )}

      {section === 'refer' && <MechanicReferPortal workshopId={workshop.id} />}

      {section === 'help' && (
        <div className="rounded-lg border border-gray-200 bg-white p-5 space-y-3 text-sm">
          <h2 className="text-base font-bold text-brand-charcoal">
            Workshop Support & Brand-Neutral Tyre Care Guide
          </h2>
          <p className="text-xs text-gray-600">
            Eurogrip Udaan provides functional workshop support independent of
            tyre sales. Never recommend unsafe tyre replacements.
          </p>
          <ul className="list-disc pl-5 text-xs text-gray-700 space-y-1">
            <li>Check cold tyre inflation pressure (PSI) accurately.</li>
            <li>Inspect tread depth indicators evenly across the crown.</li>
            <li>Use proper rim protectors and tyre levers to avoid bead damage.</li>
          </ul>
        </div>
      )}
    </MobileMechanicLayout>
  );
}
