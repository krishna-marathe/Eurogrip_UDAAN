import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CohortGroupType,
  DataClassification,
  FraudCaseStatus,
  InventoryLocationType,
  Prisma,
  PurchaseSourceType,
  PurchaseStatus,
  ReferralStatus,
  ScopeType,
  StockingType,
  UtilizationReviewStatus,
  VerificationStatus,
} from '@prisma/client';
import {
  calculateBudgetAffordability,
  calculateDiDImpact,
  calculateFinancialScenario,
  calculateThreeYearRollout,
} from '@udaan/shared';
import { AuthenticatedActor } from '../common/decorators/current-user.decorator';
import { ScopeService } from '../common/guards/scope.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AddPilotObservationDto,
  AnalyticsFilterDto,
  CalculateScenarioDto,
  CreatePilotDto,
  ReviewFraudCaseDto,
  SaveScenarioDto,
} from './dto/intelligence.dto';

function sanitizeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  const escaped = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  if (/[",\n\r]/.test(escaped)) {
    return `"${escaped.replace(/"/g, '""')}"`;
  }
  return escaped;
}

@Injectable()
export class IntelligenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopeService: ScopeService,
  ) {}

  private resolveRegionFilter(
    actor: AuthenticatedActor,
    requestedRegionId?: string,
  ): string[] | null {
    const isNational = this.scopeService.hasNationalScope(actor);
    if (isNational) {
      return requestedRegionId ? [requestedRegionId] : null;
    }

    const regionIds = this.scopeService.getScopedIds(actor, ScopeType.REGION);
    if (requestedRegionId) {
      if (!regionIds.includes(requestedRegionId)) {
        throw new ForbiddenException(
          'Access denied: requested region is outside your scope',
        );
      }
      return [requestedRegionId];
    }
    return regionIds;
  }

  private buildWorkshopWhere(
    actor: AuthenticatedActor,
    filters: AnalyticsFilterDto,
  ): Prisma.WorkshopWhereInput {
    const regionIds = this.resolveRegionFilter(actor, filters.regionId);
    const clauses: Prisma.WorkshopWhereInput[] = [
      { members: { none: { user: { isTestAccount: true } } } },
    ];
    if (regionIds) clauses.push({ regionId: { in: regionIds } });
    if (filters.stockingType) clauses.push({ stockingType: filters.stockingType });
    if (filters.category) clauses.push({ category: filters.category });
    if (filters.startDate || filters.endDate) {
      clauses.push({
        createdAt: {
          ...(filters.startDate ? { gte: new Date(filters.startDate) } : {}),
          ...(filters.endDate ? { lt: new Date(filters.endDate) } : {}),
        },
      });
    }
    return clauses.length > 0 ? { AND: clauses } : {};
  }

  async getOverview(actor: AuthenticatedActor, filters: AnalyticsFilterDto) {
    const wsWhere = this.buildWorkshopWhere(actor, filters);
    const regionIds = this.resolveRegionFilter(actor, filters.regionId);
    const regionFilter = regionIds ? { regionId: { in: regionIds } } : {};

    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);

    const [
      workshops,
      clustersCount,
      allocations,
      utilReviews,
      referralsCount,
      purchases,
      advocacyEvents,
      budgets,
      openFraudCases,
    ] = await Promise.all([
      this.prisma.workshop.findMany({
        where: wsWhere,
        select: {
          id: true,
          stockingType: true,
          verificationStatus: true,
          assessments: {
            where: { assessedAt: { gte: ninetyDaysAgo } },
            select: { id: true },
            take: 1,
          },
          benefitRequests: {
            where: { createdAt: { gte: ninetyDaysAgo } },
            select: { id: true },
            take: 1,
          },
          advocacyEvents: {
            where: { createdAt: { gte: ninetyDaysAgo } },
            select: { id: true },
            take: 1,
          },
        },
      }),
      this.prisma.cluster.count({ where: regionFilter }),
      this.prisma.benefitAllocation.findMany({
        where: { workshop: wsWhere, status: { not: 'CANCELLED' } },
        select: { id: true, status: true, approvedTotalPaise: true },
      }),
      this.prisma.utilizationReview.findMany({
        where: { workshop: wsWhere },
        select: { status: true, isInUse: true },
      }),
      this.prisma.referral.count({ where: { workshop: wsWhere } }),
      this.prisma.tyrePurchase.findMany({
        where: { workshop: wsWhere },
        select: { status: true },
      }),
      this.prisma.advocacyEvent.findMany({
        where: { workshop: wsWhere },
        select: { unitsDelta: true },
      }),
      this.prisma.budget.findMany({ where: regionFilter }),
      this.prisma.fraudReviewCase.count({
        where: {
          ...regionFilter,
          status: {
            in: [
              FraudCaseStatus.OPEN,
              FraudCaseStatus.UNDER_REVIEW,
              FraudCaseStatus.EVIDENCE_REQUIRED,
            ],
          },
        },
      }),
    ]);

    const verifiedWorkshops = workshops.filter(
      (w) => w.verificationStatus === VerificationStatus.VERIFIED,
    );
    const activeWorkshops = verifiedWorkshops.filter(
      (w) =>
        w.assessments.length > 0 ||
        w.benefitRequests.length > 0 ||
        w.advocacyEvents.length > 0,
    );

    const deliveredCount = allocations.filter(
      (a) => a.status === 'DELIVERED',
    ).length;
    const completedReviews = utilReviews.filter(
      (r) => r.status === UtilizationReviewStatus.COMPLETED,
    );
    const inUseCount = completedReviews.filter((r) => r.isInUse === true).length;

    const allocatedPaise = budgets.reduce((s, b) => s + b.allocatedPaise, 0);
    const reservedPaise = budgets.reduce((s, b) => s + b.reservedPaise, 0);
    const committedPaise = budgets.reduce((s, b) => s + b.committedPaise, 0);
    const spentPaise = budgets.reduce((s, b) => s + b.spentPaise, 0);

    const netAttributedUnits = advocacyEvents.reduce(
      (s, e) => s + e.unitsDelta,
      0,
    );

    const nowIso = new Date().toISOString();
    const scopeLabel = regionIds ? `Region-scoped (${regionIds.length})` : 'National';

    return {
      dataClassification: DataClassification.OPERATIONAL_DB,
      classificationNote:
        'Database-backed application activity on synthetic demo records. Verified attribution ≠ incremental sales.',
      scope: scopeLabel,
      freshnessTimestamp: nowIso,
      kpis: {
        verifiedEnrolledWorkshops: {
          value: verifiedWorkshops.length,
          unit: 'workshops',
          definition: 'Distinct verified workshops in scope',
        },
        activeWorkshops90d: {
          value: activeWorkshops.length,
          unit: 'workshops',
          numerator: activeWorkshops.length,
          denominator: verifiedWorkshops.length,
          definition:
            'Verified workshops with >=1 assessment, support request, or verified advocacy activity in last 90 days',
        },
        activeParticipationRatePct: {
          value:
            verifiedWorkshops.length > 0
              ? Number(
                  (
                    (activeWorkshops.length / verifiedWorkshops.length) *
                    100
                  ).toFixed(1),
                )
              : null,
          unit: '%',
        },
        stockingWorkshops: verifiedWorkshops.filter(
          (w) => w.stockingType === StockingType.STOCKING,
        ).length,
        nonStockingWorkshops: verifiedWorkshops.filter(
          (w) => w.stockingType === StockingType.NON_STOCKING,
        ).length,
        participatingClusters: clustersCount,
        equipmentAllocations: allocations.length,
        deliveredEquipment: deliveredCount,
        utilizationRatePct:
          completedReviews.length > 0
            ? Number(((inUseCount / completedReviews.length) * 100).toFixed(1))
            : null,
        utilizationReviewCoveragePct:
          utilReviews.length > 0
            ? Number(
                ((completedReviews.length / utilReviews.length) * 100).toFixed(
                  1,
                ),
              )
            : null,
        generatedReferrals: referralsCount,
        verifiedPurchases: purchases.filter(
          (p) => p.status === PurchaseStatus.VERIFIED,
        ).length,
        netAttributedTyreUnits: netAttributedUnits,
        budgetAllocatedPaise: allocatedPaise,
        budgetReservedPaise: reservedPaise,
        budgetCommittedPaise: committedPaise,
        budgetSpentPaise: spentPaise,
        budgetAvailablePaise:
          allocatedPaise - reservedPaise - committedPaise - spentPaise,
        openFraudCases,
      },
    };
  }

  async getGrowthAnalytics(
    actor: AuthenticatedActor,
    filters: AnalyticsFilterDto,
  ) {
    const wsWhere = this.buildWorkshopWhere(actor, filters);
    const [workshops, assessments, needAssessments, utilReviews] =
      await Promise.all([
        this.prisma.workshop.findMany({
          where: wsWhere,
          select: {
            category: true,
            stockingType: true,
            locationTier: true,
            verificationStatus: true,
          },
        }),
        this.prisma.workshopAssessment.count({ where: { workshop: wsWhere } }),
        this.prisma.needAssessment.findMany({
          where: { isLatest: true, benefitRequest: { workshop: wsWhere } },
          select: { priorityBand: true, computedScore: true },
        }),
        this.prisma.utilizationReview.findMany({
          where: { workshop: wsWhere },
          select: { status: true, isInUse: true, source: true },
        }),
      ]);

    const byCategory = Object.entries(
      workshops.reduce<Record<string, number>>((acc, w) => {
        acc[w.category] = (acc[w.category] || 0) + 1;
        return acc;
      }, {}),
    ).map(([category, count]) => ({ category, count }));

    const byVerification = Object.entries(
      workshops.reduce<Record<string, number>>((acc, w) => {
        acc[w.verificationStatus] = (acc[w.verificationStatus] || 0) + 1;
        return acc;
      }, {}),
    ).map(([status, count]) => ({ status, count }));

    const byN2VBand = Object.entries(
      needAssessments.reduce<Record<string, number>>((acc, n) => {
        acc[n.priorityBand] = (acc[n.priorityBand] || 0) + 1;
        return acc;
      }, {}),
    ).map(([band, count]) => ({ band, count }));

    return {
      dataClassification: DataClassification.OPERATIONAL_DB,
      totalWorkshops: workshops.length,
      totalAssessments: assessments,
      byCategory,
      byVerification,
      byN2VBand,
      utilizationSummary: {
        totalDue: utilReviews.length,
        completed: utilReviews.filter(
          (r) => r.status === UtilizationReviewStatus.COMPLETED,
        ).length,
        confirmedInUse: utilReviews.filter((r) => r.isInUse === true).length,
      },
    };
  }

  async getProcurementAnalytics(
    actor: AuthenticatedActor,
    filters: AnalyticsFilterDto,
  ) {
    const wsWhere = this.buildWorkshopWhere(actor, filters);
    const regionIds = this.resolveRegionFilter(actor, filters.regionId);
    const regionFilter = regionIds ? { regionId: { in: regionIds } } : {};

    const [requests, allocations, pos, balances] = await Promise.all([
      this.prisma.benefitRequest.findMany({
        where: { workshop: wsWhere },
        select: { status: true },
      }),
      this.prisma.benefitAllocation.findMany({
        where: { workshop: wsWhere },
        select: { status: true, approvedTotalPaise: true },
      }),
      this.prisma.purchaseOrder.findMany({
        where: regionFilter,
        select: { status: true, totalAmountPaise: true },
      }),
      this.prisma.inventoryBalance.findMany({
        select: { locationType: true, onHandQuantity: true },
      }),
    ]);

    const inventoryByLocation = Object.entries(
      balances.reduce<Record<string, number>>((acc, b) => {
        acc[b.locationType] = (acc[b.locationType] || 0) + b.onHandQuantity;
        return acc;
      }, {}),
    ).map(([locationType, quantity]) => ({ locationType, quantity }));

    return {
      dataClassification: DataClassification.OPERATIONAL_DB,
      requestCount: requests.length,
      allocationCount: allocations.length,
      awaitingProcurement: allocations.filter(
        (a) => a.status === 'AWAITING_PROCUREMENT',
      ).length,
      deliveredCount: allocations.filter((a) => a.status === 'DELIVERED').length,
      purchaseOrderCount: pos.length,
      quarantinedUnits:
        balances
          .filter((b) => b.locationType === InventoryLocationType.QUARANTINE)
          .reduce((s, b) => s + b.onHandQuantity, 0),
      inventoryByLocation,
    };
  }

  async getAdvocacyAnalytics(
    actor: AuthenticatedActor,
    filters: AnalyticsFilterDto,
  ) {
    const wsWhere = this.buildWorkshopWhere(actor, filters);
    const [referrals, purchases, events] = await Promise.all([
      this.prisma.referral.findMany({
        where: { workshop: wsWhere },
        select: { status: true },
      }),
      this.prisma.tyrePurchase.findMany({
        where: { workshop: wsWhere },
        select: { status: true, sourceType: true, totalTyreUnits: true },
      }),
      this.prisma.advocacyEvent.findMany({
        where: { workshop: wsWhere },
        select: { unitsDelta: true, sourceType: true },
      }),
    ]);

    const verifiedPurchases = purchases.filter(
      (p) => p.status === PurchaseStatus.VERIFIED,
    );
    const reversedPurchases = purchases.filter(
      (p) => p.status === PurchaseStatus.REVERSED,
    );

    const grossAttributedUnits = events
      .filter((e) => e.unitsDelta > 0)
      .reduce((s, e) => s + e.unitsDelta, 0);
    const reversedUnits = Math.abs(
      events
        .filter((e) => e.unitsDelta < 0)
        .reduce((s, e) => s + e.unitsDelta, 0),
    );

    return {
      dataClassification: DataClassification.OPERATIONAL_DB,
      disclaimer:
        'Verified purchase attribution is NOT equivalent to incremental sales.',
      funnel: {
        created: referrals.length,
        presented: referrals.filter((r) => r.status !== ReferralStatus.CREATED)
          .length,
        purchaseSubmitted: referrals.filter(
          (r) =>
            r.status === ReferralStatus.PURCHASE_SUBMITTED ||
            r.status === ReferralStatus.VERIFIED,
        ).length,
        verified: referrals.filter((r) => r.status === ReferralStatus.VERIFIED)
          .length,
        expiredOrCancelled: referrals.filter(
          (r) =>
            r.status === ReferralStatus.EXPIRED ||
            r.status === ReferralStatus.CANCELLED,
        ).length,
      },
      verifiedDealerPurchases: verifiedPurchases.filter(
        (p) => p.sourceType === PurchaseSourceType.NON_STOCKING_REFERRAL,
      ).length,
      verifiedStockingSelfSales: verifiedPurchases.filter(
        (p) => p.sourceType === PurchaseSourceType.STOCKING_SELF_SALE,
      ).length,
      reversedPurchaseCount: reversedPurchases.length,
      grossAttributedUnits,
      reversedUnits,
      netAttributedUnits: grossAttributedUnits - reversedUnits,
    };
  }

  async getDealerPerformance(
    actor: AuthenticatedActor,
    filters: AnalyticsFilterDto,
  ) {
    const regionIds = this.resolveRegionFilter(actor, filters.regionId);
    const hubs = await this.prisma.dealerHub.findMany({
      where: regionIds ? { regionId: { in: regionIds } } : {},
      include: {
        region: { select: { name: true } },
        cluster: { select: { name: true } },
        _count: {
          select: {
            workshops: true,
            fulfilmentRequests: true,
            shipments: true,
          },
        },
        fulfilmentRequests: {
          select: { availabilityStatus: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    return {
      dataClassification: DataClassification.OPERATIONAL_DB,
      dealers: hubs.map((h) => {
        const confirmed = h.fulfilmentRequests.filter(
          (f) => f.availabilityStatus === 'CONFIRMED_AVAILABLE',
        ).length;
        return {
          id: h.id,
          name: h.name,
          city: h.city,
          regionName: h.region.name,
          clusterName: h.cluster.name,
          assignedWorkshops: h._count.workshops,
          fulfilmentRequestsCount: h._count.fulfilmentRequests,
          availabilityResponseRatePct:
            h._count.fulfilmentRequests > 0
              ? Number(
                  ((confirmed / h._count.fulfilmentRequests) * 100).toFixed(1),
                )
              : null,
          shipmentsCount: h._count.shipments,
        };
      }),
    };
  }

  async getFinancials(actor: AuthenticatedActor, filters: AnalyticsFilterDto) {
    const regionIds = this.resolveRegionFilter(actor, filters.regionId);
    const budgets = await this.prisma.budget.findMany({
      where: regionIds ? { regionId: { in: regionIds } } : {},
      include: { region: { select: { code: true, name: true } } },
    });

    const costObservations = await this.prisma.programCostObservation.findMany({
      where: regionIds
        ? { OR: [{ regionId: null }, { regionId: { in: regionIds } }] }
        : {},
    });

    return {
      dataClassification: DataClassification.OPERATIONAL_DB,
      budgets: budgets.map((b) => ({
        id: b.id,
        regionName: b.region.name,
        fiscalYear: b.fiscalYear,
        allocatedPaise: b.allocatedPaise,
        reservedPaise: b.reservedPaise,
        committedPaise: b.committedPaise,
        spentPaise: b.spentPaise,
        availablePaise:
          b.allocatedPaise - b.reservedPaise - b.committedPaise - b.spentPaise,
      })),
      programCostObservations: costObservations,
      roiNote:
        'Observed program ROI requires complete operating costs, incremental-impact estimates, and contribution data; use the Financial Scenario Simulator for feasibility modelling.',
    };
  }

  async getEngagementAnalytics(
    actor: AuthenticatedActor,
    filters: AnalyticsFilterDto,
  ) {
    const wsWhere = this.buildWorkshopWhere(actor, filters);
    const [
      learningProgress,
      quizAttempts,
      practicalAssessments,
      recognitionAwards,
      tyreHealthChecks,
      supportTickets,
    ] = await Promise.all([
      this.prisma.learningProgress.findMany({
        where: { workshop: wsWhere },
        select: { userId: true, workshopId: true, isCompleted: true },
      }),
      this.prisma.assessmentAttempt.findMany({
        where: { workshop: wsWhere },
        select: { passed: true },
      }),
      this.prisma.practicalSkillAssessment.findMany({
        where: { workshop: wsWhere },
        select: { outcome: true },
      }),
      this.prisma.recognitionAward.findMany({
        where: { workshop: wsWhere, status: 'ACTIVE' },
        select: { level: true },
      }),
      this.prisma.tyreHealthCheck.findMany({
        where: { workshop: wsWhere },
        select: { workshopId: true, outcome: true },
      }),
      this.prisma.supportTicket.findMany({
        where: { workshop: wsWhere },
        select: { status: true },
      }),
    ]);

    const distinctLearningWorkshops = new Set(
      learningProgress.map((p) => p.workshopId),
    ).size;
    const distinctTyreHealthWorkshops = new Set(
      tyreHealthChecks.map((t) => t.workshopId),
    ).size;

    return {
      dataClassification: DataClassification.OPERATIONAL_DB,
      disclaimer:
        'Learning completion, tyre-health observations, and recognition are NOT counted as verified tyre sales.',
      learning: {
        participatingWorkshops: distinctLearningWorkshops,
        completedModules: learningProgress.filter((p) => p.isCompleted).length,
        quizAttempts: quizAttempts.length,
        quizPassCount: quizAttempts.filter((q) => q.passed).length,
        practicalAssessments: practicalAssessments.length,
        practicalCompetentCount: practicalAssessments.filter(
          (a) => a.outcome === 'COMPETENT',
        ).length,
      },
      recognitionDistribution: {
        partner: recognitionAwards.filter((a) => a.level === 'PARTNER').length,
        skilled: recognitionAwards.filter((a) => a.level === 'SKILLED').length,
        expert: recognitionAwards.filter((a) => a.level === 'EXPERT').length,
      },
      tyreHealth: {
        totalObservations: tyreHealthChecks.length,
        distinctWorkshops: distinctTyreHealthWorkshops,
      },
      supportTickets: {
        total: supportTickets.length,
        open: supportTickets.filter((t) => t.status === 'OPEN').length,
        inProgress: supportTickets.filter((t) => t.status === 'IN_PROGRESS')
          .length,
        resolvedOrClosed: supportTickets.filter(
          (t) => t.status === 'RESOLVED' || t.status === 'CLOSED',
        ).length,
      },
    };
  }

  // Pilots & Difference-in-Differences
  async listPilots() {
    const pilots = await this.prisma.programCohort.findMany({
      include: {
        _count: { select: { clusters: true, observations: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { data: pilots };
  }

  async createPilot(actor: AuthenticatedActor, dto: CreatePilotDto) {
    const existing = await this.prisma.programCohort.findUnique({
      where: { code: dto.code.trim() },
    });
    if (existing) {
      throw new ConflictException(`Pilot code '${dto.code}' already exists`);
    }

    const pilot = await this.prisma.programCohort.create({
      data: {
        code: dto.code.trim(),
        name: dto.name.trim(),
        objective: dto.objective.trim(),
        observationMonths: dto.observationMonths,
        indicativeBudgetPaise: dto.indicativeBudgetPaise,
        classification: DataClassification.SYNTHETIC_DEMO,
      },
    });
    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'PILOT_COHORT_CREATED',
        entityType: 'ProgramCohort',
        entityId: pilot.id,
      },
    });
    return { pilot };
  }

  async addPilotObservation(
    actor: AuthenticatedActor,
    pilotId: string,
    dto: AddPilotObservationDto,
  ) {
    const pilot = await this.prisma.programCohort.findUnique({
      where: { id: pilotId },
    });
    if (!pilot) throw new NotFoundException('Pilot cohort not found');

    const obs = await this.prisma.pilotObservation.create({
      data: {
        cohortId: pilotId,
        groupType: dto.groupType,
        periodType: dto.periodType,
        workshopCount: dto.workshopCount,
        exposureMonths: dto.exposureMonths,
        tyresSold: dto.tyresSold,
        recommendationOpportunities: dto.recommendationOpportunities ?? 0,
        eurogripRecommendations: dto.eurogripRecommendations ?? 0,
        source: dto.source.trim(),
        classification: DataClassification.IMPORTED_PILOT,
        recordedById: actor.id,
      },
    });
    return { observation: obs };
  }

  async getPilotImpact(pilotId: string) {
    const pilot = await this.prisma.programCohort.findUnique({
      where: { id: pilotId },
      include: {
        observations: { orderBy: { recordedAt: 'desc' } },
      },
    });
    if (!pilot) throw new NotFoundException('Pilot cohort not found');

    const pick = (group: CohortGroupType, period: 'BEFORE' | 'AFTER') =>
      pilot.observations.find(
        (o) => o.groupType === group && o.periodType === period,
      );

    const tBefore = pick(CohortGroupType.INTERVENTION, 'BEFORE');
    const tAfter = pick(CohortGroupType.INTERVENTION, 'AFTER');
    const cBefore = pick(CohortGroupType.COMPARISON, 'BEFORE');
    const cAfter = pick(CohortGroupType.COMPARISON, 'AFTER');

    const recPct = (o?: typeof tBefore) =>
      o && o.recommendationOpportunities > 0
        ? (o.eurogripRecommendations / o.recommendationOpportunities) * 100
        : undefined;

    const did = calculateDiDImpact({
      treatmentBefore: tBefore?.tyresSold,
      treatmentAfter: tAfter?.tyresSold,
      comparisonBefore: cBefore?.tyresSold,
      comparisonAfter: cAfter?.tyresSold,
      treatmentWorkshops: tAfter?.workshopCount,
      comparisonWorkshops: cAfter?.workshopCount,
      treatmentMonths: tAfter?.exposureMonths,
      comparisonMonths: cAfter?.exposureMonths,
      recShareTreatmentBeforePct: recPct(tBefore),
      recShareTreatmentAfterPct: recPct(tAfter),
      recShareComparisonBeforePct: recPct(cBefore),
      recShareComparisonAfterPct: recPct(cAfter),
    });

    return {
      pilot: {
        id: pilot.id,
        code: pilot.code,
        name: pilot.name,
        objective: pilot.objective,
        observationMonths: pilot.observationMonths,
        indicativeBudgetPaise: pilot.indicativeBudgetPaise,
        classification: pilot.classification,
      },
      cells: { tBefore, tAfter, cBefore, cAfter },
      impact: did,
      methodologyDisclaimer:
        'Synthetic/pilot Difference-in-Differences estimate. Assumes parallel trends and comparable cluster exposure; does not establish statistical significance on small synthetic samples.',
    };
  }

  // Financial Scenario Simulator
  calculateScenario(dto: CalculateScenarioDto) {
    const outputs = calculateFinancialScenario(dto);
    const affordability = calculateBudgetAffordability({
      buRevenuePaise: 1_000_000_000_000, // ₹1,000 crore
      gtmBenchmarkRate: 0.0175,
      udaanShareRate: 0.2,
      fixedCostPaise: 300_000_000, // ₹30 lakh
      variableCostPerWorkshopPaise: 110_000, // ₹1,100
    });
    const threeYear = calculateThreeYearRollout(dto.contributionPerTyrePaise);

    return {
      dataClassification: DataClassification.SCENARIO_PROJECTION,
      inputs: dto,
      outputs,
      affordabilityBenchmark: affordability,
      threeYearRollout: threeYear,
    };
  }

  async listScenarios() {
    const scenarios = await this.prisma.financialScenario.findMany({
      include: {
        versions: { orderBy: { version: 'desc' }, take: 1 },
      },
      orderBy: { updatedAt: 'desc' },
    });
    return { data: scenarios };
  }

  async saveScenario(actor: AuthenticatedActor, dto: SaveScenarioDto) {
    const outputs = calculateFinancialScenario(dto);
    const created = await this.prisma.financialScenario.create({
      data: {
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        createdById: actor.id,
        versions: {
          create: {
            version: 1,
            inputs: {
              enrolledWorkshops: dto.enrolledWorkshops,
              activeParticipationRate: dto.activeParticipationRate,
              incrementalTyresPerActive: dto.incrementalTyresPerActive,
              exposureFactor: dto.exposureFactor,
              realizationPerTyrePaise: dto.realizationPerTyrePaise,
              contributionPerTyrePaise: dto.contributionPerTyrePaise,
              variableCostPerEnrolledPaise: dto.variableCostPerEnrolledPaise,
              fixedCostPaise: dto.fixedCostPaise,
            },
            outputs: outputs as unknown as object,
            classification: DataClassification.SCENARIO_PROJECTION,
          },
        },
      },
      include: { versions: true },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId: actor.id,
        action: 'FINANCIAL_SCENARIO_SAVED',
        entityType: 'FinancialScenario',
        entityId: created.id,
      },
    });
    return { scenario: created };
  }

  // National GTM & Expansion Readiness
  async getProgramTargets() {
    const targets = await this.prisma.programTarget.findMany({
      orderBy: { targetWorkshops: 'desc' },
    });
    return {
      dataClassification: DataClassification.PLANNING_TARGET,
      targets: targets.map((t) => ({
        ...t,
        plannedCostPaise: t.plannedCostPaise.toString(),
      })),
    };
  }

  async getExpansionReadiness(actor: AuthenticatedActor) {
    const overview = await this.getOverview(actor, {});
    const k = overview.kpis;

    const gates = [
      {
        criterion: 'Equipment Utilization Rate',
        target: '>= 75%',
        observed:
          k.utilizationRatePct !== null ? `${k.utilizationRatePct}%` : 'N/A',
        status:
          k.utilizationRatePct === null
            ? 'INSUFFICIENT_EVIDENCE'
            : k.utilizationRatePct >= 75
              ? 'PASS'
              : 'FAIL',
      },
      {
        criterion: '6-Month Meaningful Retention',
        target: '>= 65%',
        observed: 'Pending 180-day cohort maturity',
        status: 'INSUFFICIENT_EVIDENCE',
      },
      {
        criterion: 'Eligible Dealer Fulfilment',
        target: '>= 85%',
        observed: 'Pending sufficient dealer sample',
        status: 'INSUFFICIENT_EVIDENCE',
      },
      {
        criterion: 'Positive Recommendation Uplift vs Comparison',
        target: '> 0 pp',
        observed: 'Synthetic pilot demo only',
        status: 'INSUFFICIENT_EVIDENCE',
      },
      {
        criterion: 'No Unresolved Fraud / Safety Concerns',
        target: '0 open critical cases',
        observed: `${k.openFraudCases} open case(s)`,
        status: k.openFraudCases === 0 ? 'PASS' : 'FAIL',
      },
    ];

    return {
      dataClassification: DataClassification.OPERATIONAL_DB,
      policyNote:
        'Proposed program expansion stage-gates. Management sign-off required; never auto-authorizes expansion.',
      gates,
    };
  }

  // Fraud Control Center
  async listFraudCases(actor: AuthenticatedActor) {
    const regionIds = this.resolveRegionFilter(actor, undefined);
    const cases = await this.prisma.fraudReviewCase.findMany({
      where: regionIds ? { regionId: { in: regionIds } } : {},
      include: {
        decisions: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
    return { data: cases };
  }

  async getFraudCaseById(actor: AuthenticatedActor, id: string) {
    const fraudCase = await this.prisma.fraudReviewCase.findUnique({
      where: { id },
      include: {
        decisions: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!fraudCase) throw new NotFoundException('Fraud review case not found');
    this.scopeService.assertRegionAccess(actor, fraudCase.regionId);
    return { fraudCase };
  }

  async reviewFraudCase(
    actor: AuthenticatedActor,
    id: string,
    dto: ReviewFraudCaseDto,
  ) {
    const fraudCase = await this.prisma.fraudReviewCase.findUnique({
      where: { id },
    });
    if (!fraudCase) throw new NotFoundException('Fraud review case not found');
    this.scopeService.assertRegionAccess(actor, fraudCase.regionId);

    if (fraudCase.subjectActorId && fraudCase.subjectActorId === actor.id) {
      throw new ForbiddenException(
        'Separation of duties: actor cannot resolve a fraud case involving their own transaction',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.fraudReviewCase.update({
        where: { id },
        data: {
          status: dto.decision,
          assignedReviewerId: actor.id,
        },
      });

      await tx.fraudReviewDecision.create({
        data: {
          caseId: id,
          reviewerId: actor.id,
          decision: dto.decision,
          notes: dto.notes.trim(),
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: `FRAUD_CASE_${dto.decision}`,
          entityType: 'FraudReviewCase',
          entityId: id,
          metadata: { notes: dto.notes.trim() },
        },
      });

      return next;
    });

    return { fraudCase: updated };
  }

  // CSV Export (formula-injection safe, scoped, audited)
  async exportReport(
    actor: AuthenticatedActor,
    reportType: string,
    filters: AnalyticsFilterDto,
  ) {
    const regionIds = this.resolveRegionFilter(actor, filters.regionId);
    const regionFilter = regionIds ? { regionId: { in: regionIds } } : {};

    let headers: string[];
    let rows: unknown[][];
    let classification: DataClassification = DataClassification.OPERATIONAL_DB;

    if (reportType === 'workshops') {
      const data = await this.prisma.workshop.findMany({
        where: this.buildWorkshopWhere(actor, filters),
        select: {
          influenceId: true,
          name: true,
          category: true,
          stockingType: true,
          verificationStatus: true,
          city: true,
        },
      });
      headers = [
        'InfluenceID',
        'WorkshopName',
        'Category',
        'StockingType',
        'VerificationStatus',
        'City',
        'Classification',
      ];
      rows = data.map((w) => [
        w.influenceId ?? 'PENDING',
        w.name,
        w.category,
        w.stockingType,
        w.verificationStatus,
        w.city,
        'OPERATIONAL_DB',
      ]);
    } else if (reportType === 'budgets') {
      const data = await this.prisma.budget.findMany({
        where: regionFilter,
        include: { region: { select: { name: true } } },
      });
      headers = [
        'Region',
        'FiscalYear',
        'AllocatedINR',
        'ReservedINR',
        'CommittedINR',
        'SpentINR',
        'AvailableINR',
      ];
      rows = data.map((b) => [
        b.region.name,
        b.fiscalYear,
        (b.allocatedPaise / 100).toFixed(2),
        (b.reservedPaise / 100).toFixed(2),
        (b.committedPaise / 100).toFixed(2),
        (b.spentPaise / 100).toFixed(2),
        (
          (b.allocatedPaise -
            b.reservedPaise -
            b.committedPaise -
            b.spentPaise) /
          100
        ).toFixed(2),
      ]);
    } else if (reportType === 'fraud') {
      const data = await this.prisma.fraudReviewCase.findMany({
        where: regionFilter,
      });
      headers = ['CaseNumber', 'RuleID', 'Severity', 'Status', 'Summary'];
      rows = data.map((c) => [
        c.caseNumber,
        c.ruleId,
        c.severity,
        c.status,
        c.summary,
      ]);
    } else if (reportType === 'scenarios') {
      classification = DataClassification.SCENARIO_PROJECTION;
      const data = await this.prisma.financialScenario.findMany({
        include: { versions: { orderBy: { version: 'desc' }, take: 1 } },
      });
      headers = ['ScenarioName', 'Version', 'Classification'];
      rows = data.map((s) => [
        s.name,
        s.versions[0]?.version ?? 1,
        'SCENARIO_PROJECTION',
      ]);
    } else {
      throw new BadRequestException('Unsupported report type');
    }

    await this.prisma.reportExportAudit.create({
      data: {
        actorId: actor.id,
        reportType,
        filters: filters as unknown as Prisma.InputJsonValue,
        rowCount: rows.length,
        classification,
      },
    });

    const csvLines = [
      headers.map(sanitizeCsvCell).join(','),
      ...rows.map((r) => r.map(sanitizeCsvCell).join(',')),
    ];
    return csvLines.join('\n');
  }
}
