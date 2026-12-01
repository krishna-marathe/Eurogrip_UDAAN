import 'dotenv/config';
import {
  AssessmentSource,
  AvailabilityStatus,
  BudgetLedgerEventType,
  CohortGroupType,
  DataClassification,
  EquipmentCondition,
  FraudCaseStatus,
  LocationTier,
  PrismaClient,
  RiskFlagSeverity,
  Role,
  ScopeType,
  StockingType,
  TyreConstruction,
  TyreVehicleCategory,
  VerificationStatus,
  WorkshopCategory,
} from '@prisma/client';
import { calculateFinancialScenario } from '@udaan/shared';
import * as bcrypt from 'bcryptjs';
import { assertAuthorizedResetTarget } from './seed-guard';
import { ensurePhase7DemoData } from './seed-phase7';

const prisma = new PrismaClient();

const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || 'UdaanDemo!2026';

const DEMO_EQUIPMENT = [
  {
    code: 'EQ-PRESSURE-GAUGE',
    name: 'Air Pressure Gauge',
    category: 'Measurement',
    description: 'Two-wheeler tyre pressure gauge (PSI/bar)',
  },
  {
    code: 'EQ-PUNCTURE-KIT',
    name: 'Tubeless Puncture Repair Kit',
    category: 'Repair',
    description: 'Reamer, plugger, and repair strips',
  },
  {
    code: 'EQ-TYRE-LEVER',
    name: 'Tyre Lever Set (Pair)',
    category: 'Mounting',
    description: 'Forged steel two-wheeler tyre levers',
  },
  {
    code: 'EQ-TREAD-GAUGE',
    name: 'Tread Depth Gauge',
    category: 'Measurement',
    description: 'Manual tread depth indicator (mm)',
  },
  {
    code: 'EQ-VALVE-TOOL',
    name: 'Valve Core & Stem Tool',
    category: 'Repair',
    description: 'Valve core remover and stem puller',
  },
  {
    code: 'EQ-BEAD-SEATER',
    name: 'Bead Seater / Rim Protector',
    category: 'Mounting',
    description: 'Rim protection sleeves for tubeless mounting',
  },
];

async function ensureEquipmentCatalog() {
  for (const item of DEMO_EQUIPMENT) {
    await prisma.equipmentItem.upsert({
      where: { code: item.code },
      update: {
        name: item.name,
        category: item.category,
        description: item.description,
      },
      create: {
        ...item,
        isDemoSeed: true,
      },
    });
  }
}

