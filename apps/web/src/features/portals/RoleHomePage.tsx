import { useQuery } from '@tanstack/react-query';
import { Role } from '@udaan/shared';
import { useAuth } from '../../app/AuthContext';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PermissionDeniedState,
} from '../../components/StateViews';
import {
  DesktopPortalLayout,
  MobileMechanicLayout,
} from '../../layouts/RoleLayouts';
import { apiFetch, ApiError } from '../../lib/api';

interface WorkshopSummary {
  id: string;
  influenceId: string | null;
  name: string;
  stockingType: string;
  verificationStatus: string;
  city: string;
  region: { code: string; name: string };
  cluster: { code: string; name: string };
  growthPassport: { id: string; tierLabel: string } | null;
}

export function RoleHomePage({
  portalTitle,
  isMechanic = false,
}: {
  portalTitle: string;
  isMechanic?: boolean;
}) {
  const { user } = useAuth();
  const workshopsQuery = useQuery({
    queryKey: ['workshops', 'scoped'],
    queryFn: () =>
      apiFetch<{ data: WorkshopSummary[]; meta: { total: number } }>(
        '/workshops',
      ),
  });

  const content = (
    <div className="space-y-6">
      <div className="rounded-lg border border-gray-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-brand-charcoal">
              Welcome, {user?.displayName}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Active Scopes:{' '}
              {user?.roleAssignments
                .map((r) => `${r.role} · ${r.scopeType}`)
                .join(', ')}
            </p>
          </div>
          <span className="text-xs font-medium px-2.5 py-1 rounded bg-orange-100 text-brand-orangeDark">
            Synthetic Seeded Data
          </span>
        </div>
      </div>

      <section>
        <h3 className="text-sm font-semibold text-brand-charcoal mb-3">
          Scoped Workshops Visible to Your Account
        </h3>
        {workshopsQuery.isLoading && (
          <LoadingState label="Loading scoped workshops..." />
        )}
        {workshopsQuery.isError &&
          (workshopsQuery.error instanceof ApiError &&
          workshopsQuery.error.status === 403 ? (
            <PermissionDeniedState />
          ) : (
            <ErrorState
              message={(workshopsQuery.error as Error).message}
              onRetry={() => workshopsQuery.refetch()}
            />
          ))}
        {workshopsQuery.data && workshopsQuery.data.data.length === 0 && (
          <EmptyState
            title="No workshops in your scope"
            description="No workshops are currently assigned to your role or territory."
          />
        )}
        {workshopsQuery.data && workshopsQuery.data.data.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {workshopsQuery.data.data.map((ws) => (
              <div
                key={ws.id}
                className="rounded-lg border border-gray-200 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-brand-charcoal">
                      {ws.name}
                    </h4>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {ws.city} · {ws.cluster.name} · {ws.region.name}
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-gray-100 text-brand-charcoal">
                    {ws.stockingType}
                  </span>
                </div>
                <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap gap-3 text-xs text-gray-600">
                  <span>ID: {ws.influenceId ?? 'Pending'}</span>
                  <span>Status: {ws.verificationStatus}</span>
                  <span>
                    Passport: {ws.growthPassport?.tierLabel ?? 'Not issued'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );

  const primaryRole = user?.roleAssignments[0]?.role;
  if (isMechanic || primaryRole === Role.MECHANIC) {
    return <MobileMechanicLayout>{content}</MobileMechanicLayout>;
  }

  return (
    <DesktopPortalLayout portalTitle={portalTitle}>
      {content}
    </DesktopPortalLayout>
  );
}
