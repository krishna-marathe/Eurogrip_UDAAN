import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { ErrorState, LoadingState } from '../../components/StateViews';
import { PublicLayout } from '../../layouts/RoleLayouts';
import { apiFetch } from '../../lib/api';

interface PublicIdentityResponse {
  workshopDisplayName: string;
  influenceId: string | null;
  city: string;
  verifiedWorkshop: boolean;
  recognitionLevel: string;
  issuedAt: string;
  expiresAt: string | null;
  disclaimer: string;
}

export function PublicIdentityPage() {
  const { token = '' } = useParams();

  const query = useQuery<PublicIdentityResponse>({
    queryKey: ['public-identity', token],
    queryFn: () => apiFetch(`/public/identity/${token}`),
    enabled: Boolean(token),
  });

  return (
    <PublicLayout>
      <div className="max-w-lg mx-auto px-4 py-10">
        {query.isLoading ? (
          <LoadingState label="Verifying public workshop identity..." />
        ) : query.isError ? (
          <ErrorState message={(query.error as Error).message} />
        ) : query.data ? (
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
              <ShieldCheck className="w-5 h-5" />
              <span>
                {query.data.verifiedWorkshop
                  ? 'Verified Udaan Workshop Identity'
                  : 'Workshop Verification Pending'}
              </span>
            </div>
            <div>
              <h1 className="text-xl font-bold text-brand-charcoal">
                {query.data.workshopDisplayName}
              </h1>
              <p className="font-mono text-sm text-brand-orange mt-1">
                {query.data.influenceId}
              </p>
              <p className="text-xs text-gray-600 mt-1">{query.data.city}</p>
            </div>
            <div className="p-3 rounded-lg bg-gray-50 border border-gray-200 text-xs space-y-1">
              <div>
                <strong>Recognition Level:</strong> Udaan{' '}
                {query.data.recognitionLevel}
              </div>
              <div>
                <strong>Issued:</strong>{' '}
                {new Date(query.data.issuedAt).toLocaleDateString('en-IN')}
              </div>
              {query.data.expiresAt && (
                <div>
                  <strong>Valid Until:</strong>{' '}
                  {new Date(query.data.expiresAt).toLocaleDateString('en-IN')}
                </div>
              )}
            </div>
            <p className="text-[11px] text-gray-500 border-t border-gray-100 pt-3">
              {query.data.disclaimer}
            </p>
          </div>
        ) : null}
      </div>
    </PublicLayout>
  );
}