async function ensurePhase3DemoData() {
  const equipmentMap = new Map<string, string>();
  const allEq = await prisma.equipmentItem.findMany();
  for (const eq of allEq) {
    equipmentMap.set(eq.code, eq.id);
  }

  const catalogItems = [
    {
      sku: 'BEN-PRESSURE-GAUGE',
      name: 'Precision Air Pressure Gauge (Demo)',
      description: 'Calibrated two-wheeler tyre pressure gauge (PSI/bar). Synthetic planning benchmark.',
      category: 'Measurement',
      unitPricePaise: 45000,
      eqCode: 'EQ-PRESSURE-GAUGE',
      eligibilityNotes: 'Available to verified stocking and non-stocking workshops.',
    },
    {
      sku: 'BEN-PUNCTURE-KIT',
      name: 'Tubeless Puncture Repair Toolkit (Demo)',
      description: 'Complete tubeless puncture reamer, plugger, and strips kit.',
      category: 'Repair',
      unitPricePaise: 50000,
      eqCode: 'EQ-PUNCTURE-KIT',
      eligibilityNotes: 'Available to verified workshops offering puncture repair.',
    },
    {
      sku: 'BEN-TYRE-LEVER',
      name: 'Forged Tyre Lever Set (Demo)',
      description: 'Pair of forged steel two-wheeler tyre levers for safe mounting.',
      category: 'Mounting',
      unitPricePaise: 70000,
      eqCode: 'EQ-TYRE-LEVER',
      eligibilityNotes: 'Recommended for workshops with missing/worn mounting tools.',
    },
    {
      sku: 'BEN-TREAD-GAUGE',
      name: 'Tread Depth Inspection Gauge (Demo)',
      description: 'Brand-neutral manual tread depth gauge (mm).',
      category: 'Measurement',
      unitPricePaise: 80000,
      eqCode: 'EQ-TREAD-GAUGE',
      eligibilityNotes: 'Supports neutral tyre safety inspection.',
    },
    {
      sku: 'BEN-TSHIRT',
      name: 'Mechanic Workshop T-Shirt (Demo)',
      description: 'Breathable workshop workwear T-shirt.',
      category: 'Workwear',
      unitPricePaise: 24000,
      eqCode: null,
      eligibilityNotes: 'Available to verified active workshops.',
    },
    {
      sku: 'BEN-BANNER',
      name: 'Workshop Display Banner (Demo)',
      description: 'Weather-resistant workshop signage banner.',
      category: 'Signage',
      unitPricePaise: 25000,
      eqCode: null,
      eligibilityNotes: 'Optional signage support; no exclusivity required.',
    },
    {
      sku: 'BEN-GOLDEN-TOOL',
      name: 'Two-Wheeler Bead Seater & Rim Protector Kit (Demo)',
      description: 'Golden-path demonstration workshop tool (₹750 planning benchmark).',
      category: 'Mounting',
      unitPricePaise: 75000,
      eqCode: 'EQ-BEAD-SEATER',
      eligibilityNotes: 'Available to verified workshops without sales quotas.',
    },
  ];

  for (const item of catalogItems) {
    const existing = await prisma.benefitCatalogItem.findUnique({
      where: { sku: item.sku },
    });
    if (!existing) {
      const created = await prisma.benefitCatalogItem.create({
        data: {
          sku: item.sku,
          name: item.name,
          description: item.description,
          category: item.category,
          unitPricePaise: item.unitPricePaise,
          equipmentItemId: item.eqCode ? equipmentMap.get(item.eqCode) ?? null : null,
          eligibilityNotes: item.eligibilityNotes,
          isActive: true,
          isDemoSeed: true,
          currentVersion: 1,
        },
      });
      await prisma.benefitCatalogVersion.create({
        data: {
          catalogItemId: created.id,
          version: 1,
          unitPricePaise: item.unitPricePaise,
          notes: 'Initial synthetic planning benchmark',
        },
      });
    }
  }

  const adminNational = await prisma.user.findUnique({
    where: { username: 'admin_national' },
  });
  const mh = await prisma.region.findUnique({ where: { code: 'MH' } });
  const ka = await prisma.region.findUnique({ where: { code: 'KA' } });

  if (adminNational && mh && ka) {
    const ensureBudget = async (regionId: string, allocatedPaise: number, label: string) => {
      const existing = await prisma.budget.findUnique({
        where: {
          regionId_fiscalYear_category: {
            regionId,
            fiscalYear: 'FY2026-27',
            category: 'EQUIPMENT_SUPPORT',
          },
        },
      });
      if (!existing) {
        const budget = await prisma.budget.create({
          data: {
            regionId,
            fiscalYear: 'FY2026-27',
            category: 'EQUIPMENT_SUPPORT',
            allocatedPaise,
            isDemoSeed: true,
          },
        });
        await prisma.budgetLedger.create({
          data: {
            budgetId: budget.id,
            eventType: BudgetLedgerEventType.ALLOCATE,
            amountPaise: allocatedPaise,
            balanceAfterPaise: allocatedPaise,
            referenceType: 'SEED_ALLOCATION',
            referenceId: budget.id,
            actorId: adminNational.id,
            notes: label,
          },
        });
      }
    };

    await ensureBudget(mh.id, 500000, 'Initial Maharashtra demo equipment budget (₹5,000)');
    await ensureBudget(ka.id, 400000, 'Initial Karnataka demo equipment budget (₹4,000)');
  }

  const demoSuppliers = [
    {
      code: 'SUP-TOOLS-MH',
      name: 'Bhosari Precision Workshop Tools (Demo)',
      categories: ['Mounting', 'Repair'],
      contactInfo: 'demo-tools@supplier.invalid · +91-0000000101',
      regionId: mh?.id ?? null,
      leadTimeDays: 5,
      warrantyNotes: 'Synthetic 6-month replacement benchmark (not a real quote).',
    },
    {
      code: 'SUP-GAUGE-WEST',
      name: 'Chakan Inspection Instruments (Demo)',
      categories: ['Measurement'],
      contactInfo: 'demo-gauge@supplier.invalid · +91-0000000102',
      regionId: mh?.id ?? null,
      leadTimeDays: 7,
      warrantyNotes: 'Synthetic calibration benchmark (demo only).',
    },
    {
      code: 'SUP-BRAND-NAT',
      name: 'Deccan Workwear & Signage (Demo)',
      categories: ['Workwear', 'Signage'],
      contactInfo: 'demo-signage@supplier.invalid · +91-0000000103',
      regionId: null,
      leadTimeDays: 10,
      warrantyNotes: 'Synthetic print/apparel benchmark (demo only).',
    },
  ];

  for (const sup of demoSuppliers) {
    await prisma.supplier.upsert({
      where: { code: sup.code },
      update: {
        name: sup.name,
        categories: sup.categories,
        contactInfo: sup.contactInfo,
        leadTimeDays: sup.leadTimeDays,
        warrantyNotes: sup.warrantyNotes,
      },
      create: {
        ...sup,
        isActive: true,
        isDemoSeed: true,
      },
    });
  }

  // Phase 5: Synthetic Tyre Catalog (6-10 items)
  const demoProducts = [
    {
      sku: 'TYRE-DEMO-SC-90100',
      name: 'Udaan Demo Scooter Rear 90/100-10 TL',
      vehicleCategory: TyreVehicleCategory.SCOOTER,
      tyreSize: '90/100-10',
      position: 'Rear',
      construction: TyreConstruction.TUBELESS,
      indicativePricePaise: 135000,
    },
    {
      sku: 'TYRE-DEMO-SC-909012',
      name: 'Udaan Demo Scooter Front 90/90-12 TL',
      vehicleCategory: TyreVehicleCategory.SCOOTER,
      tyreSize: '90/90-12',
      position: 'Front',
      construction: TyreConstruction.TUBELESS,
      indicativePricePaise: 142000,
    },
    {
      sku: 'TYRE-DEMO-CM-27518',
      name: 'Udaan Demo Commuter Front 2.75-18 TT',
      vehicleCategory: TyreVehicleCategory.COMMUTER_MOTORCYCLE,
      tyreSize: '2.75-18',
      position: 'Front',
      construction: TyreConstruction.TUBE_TYPE,
      indicativePricePaise: 155000,
    },
    {
      sku: 'TYRE-DEMO-CM-8010018',
      name: 'Udaan Demo Commuter Rear 80/100-18 TL',
      vehicleCategory: TyreVehicleCategory.COMMUTER_MOTORCYCLE,
      tyreSize: '80/100-18',
      position: 'Rear',
      construction: TyreConstruction.TUBELESS,
      indicativePricePaise: 178000,
    },
    {
      sku: 'TYRE-DEMO-CM-30018',
      name: 'Udaan Demo Commuter Heavy Rear 3.00-18 TT',
      vehicleCategory: TyreVehicleCategory.COMMUTER_MOTORCYCLE,
      tyreSize: '3.00-18',
      position: 'Rear',
      construction: TyreConstruction.TUBE_TYPE,
      indicativePricePaise: 185000,
    },
    {
      sku: 'TYRE-DEMO-SP-1009017',
      name: 'Udaan Demo Sports Front 100/80-17 TL',
      vehicleCategory: TyreVehicleCategory.SPORTS_MOTORCYCLE,
      tyreSize: '100/80-17',
      position: 'Front',
      construction: TyreConstruction.TUBELESS,
      indicativePricePaise: 245000,
    },
    {
      sku: 'TYRE-DEMO-SP-1407017',
      name: 'Udaan Demo Sports Rear 140/70-17 TL',
      vehicleCategory: TyreVehicleCategory.SPORTS_MOTORCYCLE,
      tyreSize: '140/70-17',
      position: 'Rear',
      construction: TyreConstruction.TUBELESS,
      indicativePricePaise: 365000,
    },
  ];

  for (const prod of demoProducts) {
    await prisma.product.upsert({
      where: { sku: prod.sku },
      update: {
        name: prod.name,
        indicativePricePaise: prod.indicativePricePaise,
      },
      create: {
        ...prod,
        isActive: true,
        isEligibleForAdvocacy: true,
        isDemoSeed: true,
      },
    });
  }

  // Authorize Dealer Hubs and Stocking Workshop as Sellers
  const hubs = await prisma.dealerHub.findMany();
  for (const hub of hubs) {
    await prisma.authorizedSeller.upsert({
      where: { dealerHubId: hub.id },
      update: { isActive: true },
      create: {
        sellerType: 'DEALER_HUB',
        dealerHubId: hub.id,
        regionId: hub.regionId,
        isActive: true,
      },
    });
  }

  const stockingWs = await prisma.workshop.findUnique({
    where: { influenceId: 'UDN-MH-PNQ-0002' },
  });
  if (stockingWs) {
    await prisma.authorizedSeller.upsert({
      where: { workshopId: stockingWs.id },
      update: { isActive: true },
      create: {
        sellerType: 'STOCKING_WORKSHOP',
        workshopId: stockingWs.id,
        regionId: stockingWs.regionId,
        isActive: true,
      },
    });
  }

  const puneHub = await prisma.dealerHub.findUnique({
    where: { code: 'HUB-PUNE-01' },
  });
  const scooterTyre = await prisma.product.findUnique({
    where: { sku: 'TYRE-DEMO-SC-90100' },
  });
  if (puneHub && scooterTyre) {
    await prisma.dealerProductAvailability.upsert({
      where: {
        dealerHubId_productId: {
          dealerHubId: puneHub.id,
          productId: scooterTyre.id,
        },
      },
      update: {},
      create: {
        dealerHubId: puneHub.id,
        productId: scooterTyre.id,
        status: AvailabilityStatus.CONFIRMED_AVAILABLE,
        confirmedAt: new Date(),
        notes: 'Seeded demo availability confirmation',
      },
    });
  }

  // Phase 6: National GTM Year 3 State Targets (25,000 workshops across 12 states, 500 hubs)
  const y3Targets = [
    { stateCode: 'UP', stateName: 'Uttar Pradesh', targetWorkshops: 4000, targetDealerHubs: 80 },
    { stateCode: 'MH', stateName: 'Maharashtra', targetWorkshops: 3500, targetDealerHubs: 70 },
    { stateCode: 'TN', stateName: 'Tamil Nadu', targetWorkshops: 3000, targetDealerHubs: 60 },
    { stateCode: 'GJ', stateName: 'Gujarat', targetWorkshops: 2200, targetDealerHubs: 44 },
    { stateCode: 'KA', stateName: 'Karnataka', targetWorkshops: 2200, targetDealerHubs: 44 },
    { stateCode: 'RJ', stateName: 'Rajasthan', targetWorkshops: 1800, targetDealerHubs: 36 },
    { stateCode: 'MP', stateName: 'Madhya Pradesh', targetWorkshops: 1600, targetDealerHubs: 32 },
    { stateCode: 'BR', stateName: 'Bihar', targetWorkshops: 1600, targetDealerHubs: 32 },
    { stateCode: 'WB', stateName: 'West Bengal', targetWorkshops: 1500, targetDealerHubs: 30 },
    { stateCode: 'OR', stateName: 'Odisha', targetWorkshops: 1200, targetDealerHubs: 24 },
    { stateCode: 'TS', stateName: 'Telangana', targetWorkshops: 1200, targetDealerHubs: 24 },
    { stateCode: 'AP', stateName: 'Andhra Pradesh', targetWorkshops: 1200, targetDealerHubs: 24 },
  ];
  for (const t of y3Targets) {
    await prisma.programTarget.upsert({
      where: {
        fiscalYear_stateCode: { fiscalYear: 'FY2028-29-Y3', stateCode: t.stateCode },
      },
      update: {},
      create: {
        fiscalYear: 'FY2028-29-Y3',
        stateCode: t.stateCode,
        stateName: t.stateName,
        targetWorkshops: t.targetWorkshops,
        targetDealerHubs: t.targetDealerHubs,
        plannedCostPaise: BigInt(t.targetWorkshops) * BigInt(122000),
        classification: DataClassification.PLANNING_TARGET,
        notes: 'Proposed Year 3 national GTM planning target (not operational enrolment)',
      },
    });
  }

  // Phase 6: Synthetic Pilot Cohort (120 workshops, 12 clusters, ₹2.60 lakh)
  const existingPilot = await prisma.programCohort.findUnique({
    where: { code: 'PILOT-MH-2026-DEMO' },
  });
  if (!existingPilot) {
    const pilot = await prisma.programCohort.create({
      data: {
        code: 'PILOT-MH-2026-DEMO',
        name: 'Maharashtra 12-Cluster Pilot Evaluation (Synthetic Demo)',
        objective: 'Evaluate 6-month retention, tool utilization, and recommendation uplift vs comparison clusters',
        observationMonths: 6,
        indicativeBudgetPaise: 26000000, // ₹2.60 lakh
        classification: DataClassification.SYNTHETIC_DEMO,
        isDemoSeed: true,
      },
    });

    for (let i = 1; i <= 6; i++) {
      await prisma.cohortClusterAssignment.createMany({
        data: [
          {
            cohortId: pilot.id,
            clusterCode: `INT-C${i}`,
            clusterName: `Intervention Cluster ${i} (Demo)`,
            groupType: CohortGroupType.INTERVENTION,
          },
          {
            cohortId: pilot.id,
            clusterCode: `CMP-C${i}`,
            clusterName: `Comparison Cluster ${i} (Demo)`,
            groupType: CohortGroupType.COMPARISON,
          },
        ],
      });
    }

    await prisma.pilotObservation.createMany({
      data: [
        {
          cohortId: pilot.id,
          groupType: CohortGroupType.INTERVENTION,
          periodType: 'BEFORE',
          workshopCount: 60,
          exposureMonths: 6,
          tyresSold: 200,
          recommendationOpportunities: 400,
          eurogripRecommendations: 60, // 15%
          source: 'SYNTHETIC_DEMO_BASELINE',
          classification: DataClassification.SYNTHETIC_DEMO,
        },
        {
          cohortId: pilot.id,
          groupType: CohortGroupType.INTERVENTION,
          periodType: 'AFTER',
          workshopCount: 60,
          exposureMonths: 6,
          tyresSold: 320,
          recommendationOpportunities: 400,
          eurogripRecommendations: 120, // 30%
          source: 'SYNTHETIC_DEMO_FOLLOWUP',
          classification: DataClassification.SYNTHETIC_DEMO,
        },
        {
          cohortId: pilot.id,
          groupType: CohortGroupType.COMPARISON,
          periodType: 'BEFORE',
          workshopCount: 60,
          exposureMonths: 6,
          tyresSold: 200,
          recommendationOpportunities: 400,
          eurogripRecommendations: 60, // 15%
          source: 'SYNTHETIC_DEMO_BASELINE',
          classification: DataClassification.SYNTHETIC_DEMO,
        },
        {
          cohortId: pilot.id,
          groupType: CohortGroupType.COMPARISON,
          periodType: 'AFTER',
          workshopCount: 60,
          exposureMonths: 6,
          tyresSold: 240,
          recommendationOpportunities: 400,
          eurogripRecommendations: 80, // 20%
          source: 'SYNTHETIC_DEMO_FOLLOWUP',
          classification: DataClassification.SYNTHETIC_DEMO,
        },
      ],
    });
  }

  // Phase 6: Default Mature 10,000-Workshop Financial Scenario
  const existingScenario = await prisma.financialScenario.findFirst({
    where: { name: '10,000-Workshop Base Feasibility (Demo)' },
  });
  if (!existingScenario) {
    const baseInputs = {
      enrolledWorkshops: 10000,
      activeParticipationRate: 0.7,
      incrementalTyresPerActive: 10,
      exposureFactor: 1.0,
      realizationPerTyrePaise: 100000,
      contributionPerTyrePaise: 20000,
      variableCostPerEnrolledPaise: 125000,
      fixedCostPaise: 150000000,
    };
    const baseOutputs = calculateFinancialScenario(baseInputs);
    await prisma.financialScenario.create({
      data: {
        name: '10,000-Workshop Base Feasibility (Demo)',
        description: 'Research-based break-even scenario (not a confirmed Eurogrip disclosure)',
        isDemoSeed: true,
        versions: {
          create: {
            version: 1,
            inputs: baseInputs,
            outputs: baseOutputs as unknown as object,
            classification: DataClassification.SCENARIO_PROJECTION,
          },
        },
      },
    });
  }

  // Phase 6: Sample Open Fraud Review Case in MH
  const mhRegion = await prisma.region.findUnique({ where: { code: 'MH' } });
  const ws1 = await prisma.workshop.findUnique({ where: { influenceId: 'UDN-MH-PNQ-0001' } });
  if (mhRegion && ws1) {
    await prisma.fraudReviewCase.upsert({
      where: { caseNumber: 'FRD-DEMO-MH-001' },
      update: {},
      create: {
        caseNumber: 'FRD-DEMO-MH-001',
        regionId: mhRegion.id,
        workshopId: ws1.id,
        ruleId: 'RULE_HIGH_REFERRAL_VELOCITY',
        ruleVersion: 'RULE-v1.0',
        severity: RiskFlagSeverity.LOW,
        summary: 'Sample synthetic review indicator for Fraud Control Center demo (not a confirmed violation).',
        status: FraudCaseStatus.OPEN,
      },
    });
  }
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL: Refusing to run demo seed in NODE_ENV=production');
  }

  const isReset = process.argv.includes('--reset');
  if (isReset) {
    assertAuthorizedResetTarget(process.env.DATABASE_URL, process.env.NODE_ENV);
    await prisma.recurringEngagementTask.deleteMany({});
    await prisma.notificationPreference.deleteMany({});
    await prisma.notification.deleteMany({});
    await prisma.supportTicketMessage.deleteMany({});
    await prisma.supportTicket.deleteMany({});
    await prisma.knowledgeArticle.deleteMany({});
    await prisma.tyreHealthObservation.deleteMany({});
    await prisma.tyreHealthCheck.deleteMany({});
    await prisma.professionalIdentityCard.deleteMany({});
    await prisma.recognitionHistory.deleteMany({});
    await prisma.recognitionAward.deleteMany({});
    await prisma.recognitionPolicyVersion.deleteMany({});
    await prisma.practicalSkillAssessment.deleteMany({});
    await prisma.assessmentAttempt.deleteMany({});
    await prisma.quizQuestion.deleteMany({});
    await prisma.learningProgress.deleteMany({});
    await prisma.learningLesson.deleteMany({});
    await prisma.learningModuleVersion.deleteMany({});
    await prisma.learningModule.deleteMany({});
    await prisma.reportExportAudit.deleteMany({});
    await prisma.fraudReviewDecision.deleteMany({});
    await prisma.fraudReviewCase.deleteMany({});
    await prisma.programCostObservation.deleteMany({});
    await prisma.financialScenarioVersion.deleteMany({});
    await prisma.financialScenario.deleteMany({});
    await prisma.pilotObservation.deleteMany({});
    await prisma.cohortClusterAssignment.deleteMany({});
    await prisma.programCohort.deleteMany({});
    await prisma.programTarget.deleteMany({});
    await prisma.purchaseReversal.deleteMany({});
    await prisma.purchaseRiskFlag.deleteMany({});
    await prisma.advocacyEvent.deleteMany({});
    await prisma.purchaseVerification.deleteMany({});
    await prisma.tyrePurchaseItem.deleteMany({});
    await prisma.tyrePurchase.deleteMany({});
    await prisma.fulfilmentRequest.deleteMany({});
    await prisma.referralEvent.deleteMany({});
    await prisma.referral.deleteMany({});
    await prisma.dealerProductAvailability.deleteMany({});
    await prisma.authorizedSeller.deleteMany({});
    await prisma.product.deleteMany({});
    await prisma.utilizationReview.deleteMany({});
    await prisma.equipmentHandover.deleteMany({});
    await prisma.shipmentItem.deleteMany({});
    await prisma.shipment.deleteMany({});
    await prisma.inventoryMovement.deleteMany({});
    await prisma.inventoryBalance.deleteMany({});
    await prisma.supplierInvoice.deleteMany({});
    await prisma.goodsReceiptItem.deleteMany({});
    await prisma.goodsReceipt.deleteMany({});
    await prisma.purchaseOrderItem.deleteMany({});
    await prisma.purchaseOrder.deleteMany({});
    await prisma.procurementBatchItem.deleteMany({});
    await prisma.procurementBatch.deleteMany({});
    await prisma.supplier.deleteMany({});
    await prisma.budgetLedger.deleteMany({});
    await prisma.budgetReservation.deleteMany({});
    await prisma.benefitAllocation.deleteMany({});
    await prisma.needAssessment.deleteMany({});
    await prisma.benefitRequest.deleteMany({});
    await prisma.workshopSupportLimit.deleteMany({});
    await prisma.budget.deleteMany({});
    await prisma.benefitCatalogVersion.deleteMany({});
    await prisma.benefitCatalogItem.deleteMany({});
    await prisma.workshopAssessment.deleteMany({});
    await prisma.workshopEquipment.deleteMany({});
    await prisma.workshopVerification.deleteMany({});
    await prisma.consent.deleteMany({});
    await prisma.auditLog.deleteMany({});
    await prisma.outboxEvent.deleteMany({});
    await prisma.idempotencyRecord.deleteMany({});
    await prisma.session.deleteMany({});
    await prisma.growthPassport.deleteMany({});
    await prisma.workshopMember.deleteMany({});
    await prisma.workshop.deleteMany({});
    await prisma.equipmentItem.deleteMany({});
    await prisma.roleAssignment.deleteMany({});
    await prisma.user.deleteMany({});
    await prisma.dealerHub.deleteMany({});
    await prisma.distributor.deleteMany({});
    await prisma.cluster.deleteMany({});
    await prisma.region.deleteMany({});
  }

  await ensureEquipmentCatalog();

  const existingNational = await prisma.user.findUnique({
    where: { username: 'admin_national' },
  });
  if (existingNational && !isReset) {
    await ensurePhase3DemoData();
  await ensurePhase7DemoData(prisma);
    console.log(
      'Demo seed already present (equipment, catalog, and budgets synced). Pass --reset to re-seed.',
    );
    return;
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // Regions
  const mh = await prisma.region.create({
    data: { code: 'MH', name: 'Maharashtra (Demo)', isDemoSeed: true },
  });
  const ka = await prisma.region.create({
    data: { code: 'KA', name: 'Karnataka (Demo)', isDemoSeed: true },
  });

  // Clusters
  const pune = await prisma.cluster.create({
    data: {
      regionId: mh.id,
      code: 'MH-PUNE',
      name: 'Pune Cluster (Demo)',
      isDemoSeed: true,
    },
  });
  const nashik = await prisma.cluster.create({
    data: {
      regionId: mh.id,
      code: 'MH-NASHIK',
      name: 'Nashik Cluster (Demo)',
      isDemoSeed: true,
    },
  });
  const blr = await prisma.cluster.create({
    data: {
      regionId: ka.id,
      code: 'KA-BLR',
      name: 'Bengaluru Cluster (Demo)',
      isDemoSeed: true,
    },
  });

  // Distributor
  const mhDist = await prisma.distributor.create({
    data: {
      regionId: mh.id,
      code: 'DIST-MH-01',
      name: 'Sahyadri Auto Distributors (Demo)',
      isDemoSeed: true,
    },
  });

  // Dealer Hubs
  const puneHub = await prisma.dealerHub.create({
    data: {
      regionId: mh.id,
      clusterId: pune.id,
      code: 'HUB-PUNE-01',
      name: 'Deccan Two-Wheeler Tyre Hub (Demo)',
      city: 'Pune',
      latitude: 18.5204,
      longitude: 73.8567,
      isDemoSeed: true,
    },
  });
  const nashikHub = await prisma.dealerHub.create({
    data: {
      regionId: mh.id,
      clusterId: nashik.id,
      code: 'HUB-NASHIK-01',
      name: 'Godavari Tyre Centre (Demo)',
      city: 'Nashik',
      latitude: 19.9975,
      longitude: 73.7898,
      isDemoSeed: true,
    },
  });
  const blrHub = await prisma.dealerHub.create({
    data: {
      regionId: ka.id,
      clusterId: blr.id,
      code: 'HUB-BLR-01',
      name: 'Indiranagar Moto Hub (Demo)',
      city: 'Bengaluru',
      latitude: 12.9716,
      longitude: 77.5946,
      isDemoSeed: true,
    },
  });

  // Users + Role Assignments
  const createUser = async (
    username: string,
    displayName: string,
    role: Role,
    scopeType: ScopeType,
    scopeId: string,
    language = 'en',
  ) => {
    return prisma.user.create({
      data: {
        username,
        displayName,
        passwordHash,
        language,
        isDemoSeed: true,
        roleAssignments: {
          create: { role, scopeType, scopeId },
        },
      },
    });
  };

  await createUser(
    'admin_national',
    'National Program Lead (Demo)',
    Role.NATIONAL_ADMIN,
    ScopeType.NATIONAL,
    mh.id,
  );
  await createUser(
    'admin_mh',
    'Maharashtra Regional Admin (Demo)',
    Role.REGIONAL_ADMIN,
    ScopeType.REGION,
    mh.id,
  );
  await createUser(
    'admin_ka',
    'Karnataka Regional Admin (Demo)',
    Role.REGIONAL_ADMIN,
    ScopeType.REGION,
    ka.id,
  );
  await createUser(
    'dist_mh',
    'MH Distributor Ops (Demo)',
    Role.DISTRIBUTOR,
    ScopeType.REGION,
    mh.id,
  );
  const dealerPune = await createUser(
    'dealer_pune',
    'Pune Hub Dealer (Demo)',
    Role.DEALER,
    ScopeType.DEALER_HUB,
    puneHub.id,
  );
  await createUser(
    'dealer_nashik',
    'Nashik Hub Dealer (Demo)',
    Role.DEALER,
    ScopeType.DEALER_HUB,
    nashikHub.id,
  );
  await createUser(
    'field_pune',
    'Pune Field Representative (Demo)',
    Role.FIELD_REP,
    ScopeType.CLUSTER,
    pune.id,
  );

  const mechNonStock = await prisma.user.create({
    data: {
      username: 'mech_pune_ns',
      displayName: 'Ramesh Puncture & Service (Demo)',
      phoneNormalized: '9820000001',
      passwordHash,
      language: 'mr',
      isDemoSeed: true,
    },
  });

  const mechStock = await prisma.user.create({
    data: {
      username: 'mech_pune_s',
      displayName: 'Kothrud Moto Garage (Demo)',
      phoneNormalized: '9820000002',
      passwordHash,
      language: 'hi',
      isDemoSeed: true,
    },
  });

  const gaugeItem = await prisma.equipmentItem.findUniqueOrThrow({
    where: { code: 'EQ-PRESSURE-GAUGE' },
  });
  const leverItem = await prisma.equipmentItem.findUniqueOrThrow({
    where: { code: 'EQ-TYRE-LEVER' },
  });

  // Workshops
  const wsNonStock = await prisma.workshop.create({
    data: {
      influenceId: 'UDN-MH-PNQ-0001',
      name: 'Ramesh Puncture & Repair (Demo)',
      normalizedName: 'ramesh puncture & repair (demo)',
      ownerName: 'Ramesh Shinde (Demo)',
      contactPhoneNormalized: '9820000001',
      regionId: mh.id,
      clusterId: pune.id,
      dealerHubId: puneHub.id,
      category: WorkshopCategory.ROADSIDE_PUNCTURE_SHOP,
      stockingType: StockingType.NON_STOCKING,
      locationTier: LocationTier.URBAN,
      verificationStatus: VerificationStatus.VERIFIED,
      servicesOffered: ['Puncture Repair', 'Air Fill', 'Tube Replacement'],
      workerCount: 2,
      preferredLanguage: 'mr',
      city: 'Pune',
      addressLine: 'Demo Lane 1, Shivajinagar, Pune',
      latitude: 18.5308,
      longitude: 73.8475,
      onboardedById: dealerPune.id,
      isDemoSeed: true,
      members: {
        create: { userId: mechNonStock.id, isPrimary: true },
      },
      growthPassport: {
        create: { tierLabel: 'Partner', participationStatus: 'ACTIVE_PARTNER' },
      },
      verifications: {
        create: {
          actorId: dealerPune.id,
          decision: VerificationStatus.VERIFIED,
          notes: 'Seeded demo verification',
        },
      },
      consents: {
        create: {
          actorId: dealerPune.id,
          consentType: 'PROGRAM_PARTICIPATION',
          accepted: true,
        },
      },
      equipment: {
        create: [
          {
            equipmentItemId: gaugeItem.id,
            condition: EquipmentCondition.WORN,
            quantity: 1,
            isRequired: false,
            source: AssessmentSource.VERIFIED_FIELD,
          },
          {
            equipmentItemId: leverItem.id,
            condition: EquipmentCondition.MISSING,
            quantity: 1,
            isRequired: true,
            source: AssessmentSource.VERIFIED_FIELD,
          },
        ],
      },
    },
  });

  const wsStock = await prisma.workshop.create({
    data: {
      influenceId: 'UDN-MH-PNQ-0002',
      name: 'Kothrud Moto Care (Demo)',
      normalizedName: 'kothrud moto care (demo)',
      ownerName: 'Suresh Kulkarni (Demo)',
      contactPhoneNormalized: '9820000002',
      regionId: mh.id,
      clusterId: pune.id,
      dealerHubId: puneHub.id,
      category: WorkshopCategory.TYRE_RETAILER_AND_FITTER,
      stockingType: StockingType.STOCKING,
      locationTier: LocationTier.URBAN,
      verificationStatus: VerificationStatus.VERIFIED,
      servicesOffered: ['Tyre Fitment', 'General Service', 'Puncture Repair'],
      workerCount: 4,
      preferredLanguage: 'hi',
      city: 'Pune',
      addressLine: 'Demo Road 4, Kothrud, Pune',
      latitude: 18.5074,
      longitude: 73.8077,
      onboardedById: dealerPune.id,
      isDemoSeed: true,
      members: {
        create: { userId: mechStock.id, isPrimary: true },
      },
      growthPassport: {
        create: { tierLabel: 'Partner', participationStatus: 'ACTIVE_PARTNER' },
      },
    },
  });

  // Karnataka workshop for cross-territory permission verification
  await prisma.workshop.create({
    data: {
      influenceId: 'UDN-KA-BLR-0001',
      name: 'Indiranagar Two-Wheeler Bay (Demo)',
      normalizedName: 'indiranagar two-wheeler bay (demo)',
      ownerName: 'Karthik Rao (Demo)',
      contactPhoneNormalized: '9845000001',
      regionId: ka.id,
      clusterId: blr.id,
      dealerHubId: blrHub.id,
      category: WorkshopCategory.INDEPENDENT_TWO_WHEELER_MECHANIC,
      stockingType: StockingType.NON_STOCKING,
      locationTier: LocationTier.URBAN,
      verificationStatus: VerificationStatus.VERIFIED,
      servicesOffered: ['General Service', 'Tyre Replacement'],
      workerCount: 3,
      preferredLanguage: 'en',
      city: 'Bengaluru',
      addressLine: 'Demo 100ft Road, Bengaluru',
      latitude: 12.9784,
      longitude: 77.6408,
      isDemoSeed: true,
    },
  });

  await prisma.roleAssignment.createMany({
    data: [
      {
        userId: mechNonStock.id,
        role: Role.MECHANIC,
        scopeType: ScopeType.WORKSHOP,
        scopeId: wsNonStock.id,
      },
      {
        userId: mechStock.id,
        role: Role.MECHANIC,
        scopeType: ScopeType.WORKSHOP,
        scopeId: wsStock.id,
      },
    ],
  });

  await ensurePhase3DemoData();
  await ensurePhase7DemoData(prisma);

  console.log(
    `Seeded Eurogrip Udaan synthetic demo data (MH Dist: ${mhDist.code}, 3 workshops, 9 demo accounts, 6 equipment items, 7 catalog items, 2 regional budgets).`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
