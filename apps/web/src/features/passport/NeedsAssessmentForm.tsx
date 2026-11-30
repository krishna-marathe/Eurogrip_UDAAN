import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AssessmentType, EquipmentCondition } from '@udaan/shared';
import { apiFetch, ApiError } from '../../lib/api';
import { ErrorState, LoadingState } from '../../components/StateViews';

const assessmentSchema = z.object({
  assessmentType: z.nativeEnum(AssessmentType),
  punctureRepairsPerWeek: z.coerce.number().int().min(0).max(1000),
  tyreChangesPerWeek: z.coerce.number().int().min(0).max(1000),
  airChecksPerWeek: z.coerce.number().int().min(0).max(5000),
  capabilitiesText: z.string().min(2, 'Enter workshop capabilities'),
  existingToolId: z.string().optional(),
  existingToolCondition: z.nativeEnum(EquipmentCondition),
  missingToolId: z.string().optional(),
  priorityRequirements: z.string().min(4, 'Describe priority requirements'),
  expectedBenefit: z.string().min(4, 'Describe expected practical benefit'),
  observations: z.string().optional(),
});

type AssessmentValues = z.infer<typeof assessmentSchema>;

export function NeedsAssessmentForm({
  workshopId,
  onSuccess,
}: {
  workshopId: string;
  onSuccess?: () => void;
}) {
  const queryClient = useQueryClient();
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const catalogQuery = useQuery({
    queryKey: ['equipment', 'catalog'],
    queryFn: () =>
      apiFetch<{
        data: Array<{ id: string; code: string; name: string; category: string }>;
      }>('/equipment/catalog'),
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AssessmentValues>({
    resolver: zodResolver(assessmentSchema),
    defaultValues: {
      assessmentType: AssessmentType.BASELINE,
      punctureRepairsPerWeek: 30,
      tyreChangesPerWeek: 10,
      airChecksPerWeek: 60,
      capabilitiesText: 'Puncture Repair, Air Fill',
      existingToolCondition: EquipmentCondition.WORN,
    },
  });

  const mutation = useMutation({
    mutationFn: (values: AssessmentValues) =>
      apiFetch(`/workshops/${workshopId}/assessments`, {
        method: 'POST',
        body: JSON.stringify({
          assessmentType: values.assessmentType,
          activitiesFrequency: {
            punctureRepairsPerWeek: values.punctureRepairsPerWeek,
            tyreChangesPerWeek: values.tyreChangesPerWeek,
            airChecksPerWeek: values.airChecksPerWeek,
          },
          capabilities: values.capabilitiesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          existingTools: values.existingToolId
            ? [
                {
                  equipmentItemId: values.existingToolId,
                  condition: values.existingToolCondition,
                  quantity: 1,
                },
              ]
            : [],
          missingTools: values.missingToolId
            ? [
                {
                  equipmentItemId: values.missingToolId,
                  condition: EquipmentCondition.MISSING,
                  quantity: 1,
                },
              ]
            : [],
          priorityRequirements: values.priorityRequirements,
          expectedBenefit: values.expectedBenefit,
          observations: values.observations || undefined,
        }),
      }),
    onSuccess: () => {
      setSavedMsg('Needs assessment saved to workshop history.');
      queryClient.invalidateQueries({ queryKey: ['passport', workshopId] });
      queryClient.invalidateQueries({ queryKey: ['workshop', workshopId] });
      onSuccess?.();
    },
  });

  if (catalogQuery.isLoading) {
    return <LoadingState label="Loading equipment catalog..." />;
  }

  const catalog = catalogQuery.data?.data ?? [];

  return (
    <form
      onSubmit={handleSubmit((vals) => {
        setSavedMsg(null);
        mutation.mutate(vals);
      })}
      className="rounded-lg border border-gray-200 bg-white p-5 space-y-4"
    >
      <h3 className="text-base font-bold text-brand-charcoal">
        Workshop Needs Assessment
      </h3>

      {savedMsg && (
        <div
          role="status"
          className="rounded-md bg-green-50 border border-green-200 px-3 py-2 text-xs text-green-900 font-medium"
        >
          {savedMsg}
        </div>
      )}

      {mutation.isError && (
        <ErrorState
          message={
            mutation.error instanceof ApiError
              ? mutation.error.message
              : 'Failed to save assessment'
          }
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="assess-type"
            className="block text-sm font-medium text-brand-charcoal"
          >
            Assessment Type
          </label>
          <select
            id="assess-type"
            {...register('assessmentType')}
            className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
          >
            <option value={AssessmentType.BASELINE}>Baseline</option>
            <option value={AssessmentType.FOLLOW_UP}>Follow-Up</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="assess-caps"
            className="block text-sm font-medium text-brand-charcoal"
          >
            Current Capabilities (comma-separated)
          </label>
          <input
            id="assess-caps"
            {...register('capabilitiesText')}
            className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label
            htmlFor="freq-puncture"
            className="block text-xs font-medium text-gray-600"
          >
            Puncture Repairs / Week
          </label>
          <input
            id="freq-puncture"
            type="number"
            {...register('punctureRepairsPerWeek')}
            className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
          />
        </div>
        <div>
          <label
            htmlFor="freq-tyre"
            className="block text-xs font-medium text-gray-600"
          >
            Tyre Changes / Week
          </label>
          <input
            id="freq-tyre"
            type="number"
            {...register('tyreChangesPerWeek')}
            className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
          />
        </div>
        <div>
          <label
            htmlFor="freq-air"
            className="block text-xs font-medium text-gray-600"
          >
            Air Checks / Week
          </label>
          <input
            id="freq-air"
            type="number"
            {...register('airChecksPerWeek')}
            className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label
            htmlFor="existing-tool"
            className="block text-sm font-medium text-brand-charcoal"
          >
            Existing Tool Observed
          </label>
          <select
            id="existing-tool"
            {...register('existingToolId')}
            className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
          >
            <option value="">Select tool...</option>
            {catalog.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="existing-cond"
            className="block text-sm font-medium text-brand-charcoal"
          >
            Condition
          </label>
          <select
            id="existing-cond"
            {...register('existingToolCondition')}
            className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
          >
            <option value={EquipmentCondition.GOOD}>Good</option>
            <option value={EquipmentCondition.WORN}>Worn</option>
            <option value={EquipmentCondition.DAMAGED}>Damaged</option>
            <option value={EquipmentCondition.MISSING}>Missing</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="missing-tool"
            className="block text-sm font-medium text-brand-charcoal"
          >
            Missing / Required Tool
          </label>
          <select
            id="missing-tool"
            {...register('missingToolId')}
            className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
          >
            <option value="">Select tool...</option>
            {catalog.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label
          htmlFor="priority-req"
          className="block text-sm font-medium text-brand-charcoal"
        >
          Priority Functional Requirements
        </label>
        <input
          id="priority-req"
          {...register('priorityRequirements')}
          placeholder="e.g. Replace worn pressure gauge and add tyre lever set"
          className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
        />
        {errors.priorityRequirements && (
          <p className="text-xs text-red-600 mt-1">
            {errors.priorityRequirements.message}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="expected-benefit"
          className="block text-sm font-medium text-brand-charcoal"
        >
          Expected Practical Benefit
        </label>
        <input
          id="expected-benefit"
          {...register('expectedBenefit')}
          placeholder="e.g. Accurate air pressure checks and faster tubeless repairs"
          className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
        />
        {errors.expectedBenefit && (
          <p className="text-xs text-red-600 mt-1">
            {errors.expectedBenefit.message}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="assess-notes"
          className="block text-sm font-medium text-brand-charcoal"
        >
          Assessor Observations (optional)
        </label>
        <input
          id="assess-notes"
          {...register('observations')}
          className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
        />
      </div>

      <button
        type="submit"
        disabled={mutation.isPending}
        className="min-h-[44px] px-5 rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark disabled:opacity-60"
      >
        {mutation.isPending ? 'Saving...' : 'Save Assessment'}
      </button>
    </form>
  );
}
