import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Award,
  BookOpen,
  ClipboardCheck,
  LifeBuoy,
  QrCode,
  Wrench,
} from 'lucide-react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { LanguageSwitcher, MobileMechanicLayout } from '../../layouts/RoleLayouts';
import { apiFetch } from '../../lib/api';
import { GrowthPassportView } from '../passport/GrowthPassportView';
import { NeedsAssessmentForm } from '../passport/NeedsAssessmentForm';
import { MechanicSupportCatalog } from '../benefits/MechanicSupportCatalog';
import { MechanicRequestsView } from '../benefits/MechanicRequestsView';
import { MechanicTrackingView } from '../procurement/MechanicTrackingView';
import { MechanicReferPortal } from '../advocacy/MechanicReferPortal';
import { WorkshopListItem } from '../workshops/WorkshopListPanel';
import { LearningCenterView } from '../learning/LearningCenterView';
import { RecognitionIdentityView } from '../recognition/RecognitionIdentityView';
import { TyreHealthView } from '../tyre-health/TyreHealthView';
import { SupportCenterView } from '../support/SupportCenterView';
import { useAuth } from '../../app/AuthContext';

export type MechanicSection =
  | 'home'
  | 'passport'
  | 'tools'
  | 'refer'
  | 'growth'
  | 'help'
  | 'learning'
  | 'tyre-health'
  | 'assist'
  | 'profile';

export function MechanicPortal({ section }: { section: MechanicSection }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [showNeedsForm, setShowNeedsForm] = useState(false);

  const workshopsQuery = useQuery({
    queryKey: ['workshops', 'mechanic-own'],
    queryFn: () =>
      apiFetch<{ data: WorkshopListItem[] }>('/workshops?pageSize=5'),
  });

  if (workshopsQuery.isLoading) {
    return (
      <MobileMechanicLayout>
        <LoadingState label={t('common.loading')} />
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

  const quickActions = [
    {
      to: '/m/passport',
      icon: Award,
      title: t('nav.passport'),
      sub: 'Recognition & ID Card',
    },
    {
      to: '/m/tools',
      icon: Wrench,
      title: t('nav.tools'),
      sub: 'Catalog & Tracking',
    },
    {
      to: '/m/learning',
      icon: BookOpen,
      title: t('nav.learning'),
      sub: 'Modules & Quizzes',
    },
    {
      to: '/m/tyre-health',
      icon: ClipboardCheck,
      title: t('nav.tyreHealth'),
      sub: 'Neutral Observations',
    },
    {
      to: '/m/refer',
      icon: QrCode,
      title: t('nav.refer'),
      sub: 'Customer QR Link',
    },
    {
      to: '/m/assist',
      icon: LifeBuoy,
      title: t('nav.help'),
      sub: 'KB & Support Tickets',
    },
  ];

  return (
    <MobileMechanicLayout>
      {section === 'home' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-brand-charcoal text-white p-5 border-t-4 border-brand-orange shadow-sm">
            <p className="text-xs text-orange-300 font-semibold uppercase">
              {t('passport.influenceId')}
            </p>
            <p className="font-mono text-xl font-bold mt-1">
              {workshop.influenceId ?? t('passport.pendingId')}
            </p>
            <p className="text-sm font-medium mt-2">{workshop.name}</p>
            <p className="text-xs text-gray-300 mt-0.5">
              {workshop.stockingType === 'NON_STOCKING'
                ? 'Non-Stocking Workshop'
                : 'Stocking Workshop'}{' '}
              · {workshop.verificationStatus}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              return (
                <Link
                  key={qa.to}
                  to={qa.to}
                  className="min-h-[76px] rounded-lg border border-gray-200 bg-white p-3.5 flex flex-col justify-between hover:border-brand-orange transition"
                >
                  <Icon className="w-4 h-4 text-brand-orange" />
                  <div>
                    <div className="text-sm font-semibold text-brand-charcoal">
                      {qa.title}
                    </div>
                    <div className="text-[11px] text-gray-500">{qa.sub}</div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {(section === 'passport' || section === 'growth') && (
        <div className="space-y-6">
          <GrowthPassportView
            workshopId={workshop.id}
            onRecordNeeds={() => setShowNeedsForm(true)}
          />
          <RecognitionIdentityView workshopId={workshop.id} />
        </div>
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
      {section === 'learning' && <LearningCenterView workshopId={workshop.id} />}
      {section === 'tyre-health' && <TyreHealthView workshopId={workshop.id} />}
      {(section === 'help' || section === 'assist') && (
        <SupportCenterView workshopId={workshop.id} />
      )}

      {section === 'profile' && (
        <div className="space-y-5">
          <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-3">
            <h1 className="text-base font-bold text-brand-charcoal">
              {user?.displayName}
            </h1>
            <p className="text-xs text-gray-600">
              Username: <code>{user?.username}</code>
            </p>
            <div className="flex items-center justify-between pt-2 border-t border-gray-100">
              <span className="text-xs font-medium text-gray-700">
                Preferred Language
              </span>
              <LanguageSwitcher />
            </div>
          </div>
          <RecognitionIdentityView workshopId={workshop.id} />
        </div>
      )}
    </MobileMechanicLayout>
  );
}
