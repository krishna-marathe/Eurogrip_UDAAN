import { useQuery } from '@tanstack/react-query';
import { Award, Printer } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useTranslation } from 'react-i18next';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { apiFetch } from '../../lib/api';

interface RecognitionResponse {
  workshop: {
    id: string;
    name: string;
    influenceId: string | null;
    verificationStatus: string;
    city: string;
  };
  awards: Array<{
    id: string;
    userId: string | null;
    level: string;
    status: string;
    policyVersion: string;
    issuedAt: string;
    expiresAt: string | null;
  }>;
  cards: Array<{
    id: string;
    userId: string | null;
    publicToken: string;
    displayLevel: string;
    issuedAt: string;
    expiresAt: string | null;
  }>;
  disclaimer: string;
}

export function RecognitionIdentityView({ workshopId }: { workshopId: string }) {
  const { t } = useTranslation();

  const recQuery = useQuery<RecognitionResponse>({
    queryKey: ['recognition', workshopId],
    queryFn: () => apiFetch(`/workshops/${workshopId}/recognition`),
  });

  if (recQuery.isLoading) return <LoadingState label={t('common.loading')} />;
  if (recQuery.isError)
    return (
      <ErrorState
        message={(recQuery.error as Error).message}
        onRetry={() => recQuery.refetch()}
      />
    );

  const data = recQuery.data;
  if (!data) return null;

  const primaryCard = data.cards[0];
  const publicUrl = primaryCard
    ? `${window.location.origin}/identity/${primaryCard.publicToken}`
    : '';

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-brand-orange" />
            <h2 className="text-base font-bold text-brand-charcoal">
              {t('passport.recognition')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-gray-300 rounded-md hover:bg-gray-50 print:hidden"
          >
            <Printer className="w-3.5 h-3.5" />
            {t('passport.identityCard')}
          </button>
        </div>
        <p className="text-xs text-gray-600">{data.disclaimer}</p>
      </div>

      {/* Digital Workshop Identity Card */}
      <div className="rounded-xl bg-brand-charcoal text-white p-5 border-t-4 border-brand-orange shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-block px-2 py-0.5 rounded bg-brand-orange/20 text-orange-300 text-[11px] font-semibold uppercase">
              Udaan {primaryCard?.displayLevel ?? 'PARTNER'}
            </span>
            <h3 className="text-lg font-bold">{data.workshop.name}</h3>
            <p className="font-mono text-sm text-orange-300">
              {data.workshop.influenceId ?? 'Pending ID'}
            </p>
            <p className="text-xs text-gray-300">
              {data.workshop.city} · Status: {data.workshop.verificationStatus}
            </p>
          </div>
          {primaryCard && (
            <div className="bg-white p-2 rounded-lg shrink-0">
              <QRCodeSVG value={publicUrl} size={88} />
            </div>
          )}
        </div>
        {primaryCard && (
          <div className="text-[11px] text-gray-300 flex flex-wrap items-center justify-between gap-2 border-t border-gray-700 pt-2">
            <span>
              Issued: {new Date(primaryCard.issuedAt).toLocaleDateString('en-IN')}
            </span>
            <a
              href={`/identity/${primaryCard.publicToken}`}
              target="_blank"
              rel="noreferrer"
              className="text-orange-300 underline"
            >
              Verify Public Identity Card
            </a>
          </div>
        )}
      </div>

      {/* Active & Historical Awards */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 space-y-2">
        <h4 className="text-xs font-semibold uppercase text-gray-600">
          Recognition History ({data.awards.length})
        </h4>
        {data.awards.map((a) => (
          <div
            key={a.id}
            className="flex items-center justify-between text-xs py-2 border-b border-gray-100 last:border-0"
          >
            <div>
              <span className="font-semibold text-brand-charcoal">
                Udaan {a.level}
              </span>{' '}
              <span className="text-gray-500">
                ({a.userId ? 'Individual Competency' : 'Workshop Participation'})
              </span>
            </div>
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold">
              {a.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
