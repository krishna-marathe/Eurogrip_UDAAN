import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  EquipmentCondition,
  LocationTier,
  StockingType,
  WorkshopCategory,
} from '@udaan/shared';
import { apiFetch, ApiError } from '../../lib/api';
import { ErrorState, LoadingState } from '../../components/StateViews';

const registrationSchema = z.object({
  name: z.string().min(2, 'Workshop name is required'),
  ownerName: z.string().min(2, 'Owner or contact name is required'),
  contactPhone: z
    .string()
    .regex(/^\d{10,}$/, 'Enter at least 10 digits for demo contact'),
  category: z.nativeEnum(WorkshopCategory),
  stockingType: z.nativeEnum(StockingType),
  locationTier: z.nativeEnum(LocationTier),
  servicesText: z.string().min(2, 'Enter at least one service'),
  workerCount: z.coerce.number().int().min(1).max(100),
  preferredLanguage: z.enum(['en', 'hi', 'mr']),
  city: z.string().min(2, 'City is required'),
  addressLine: z.string().min(4, 'Approximate address/location is required'),
  dealerHubId: z.string().uuid('Select a dealer hub'),
  mechanicUsername: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => !v || /^[a-z0-9_]{4,32}$/.test(v),
      'Username must be 4-32 lowercase letters, numbers, or _',
    ),
  consentAccepted: z
    .boolean()
    .refine((v) => v === true, 'Participation consent is required'),
});

type RegistrationValues = z.infer<typeof registrationSchema>;

