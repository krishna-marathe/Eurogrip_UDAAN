import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { formatInrFromPaise } from '@udaan/shared';
import { useTranslation } from 'react-i18next';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/StateViews';
import { apiFetch, ApiError } from '../../lib/api';

export interface CatalogItem {
  id: string;
  sku: string;
  name: string;
  description: string;
  category: string;
  unitPricePaise: number;
  currentVersion: number;
  eligibilityNotes: string | null;
  isDemoSeed: boolean;
}

interface RecommendationItem {
  catalogItem: CatalogItem;
  linkedEquipmentId: string | null;
  matchType: string;
  observationSource: string | null;
  rationale: string;
}

const requestSchema = z.object({
  reason: z.string().min(4, 'Reason for requesting support is required'),
  expectedUtilization: z.string().min(4, 'Expected utilization is required'),
  expectedBenefit: z.string().min(4, 'Expected workshop benefit is required'),
  observations: z.string().optional(),
});

type RequestFormValues = z.infer<typeof requestSchema>;

export function MechanicSupportCatalog({
  workshopId,
  onSubmitted,
}: {
  workshopId: string;
  onSubmitted?: () => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [selectedItem, setSelectedItem] = useState<{
    item: CatalogItem;
    linkedEquipmentId?: string | null;
  } | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const recQuery = useQuery({
    queryKey: ['recommendations', workshopId],
    queryFn: () =>
      apiFetch<{ data: RecommendationItem[] }>(
        `/workshops/${workshopId}/benefit-recommendations`,
      ),
  });

  const catalogQuery = useQuery({
    queryKey: ['benefits', 'catalog'],
    queryFn: () => apiFetch<{ data: CatalogItem[] }>('/benefits/catalog'),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RequestFormValues>({
    resolver: zodResolver(requestSchema),
  });

  const submitMutation = useMutation({
    mutationFn: (values: RequestFormValues) =>
      apiFetch('/benefit-requests', {
        method: 'POST',
        body: JSON.stringify({
          workshopId,
          catalogItemId: selectedItem!.item.id,
          quantity: 1,
          linkedEquipmentId: selectedItem?.linkedEquipmentId ?? undefined,
          reason: values.reason,
          expectedUtilization: values.expectedUtilization,
          expectedBenefit: values.expectedBenefit,
          observations: values.observations || undefined,
        }),
      }),
    onSuccess: () => {
      setSuccessMsg(
        'Support request submitted! An authorized assessor will score your request.',
      );
      setSelectedItem(null);
      reset();
      queryClient.invalidateQueries({ queryKey: ['benefit-requests'] });
      onSubmitted?.();
    },
  });

  if (catalogQuery.isLoading || recQuery.isLoading) {
    return <LoadingState label="Loading functional support catalog..." />;
  }
  if (catalogQuery.isError) {
    return (
      <ErrorState
        message={(catalogQuery.error as Error).message}
        onRetry={() => catalogQuery.refetch()}
      />
    );
  }

  const catalog = catalogQuery.data?.data ?? [];
  const categories = Array.from(new Set(catalog.map((c) => c.category)));
  const filteredCatalog = catalog.filter((item) => {
    const matchesSearch =
      !search.trim() ||
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.description.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      !categoryFilter || item.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const recommendations = recQuery.data?.data ?? [];

  return (
    <div className="space-y-5">
      {successMsg && (
        <div
          role="status"
          className="rounded-md border border-green-200 bg-green-50 p-3 text-xs text-green-900 font-medium"
        >
          {successMsg}
        </div>
      )}

      {/* Selected item request form */}
      {selectedItem && (
        <form
          onSubmit={handleSubmit((vals) => submitMutation.mutate(vals))}
          className="rounded-lg border-2 border-brand-orange bg-white p-4 space-y-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-brand-orange uppercase">
                {t('benefits.requestSupport')}
              </p>
              <h3 className="text-base font-bold text-brand-charcoal">
                {selectedItem.item.name}
              </h3>
              <p className="text-xs text-gray-500">
                {t('benefits.demoValue')}:{' '}
                {formatInrFromPaise(selectedItem.item.unitPricePaise)} · Not a
                cash payout
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="min-h-[36px] px-2.5 rounded border border-gray-300 text-xs"
            >
              Close
            </button>
          </div>

          {submitMutation.isError && (
            <ErrorState
              message={
                submitMutation.error instanceof ApiError
                  ? submitMutation.error.message
                  : 'Unable to submit request'
              }
            />
          )}

          <div>
            <label
              htmlFor="req-reason"
              className="block text-xs font-medium text-brand-charcoal"
            >
              Reason for Support Request
            </label>
            <input
              id="req-reason"
              {...register('reason')}
              placeholder="e.g. Existing tool is worn/missing"
              className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
            />
            {errors.reason && (
              <p className="text-xs text-red-600 mt-1">
                {errors.reason.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="req-util"
              className="block text-xs font-medium text-brand-charcoal"
            >
              Expected Daily / Weekly Utilization
            </label>
            <input
              id="req-util"
              {...register('expectedUtilization')}
              placeholder="e.g. Used on ~15 two-wheelers per day"
              className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
            />
            {errors.expectedUtilization && (
              <p className="text-xs text-red-600 mt-1">
                {errors.expectedUtilization.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="req-benefit"
              className="block text-xs font-medium text-brand-charcoal"
            >
              Expected Practical Workshop Benefit
            </label>
            <input
              id="req-benefit"
              {...register('expectedBenefit')}
              placeholder="e.g. Faster and safer tyre mounting without rim damage"
              className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
            />
            {errors.expectedBenefit && (
              <p className="text-xs text-red-600 mt-1">
                {errors.expectedBenefit.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitMutation.isPending}
            className="w-full min-h-[44px] rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark disabled:opacity-60"
          >
            {submitMutation.isPending
              ? 'Submitting...'
              : 'Submit Support Request'}
          </button>
        </form>
      )}

      {/* Personalized Recommendations */}
      {recommendations.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-sm font-bold text-brand-charcoal">
            {t('benefits.recommended')}
          </h3>
          <div className="space-y-2.5">
            {recommendations.map((rec) => (
              <div
                key={rec.catalogItem.id}
                className="rounded-lg border border-orange-200 bg-orange-50/40 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-brand-charcoal">
                      {rec.catalogItem.name}
                    </h4>
                    <p className="text-xs text-gray-600 mt-0.5">
                      {rec.rationale}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-brand-orange shrink-0">
                    {formatInrFromPaise(rec.catalogItem.unitPricePaise)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedItem({
                      item: rec.catalogItem,
                      linkedEquipmentId: rec.linkedEquipmentId,
                    })
                  }
                  className="mt-3 min-h-[44px] px-4 rounded-md bg-brand-orange text-white text-xs font-semibold hover:bg-brand-orangeDark"
                >
                  {t('benefits.requestSupport')}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Full Functional Support Catalog */}
      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-bold text-brand-charcoal">
            {t('benefits.catalogTitle')}
          </h3>
          <p className="text-xs text-gray-500">
            Synthetic planning prices · No sales quota or purchase required
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="search"
            aria-label="Search catalog"
            placeholder="Search tools..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
          />
          <select
            aria-label="Filter catalog category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        {filteredCatalog.length === 0 ? (
          <EmptyState
            title="No matching catalog items"
            description="Try a different search or category filter."
          />
        ) : (
          <div className="space-y-2.5">
            {filteredCatalog.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border border-gray-200 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono text-gray-500">
                      {item.sku} · {item.category}
                    </span>
                    <h4 className="text-sm font-semibold text-brand-charcoal">
                      {item.name}
                    </h4>
                    <p className="text-xs text-gray-600 mt-0.5">
                      {item.description}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-sm font-bold text-brand-charcoal">
                      {formatInrFromPaise(item.unitPricePaise)}
                    </span>
                    <p className="text-[10px] text-gray-500">Demo value</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItem({ item })}
                  className="mt-3 min-h-[44px] px-4 rounded-md border border-brand-orange text-brand-orange text-xs font-semibold hover:bg-orange-50"
                >
                  {t('benefits.requestSupport')}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
