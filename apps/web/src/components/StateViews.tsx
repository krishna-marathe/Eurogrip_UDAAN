import { AlertTriangle, Inbox, Loader2, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function DemoBanner() {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      className="bg-gray-100 text-gray-700 text-[11px] px-4 py-1.5 text-center border-b border-gray-200"
    >
      <span className="inline-block font-semibold text-brand-orangeDark mr-2">
        COMPETITION PREVIEW
      </span>
      <span>{t('prototypeBadge')}</span>
    </div>
  );
}

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center py-12 text-brand-slate">
      <Loader2 className="h-5 w-5 animate-spin text-brand-orange mr-2" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-lg border border-dashed border-gray-300 bg-white p-8 text-center">
      <Inbox className="h-8 w-8 text-gray-400 mx-auto mb-2" />
      <h3 className="text-sm font-semibold text-brand-charcoal">{title}</h3>
      <p className="text-sm text-gray-500 mt-1">{description}</p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-900"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
        <div className="flex-1">
          <p className="text-sm font-semibold">Something went wrong</p>
          <p className="text-sm mt-0.5">{message}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 min-h-[44px] px-3 py-1.5 rounded bg-red-700 text-white text-xs font-medium hover:bg-red-800"
            >
              Retry
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function PermissionDeniedState({
  message = 'You do not have permission to view this resource.',
}: {
  message?: string;
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-amber-300 bg-amber-50 p-6 text-amber-950 text-center"
    >
      <ShieldAlert className="h-8 w-8 text-brand-orange mx-auto mb-2" />
      <h3 className="text-base font-semibold">Access Denied</h3>
      <p className="text-sm mt-1">{message}</p>
    </div>
  );
}