export function WorkshopRegistrationForm({
  returnBasePath,
}: {
  returnBasePath: string;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedEquipmentId, setSelectedEquipmentId] = useState('');
  const [selectedCondition, setSelectedCondition] =
    useState<EquipmentCondition>(EquipmentCondition.WORN);

  const hubsQuery = useQuery({
    queryKey: ['dealer-hubs'],
    queryFn: () =>
      apiFetch<{
        data: Array<{ id: string; code: string; name: string; city: string }>;
      }>('/dealer-hubs'),
  });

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
    trigger,
    formState: { errors },
  } = useForm<RegistrationValues>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      category: WorkshopCategory.ROADSIDE_PUNCTURE_SHOP,
      stockingType: StockingType.NON_STOCKING,
      locationTier: LocationTier.URBAN,
      servicesText: 'Puncture Repair, Air Fill',
      workerCount: 2,
      preferredLanguage: 'mr',
      city: 'Pune',
      consentAccepted: true,
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: RegistrationValues) => {
      const servicesOffered = values.servicesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      return apiFetch<{
        workshop: { id: string; name: string; duplicateFlag: boolean };
        provisionedMechanicUsername: string | null;
      }>('/workshops', {
        method: 'POST',
        body: JSON.stringify({
          name: values.name,
          ownerName: values.ownerName,
          contactPhone: values.contactPhone,
          category: values.category,
          stockingType: values.stockingType,
          locationTier: values.locationTier,
          servicesOffered,
          workerCount: values.workerCount,
          preferredLanguage: values.preferredLanguage,
          city: values.city,
          addressLine: values.addressLine,
          dealerHubId: values.dealerHubId,
          consentAccepted: values.consentAccepted,
          mechanicUsername: values.mechanicUsername || undefined,
          initialEquipment: selectedEquipmentId
            ? [
                {
                  equipmentItemId: selectedEquipmentId,
                  condition: selectedCondition,
                  quantity: 1,
                  isRequired: false,
                },
              ]
            : undefined,
        }),
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['workshops'] });
      navigate(`${returnBasePath}/${res.workshop.id}`);
    },
  });

  const nextStep = async () => {
    if (step === 1) {
      const ok = await trigger([
        'name',
        'ownerName',
        'contactPhone',
        'category',
        'stockingType',
        'locationTier',
      ]);
      if (ok) setStep(2);
    } else if (step === 2) {
      const ok = await trigger([
        'servicesText',
        'workerCount',
        'preferredLanguage',
        'city',
        'addressLine',
        'dealerHubId',
        'mechanicUsername',
        'consentAccepted',
      ]);
      if (ok) setStep(3);
    }
  };

  if (hubsQuery.isLoading) {
    return <LoadingState label="Loading authorized dealer hubs..." />;
  }

  return (
    <div className="max-w-2xl bg-white rounded-lg border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-lg font-bold text-brand-charcoal">
            Register Workshop
          </h2>
          <p className="text-xs text-gray-500">
            Step {step} of 3 · No compulsory tyre purchase or inventory quota
          </p>
        </div>
        <div className="flex gap-1.5">
          {[1, 2, 3].map((s) => (
            <span
              key={s}
              className={`h-2 w-8 rounded-full ${
                step >= s ? 'bg-brand-orange' : 'bg-gray-200'
              }`}
            />
          ))}
        </div>
      </div>

      {createMutation.isError && (
        <div className="mb-4">
          <ErrorState
            message={
              createMutation.error instanceof ApiError
                ? createMutation.error.message
                : 'Registration failed'
            }
          />
        </div>
      )}

      <form
        onSubmit={handleSubmit((vals) => createMutation.mutate(vals))}
        className="space-y-4"
      >
        {step === 1 && (
          <>
            <div>
              <label
                htmlFor="ws-name"
                className="block text-sm font-medium text-brand-charcoal"
              >
                Workshop Name
              </label>
              <input
                id="ws-name"
                {...register('name')}
                placeholder="e.g. Balaji Puncture & Tyre Works (Demo)"
                className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
              />
              {errors.name && (
                <p className="text-xs text-red-600 mt-1">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="ws-owner"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  Owner / Contact Name
                </label>
                <input
                  id="ws-owner"
                  {...register('ownerName')}
                  placeholder="e.g. Suresh Jadhav (Demo)"
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                />
                {errors.ownerName && (
                  <p className="text-xs text-red-600 mt-1">
                    {errors.ownerName.message}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="ws-phone"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  Demo Business Contact (10+ digits)
                </label>
                <input
                  id="ws-phone"
                  {...register('contactPhone')}
                  placeholder="9820005555"
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                />
                {errors.contactPhone && (
                  <p className="text-xs text-red-600 mt-1">
                    {errors.contactPhone.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="ws-category"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  Workshop Category
                </label>
                <select
                  id="ws-category"
                  {...register('category')}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
                >
                  <option value={WorkshopCategory.ROADSIDE_PUNCTURE_SHOP}>
                    Roadside Puncture Shop
                  </option>
                  <option
                    value={WorkshopCategory.INDEPENDENT_TWO_WHEELER_MECHANIC}
                  >
                    Independent 2W Mechanic
                  </option>
                  <option value={WorkshopCategory.TYRE_RETAILER_AND_FITTER}>
                    Tyre Retailer & Fitter
                  </option>
                  <option
                    value={
                      WorkshopCategory.ESTABLISHED_MULTI_MECHANIC_WORKSHOP
                    }
                  >
                    Multi-Mechanic Workshop
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="ws-stocking"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  Stocking Status
                </label>
                <select
                  id="ws-stocking"
                  {...register('stockingType')}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
                >
                  <option value={StockingType.NON_STOCKING}>
                    Non-Stocking
                  </option>
                  <option value={StockingType.STOCKING}>Stocking</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="ws-tier"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  Location Tier
                </label>
                <select
                  id="ws-tier"
                  {...register('locationTier')}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
                >
                  <option value={LocationTier.URBAN}>Urban</option>
                  <option value={LocationTier.SEMI_URBAN}>Semi-Urban</option>
                  <option value={LocationTier.RURAL}>Rural</option>
                </select>
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="ws-hub"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  Assigned Dealer Hub
                </label>
                <select
                  id="ws-hub"
                  {...register('dealerHubId')}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
                >
                  <option value="">Select hub...</option>
                  {(hubsQuery.data?.data ?? []).map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.city})
                    </option>
                  ))}
                </select>
                {errors.dealerHubId && (
                  <p className="text-xs text-red-600 mt-1">
                    {errors.dealerHubId.message}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="ws-lang"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  Preferred Language
                </label>
                <select
                  id="ws-lang"
                  {...register('preferredLanguage')}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="mr">Marathi</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="ws-city"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  City / Town
                </label>
                <input
                  id="ws-city"
                  {...register('city')}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="ws-workers"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  Number of Workers
                </label>
                <input
                  id="ws-workers"
                  type="number"
                  {...register('workerCount')}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="ws-address"
                className="block text-sm font-medium text-brand-charcoal"
              >
                Approximate Workshop Location
              </label>
              <input
                id="ws-address"
                {...register('addressLine')}
                placeholder="Near Demo Highway Chowk, Pune"
                className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
              />
              {errors.addressLine && (
                <p className="text-xs text-red-600 mt-1">
                  {errors.addressLine.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="ws-services"
                className="block text-sm font-medium text-brand-charcoal"
              >
                Services Offered (comma-separated)
              </label>
              <input
                id="ws-services"
                {...register('servicesText')}
                className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="ws-mech-user"
                className="block text-sm font-medium text-brand-charcoal"
              >
                Local-Demo Mechanic Username (optional, provisions login)
              </label>
              <input
                id="ws-mech-user"
                {...register('mechanicUsername')}
                placeholder="e.g. mech_balaji_demo"
                className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm"
              />
              {errors.mechanicUsername && (
                <p className="text-xs text-red-600 mt-1">
                  {errors.mechanicUsername.message}
                </p>
              )}
            </div>

            <label className="flex items-start gap-2 pt-2 text-sm text-brand-charcoal">
              <input
                type="checkbox"
                {...register('consentAccepted')}
                className="mt-1 h-4 w-4 accent-brand-orange"
              />
              <span>
                Workshop owner has provided voluntary participation consent (no
                exclusivity or sales target required).
              </span>
            </label>
            {errors.consentAccepted && (
              <p className="text-xs text-red-600">
                {errors.consentAccepted.message}
              </p>
            )}
          </>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Optional: Record an initial equipment observation during
              onboarding.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="init-eq"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  Observed Equipment
                </label>
                <select
                  id="init-eq"
                  value={selectedEquipmentId}
                  onChange={(e) => setSelectedEquipmentId(e.target.value)}
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
                >
                  <option value="">None / Skip</option>
                  {(catalogQuery.data?.data ?? []).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="init-cond"
                  className="block text-sm font-medium text-brand-charcoal"
                >
                  Condition
                </label>
                <select
                  id="init-cond"
                  value={selectedCondition}
                  onChange={(e) =>
                    setSelectedCondition(e.target.value as EquipmentCondition)
                  }
                  className="mt-1 w-full min-h-[44px] rounded-md border border-gray-300 px-3 text-sm bg-white"
                >
                  <option value={EquipmentCondition.GOOD}>Good</option>
                  <option value={EquipmentCondition.WORN}>Worn</option>
                  <option value={EquipmentCondition.DAMAGED}>Damaged</option>
                  <option value={EquipmentCondition.MISSING}>Missing</option>
                </select>
              </div>
            </div>
          </div>
        )}

        <div className="pt-4 flex items-center justify-between border-t border-gray-100">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="min-h-[44px] px-4 rounded-md border border-gray-300 text-sm font-medium"
            >
              Back
            </button>
          ) : (
            <span />
          )}

          {step < 3 ? (
            <button
              key="btn-continue"
              type="button"
              onClick={nextStep}
              className="min-h-[44px] px-5 rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark"
            >
              Continue
            </button>
          ) : (
            <button
              key="btn-submit"
              type="submit"
              disabled={createMutation.isPending}
              className="min-h-[44px] px-5 rounded-md bg-brand-orange text-white text-sm font-semibold hover:bg-brand-orangeDark disabled:opacity-60"
            >
              {createMutation.isPending
                ? 'Submitting...'
                : 'Submit Registration'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
