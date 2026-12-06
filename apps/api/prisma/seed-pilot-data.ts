import 'dotenv/config';
import {
  AssessmentSource,
  AssessmentType,
  BenefitRequestStatus,
  BudgetLedgerEventType,
  BudgetReservationStatus,
  EquipmentCondition,
  HandoverStatus,
  LocationTier,
  OnboardingApplicationStatus,
  OnboardingTrack,
  PrismaClient,
  ProcurementBatchStatus,
  PurchaseOrderStatus,
  PurchaseSourceType,
  PurchaseStatus,
  RecognitionTier,
  ReferralStatus,
  Role,
  ScopeType,
  ShipmentStatus,
  StockingType,
  SupportTicketPriority,
  SupportTicketStatus,
  TyreHealthOutcome,
  TyreVehicleCategory,
  UtilizationReviewStatus,
  VerificationStatus,
  WorkshopCategory,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { calculateN2VScore } from '@udaan/shared';

const LOCAL_ONLY_HOSTS = new Set(['localhost', '127.0.0.1', '::1', 'udaan-postgres']);

const WORKSHOP_PREFIXES = [
  'Balaji', 'Ganesh', 'Shree', 'Om Sai', 'Mauli', 'Nandi', 'Kaveri', 'Sahyadri',
  'Deccan', 'Godavari', 'Vithai', 'Siddharth', 'Maruti', 'Hanuman', 'Krupa',
  'Mahalaxmi', 'Navnath', 'Gurukrupa', 'Rajeshwari', 'Pragati', 'Samarth',
  'Trimbak', 'Panchavati', 'Chamundi', 'Vijayanagar', 'Indira', 'Surya', 'Kisan',
];
const WORKSHOP_SUFFIXES = [
  'Puncture & Tyre Works',
  'Two-Wheeler Garage',
  'Auto Service & Tyres',
  'Tyre Care Centre',
  'Moto Repair Bay',
  'Highway Puncture Point',
];
const OWNER_FIRST = [
  'Ramesh', 'Suresh', 'Mahesh', 'Dinesh', 'Ganesh', 'Prakash', 'Santosh',
  'Vijay', 'Anil', 'Sunil', 'Kiran', 'Nitin', 'Sachin', 'Harish', 'Manoj',
  'Deepak', 'Karthik', 'Raghav', 'Naveen', 'Yogesh',
];
const OWNER_LAST = [
  'Shinde', 'Pawar', 'Kulkarni', 'Jadhav', 'Patil', 'Deshmukh', 'Kadam',
  'Rao', 'Gowda', 'Nair', 'Shetty', 'More', 'Sawant', 'Bhosale',
];

function assertSafeTarget(dbUrl: string | undefined) {
  if (!dbUrl) throw new Error('SAFETY GUARD: DATABASE_URL is required.');
  const parsed = new URL(dbUrl);
  const host = parsed.hostname.toLowerCase();
  if (!LOCAL_ONLY_HOSTS.has(host) && process.env.HOSTED_PILOT_PROVISION !== 'true') {
    throw new Error(
      `SAFETY GUARD: Refusing pilot provisioning on non-local host '${host}' without HOSTED_PILOT_PROVISION=true.`,
    );
  }
  return { host, dbName: parsed.pathname.replace(/^\/+/, '') };
}

async function main() {
  const dryRun = process.argv.includes('--dry-run') || process.env.PILOT_DRY_RUN === 'true';
  const target = assertSafeTarget(process.env.DATABASE_URL);
  const prisma = new PrismaClient();

  try {
    const existingPilotCount = await prisma.workshop.count({
      where: { members: { some: { user: { username: { startsWith: 'pilot_mech_' } } } } },
    });
    const existingWsCount = await prisma.workshop.count();
    const existingHubCount = await prisma.dealerHub.count();
    const existingReqCount = await prisma.benefitRequest.count();
    const existingVerifiedUnits = await prisma.tyrePurchase.aggregate({
      where: { status: PurchaseStatus.VERIFIED },
      _sum: { totalTyreUnits: true },
    });

    const regions = await prisma.region.findMany({
      include: { clusters: { orderBy: { code: 'asc' } }, budgets: true },
    });
    const mh = regions.find((r) => r.code === 'MH');
    const ka = regions.find((r) => r.code === 'KA');
    if (!mh || !ka) {
      throw new Error('Base MH and KA regions must exist before running pilot seed.');
    }

    const catalogItems = await prisma.benefitCatalogItem.findMany({
      where: { isActive: true },
      orderBy: { unitPricePaise: 'asc' },
    });
    if (catalogItems.length === 0) {
      throw new Error('BenefitCatalogItem records must exist before running pilot seed.');
    }

    // Plan deterministic counts to reach target totals:
    // Workshops: 120 total (78 NON_STOCKING, 42 STOCKING), Hubs: 12 total
    const targetNewWorkshops = Math.max(0, 120 - existingWsCount);
    const targetNewHubs = Math.max(0, 12 - existingHubCount);

    // Budget calculation for 58 funded requests (10 APPROVED/ORDERED + 6 IN_TRANSIT/AT_DEALER + 42 DELIVERED/UTILIZATION_REVIEWED)
    // Using lowest-cost / mid-cost tools (e.g. ₹750–₹950) so MH (+₹45,000) and KA (+₹30,000) budgets remain realistic & positive
    const mhAdjustPaise = 4_500_000; // ₹45,000
    const kaAdjustPaise = 3_000_000; // ₹30,000

    const planSummary = {
      dryRun,
      targetHost: target.host,
      targetDatabase: target.dbName,
      alreadySeededPilotWorkshops: existingPilotCount,
      existingBaseline: {
        workshops: existingWsCount,
        dealerHubs: existingHubCount,
        benefitRequests: existingReqCount,
        verifiedAttributedUnits: existingVerifiedUnits._sum.totalTyreUnits ?? 0,
      },
      plannedAdditions: {
        newDealerHubs: targetNewHubs,
        newWorkshops: targetNewWorkshops,
        workshopSplitTarget: { total: 120, nonStocking: 78, stocking: 42, activeTarget: 84 },
        benefitRequestsTarget: {
          total: 78,
          submittedAwaitingAssessment: 12,
          underRegionalReview: 8,
          approvedOrProcurement: 10,
          inTransitOrAtDealer: 6,
          deliveredOrReviewed: 42,
        },
        trainedMechanicsTarget: 65,
        verifiedAttributedTyreUnitsTarget: 96,
        pendingOnboardingApplications: 4,
        budgetAugmentationPaise: { MH: mhAdjustPaise, KA: kaAdjustPaise },
      },
      affectedTables: [
        'DealerHub', 'AuthorizedSeller', 'DealerProductAvailability', 'User',
        'RoleAssignment', 'NotificationPreference', 'Workshop', 'WorkshopMember',
        'GrowthPassport', 'WorkshopVerification', 'Consent', 'WorkshopAssessment',
        'WorkshopEquipment', 'OnboardingApplication', 'Budget', 'BudgetLedger',
        'BenefitRequest', 'NeedAssessment', 'BenefitAllocation', 'BudgetReservation',
        'ProcurementBatch', 'ProcurementBatchItem', 'PurchaseOrder', 'PurchaseOrderItem',
        'GoodsReceipt', 'GoodsReceiptItem', 'SupplierInvoice', 'InventoryBalance',
        'InventoryMovement', 'Shipment', 'ShipmentItem', 'EquipmentHandover',
        'UtilizationReview', 'LearningProgress', 'AssessmentAttempt',
        'PracticalSkillAssessment', 'RecognitionAward', 'RecognitionHistory',
        'ProfessionalIdentityCard', 'Referral', 'FulfilmentRequest', 'TyrePurchase',
        'TyrePurchaseItem', 'PurchaseVerification', 'AdvocacyEvent', 'SupportTicket',
        'TyreHealthCheck', 'AuditLog',
      ],
      preservationStrategy:
        'Non-destructive idempotent upsert/find-first by stable PLT-* codes; zero deletes/truncates on existing accounts, workshops, budgets, or referrals.',
      rollbackApproach:
        'Restore pre-provisioning PostgreSQL 18 pg_dump backup or delete records tagged with PLT-* / pilot_ prefixes.',
    };

    if (dryRun) {
      console.log(JSON.stringify(planSummary, null, 2));
      return;
    }

    if (existingPilotCount >= 117) {
      console.log('Pilot dataset already provisioned (idempotent skip).');
      console.log(JSON.stringify(planSummary, null, 2));
      return;
    }

    const adminMh = await prisma.user.findUniqueOrThrow({ where: { username: 'admin_mh' } });
    const adminKa = await prisma.user.findUniqueOrThrow({ where: { username: 'admin_ka' } });
    const fieldPune = await prisma.user.findUniqueOrThrow({ where: { username: 'field_pune' } });
    const distMh = await prisma.user.findUniqueOrThrow({ where: { username: 'dist_mh' } });
    const dealerPune = await prisma.user.findUniqueOrThrow({ where: { username: 'dealer_pune' } });
    const distributor = await prisma.distributor.findFirstOrThrow();
    const supplier = await prisma.supplier.findFirstOrThrow();
    const equipmentItems = await prisma.equipmentItem.findMany();
    const products = await prisma.product.findMany();
    const learningModules = await prisma.learningModule.findMany({
      include: { lessons: true, questions: true },
    });
    const policy = await prisma.recognitionPolicyVersion.findFirstOrThrow();

    const pwHash = await bcrypt.hash(
      process.env.DEMO_SEED_PASSWORD || crypto.randomBytes(16).toString('hex'),
      10,
    );

    const mhPune = mh.clusters.find((c) => c.code === 'MH-PUNE') ?? mh.clusters[0];
    const mhNashik = mh.clusters.find((c) => c.code === 'MH-NASHIK') ?? mh.clusters[0];
    const kaBlr = ka.clusters[0];

    // 1. Ensure 12 Dealer Hubs (3 existing + 9 new PLT hubs)
    const hubSpecs = [
      { code: 'PLT-HUB-PNQ-02', name: 'Pimpri Moto Tyre Depot', regionId: mh.id, clusterId: mhPune.id, city: 'Pune' },
      { code: 'PLT-HUB-PNQ-03', name: 'Hadapsar Wheel & Tyre', regionId: mh.id, clusterId: mhPune.id, city: 'Pune' },
      { code: 'PLT-HUB-PNQ-04', name: 'Katraj Highway Tyre Hub', regionId: mh.id, clusterId: mhPune.id, city: 'Pune' },
      { code: 'PLT-HUB-NSK-02', name: 'Cidco Two-Wheeler Tyres', regionId: mh.id, clusterId: mhNashik.id, city: 'Nashik' },
      { code: 'PLT-HUB-NSK-03', name: 'Satpur Industrial Tyre Hub', regionId: mh.id, clusterId: mhNashik.id, city: 'Nashik' },
      { code: 'PLT-HUB-NSK-04', name: 'Panchavati Tyre Point', regionId: mh.id, clusterId: mhNashik.id, city: 'Nashik' },
      { code: 'PLT-HUB-BLR-02', name: 'Koramangala Wheel Care', regionId: ka.id, clusterId: kaBlr.id, city: 'Bengaluru' },
      { code: 'PLT-HUB-BLR-03', name: 'Whitefield Moto Tyres', regionId: ka.id, clusterId: kaBlr.id, city: 'Bengaluru' },
      { code: 'PLT-HUB-BLR-04', name: 'Yelahanka Tyre Mart', regionId: ka.id, clusterId: kaBlr.id, city: 'Bengaluru' },
    ];

    for (const hs of hubSpecs) {
      const hub = await prisma.dealerHub.upsert({
        where: { code: hs.code },
        update: {},
        create: {
          code: hs.code,
          name: hs.name,
          regionId: hs.regionId,
          clusterId: hs.clusterId,
          city: hs.city,
          latitude: hs.regionId === mh.id ? 19.2 : 12.97,
          longitude: hs.regionId === mh.id ? 73.8 : 77.6,
          isDemoSeed: true,
        },
      });
      await prisma.authorizedSeller.upsert({
        where: { dealerHubId: hub.id },
        update: {},
        create: {
          sellerType: 'DEALER_HUB',
          dealerHubId: hub.id,
          regionId: hs.regionId,
          isActive: true,
        },
      });
      if (products[0]) {
        await prisma.dealerProductAvailability.upsert({
          where: { dealerHubId_productId: { dealerHubId: hub.id, productId: products[0].id } },
          update: {},
          create: {
            dealerHubId: hub.id,
            productId: products[0].id,
            status: 'CONFIRMED_AVAILABLE',
          },
        });
      }
    }

    const allHubs = await prisma.dealerHub.findMany({ orderBy: { code: 'asc' } });
    const allSellers = await prisma.authorizedSeller.findMany();

    // 2. Create 117 Pilot Workshops (76 NON_STOCKING + 41 STOCKING -> total 78 NON_STOCKING, 42 STOCKING = 120)
    // Cluster distribution: 43 MH-PUNE, 40 MH-NASHIK (populates invited FIELD_REP!), 34 KA-BLR
    const pilotWorkshops: Array<{
      id: string;
      influenceId: string | null;
      regionId: string;
      clusterId: string;
      dealerHubId: string;
      userId: string;
      isVerified: boolean;
      isActiveTarget: boolean;
    }> = [];

    for (let i = 1; i <= targetNewWorkshops; i++) {
      const username = `pilot_mech_${String(i).padStart(3, '0')}`;
      const isNonStocking = i <= 76;
      const stockingType = isNonStocking ? StockingType.NON_STOCKING : StockingType.STOCKING;
      const isVerified = i <= 105; // 105 verified + 3 existing = 108 verified; 12 pending
      const isActiveTarget = i <= 81; // 81 + 3 existing = 84 active

      const cluster =
        i <= 43 ? mhPune : i <= 83 ? mhNashik : kaBlr;
      const regionId = cluster.regionId;
      const clusterHubs = allHubs.filter((h) => h.clusterId === cluster.id);
      const hub = clusterHubs[i % clusterHubs.length] ?? allHubs[0];
      const clusterShort = cluster.code === 'MH-PUNE' ? 'PNQ' : cluster.code === 'MH-NASHIK' ? 'NSK' : 'BLR';
      const influenceId = `PLT-${regionId === mh.id ? 'MH' : 'KA'}-${clusterShort}-${String(i).padStart(4, '0')}`;

      const wsName = `${WORKSHOP_PREFIXES[i % WORKSHOP_PREFIXES.length]} ${WORKSHOP_SUFFIXES[i % WORKSHOP_SUFFIXES.length]} #${i}`;
      const ownerName = `${OWNER_FIRST[i % OWNER_FIRST.length]} ${OWNER_LAST[i % OWNER_LAST.length]}`;
      const phone = `98201${String(10000 + i).slice(-5)}`;

      let user = await prisma.user.findUnique({ where: { username } });
      if (!user) {
        user = await prisma.user.create({
          data: {
            username,
            displayName: wsName,
            phoneNormalized: phone,
            emailNormalized: `${username}@synthetic.udaan.local`,
            passwordHash: pwHash,
            language: i % 3 === 0 ? 'mr' : i % 3 === 1 ? 'hi' : 'en',
            isActive: true,
            isDemoSeed: true,
          },
        });
        await prisma.notificationPreference.create({ data: { userId: user.id } });
      }

      let ws = await prisma.workshop.findUnique({ where: { influenceId } });
      if (!ws) {
        ws = await prisma.workshop.create({
          data: {
            influenceId: isVerified ? influenceId : null,
            name: wsName,
            normalizedName: wsName.toLowerCase(),
            ownerName,
            contactPhoneNormalized: phone,
            regionId,
            clusterId: cluster.id,
            dealerHubId: hub.id,
            category: isNonStocking
              ? i % 2 === 0
                ? WorkshopCategory.ROADSIDE_PUNCTURE_SHOP
                : WorkshopCategory.INDEPENDENT_TWO_WHEELER_MECHANIC
              : WorkshopCategory.TYRE_RETAILER_AND_FITTER,
            stockingType,
            locationTier: i % 5 === 0 ? LocationTier.SEMI_URBAN : i % 7 === 0 ? LocationTier.RURAL : LocationTier.URBAN,
            verificationStatus: isVerified ? VerificationStatus.VERIFIED : VerificationStatus.PENDING,
            servicesOffered: isNonStocking
              ? ['Puncture Repair', 'Air Fill', 'Tube Replacement']
              : ['Tyre Sales', 'Puncture Repair', 'Wheel Balancing'],
            workerCount: isNonStocking ? 2 : 4,
            city: cluster.code === 'MH-PUNE' ? 'Pune' : cluster.code === 'MH-NASHIK' ? 'Nashik' : 'Bengaluru',
            addressLine: `Plot ${i}, Industrial Link Road`,
            onboardedById: fieldPune.id,
            isDemoSeed: true,
          },
        });

        await prisma.workshopMember.create({
          data: { workshopId: ws.id, userId: user.id, isPrimary: true },
        });
        await prisma.roleAssignment.create({
          data: { userId: user.id, role: Role.MECHANIC, scopeType: ScopeType.WORKSHOP, scopeId: ws.id },
        });
        await prisma.consent.create({
          data: {
            workshopId: ws.id,
            actorId: user.id,
            consentType: 'PROGRAM_PARTICIPATION',
            accepted: true,
          },
        });

        if (isVerified) {
          await prisma.growthPassport.create({
            data: {
              workshopId: ws.id,
              tierLabel: i <= 20 ? 'Expert' : i <= 65 ? 'Skilled' : 'Partner',
              participationStatus: 'ACTIVE_PARTNER',
            },
          });
          await prisma.workshopVerification.create({
            data: {
              workshopId: ws.id,
              actorId: regionId === mh.id ? adminMh.id : adminKa.id,
              decision: VerificationStatus.VERIFIED,
              notes: 'Synthetic pilot workshop verified',
            },
          });
        }

        if (isActiveTarget && equipmentItems.length > 0) {
          await prisma.workshopAssessment.create({
            data: {
              workshopId: ws.id,
              assessorId: fieldPune.id,
              assessmentType: AssessmentType.BASELINE,
              source: AssessmentSource.VERIFIED_FIELD,
              activitiesFrequency: { punctureRepair: 'DAILY', airCheck: 'DAILY' },
              existingTools: ['Air Compressor'],
              missingTools: ['Digital Pressure Gauge', 'Tyre Lever Set'],
              priorityRequirements: 'Accurate pressure & safe tyre mounting tools',
              expectedBenefit: 'Reduced rim damage and faster daily turnaround',
              observations: 'Synthetic baseline tool gap check',
            },
          });
          await prisma.workshopEquipment.create({
            data: {
              workshopId: ws.id,
              equipmentItemId: equipmentItems[i % equipmentItems.length].id,
              condition: EquipmentCondition.MISSING,
              quantity: 1,
              isRequired: true,
              source: AssessmentSource.VERIFIED_FIELD,
            },
          });
        }
      }

      pilotWorkshops.push({
        id: ws.id,
        influenceId: ws.influenceId,
        regionId,
        clusterId: cluster.id,
        dealerHubId: hub.id,
        userId: user.id,
        isVerified,
        isActiveTarget,
      });
    }

    // 3. Pending Onboarding Applications (4 items across MH & KA for approval queues)
    const appSpecs = [
      { username: 'pilot_app_001', track: OnboardingTrack.MECHANIC_WORKSHOP, name: 'Trimurti Puncture & Air', owner: 'Aniket More', regionId: mh.id, clusterId: mhNashik.id, city: 'Nashik' },
      { username: 'pilot_app_002', track: OnboardingTrack.MECHANIC_WORKSHOP, name: 'Kothrud Express Garage', owner: 'Pravin Shinde', regionId: mh.id, clusterId: mhPune.id, city: 'Pune' },
      { username: 'pilot_app_003', track: OnboardingTrack.DEALER_PARTNERSHIP, name: 'Godavari Wheels & Spares', owner: 'Vikas Patil', regionId: mh.id, clusterId: mhNashik.id, city: 'Nashik' },
      { username: 'pilot_app_004', track: OnboardingTrack.DEALER_PARTNERSHIP, name: 'Jayanagar Moto Distributors', owner: 'Arjun Gowda', regionId: ka.id, clusterId: kaBlr.id, city: 'Bengaluru' },
    ];
    for (const app of appSpecs) {
      let u = await prisma.user.findUnique({ where: { username: app.username } });
      if (!u) {
        u = await prisma.user.create({
          data: {
            username: app.username,
            displayName: app.owner,
            emailNormalized: `${app.username}@synthetic.udaan.local`,
            passwordHash: pwHash,
            isActive: true,
            isDemoSeed: true,
          },
        });
      }
      const existingApp = await prisma.onboardingApplication.findFirst({ where: { userId: u.id } });
      if (!existingApp) {
        await prisma.onboardingApplication.create({
          data: {
            userId: u.id,
            track: app.track,
            status: OnboardingApplicationStatus.PENDING_REVIEW,
            regionId: app.regionId,
            clusterId: app.clusterId,
            businessName: app.name,
            ownerName: app.owner,
            contactPhoneNormalized: '9820199001',
            workshopCategory: app.track === OnboardingTrack.MECHANIC_WORKSHOP ? WorkshopCategory.INDEPENDENT_TWO_WHEELER_MECHANIC : null,
            stockingType: app.track === OnboardingTrack.MECHANIC_WORKSHOP ? StockingType.NON_STOCKING : null,
            locationTier: LocationTier.URBAN,
            city: app.city,
            addressLine: 'Main Market Road',
          },
        });
      }
    }

    // 4. Augment Regional Budgets cleanly via BudgetLedger ADJUST
    const mhBudget = mh.budgets[0];
    const kaBudget = ka.budgets[0];
    let mhAvail = mhBudget.allocatedPaise - mhBudget.reservedPaise - mhBudget.committedPaise - mhBudget.spentPaise;
    let kaAvail = kaBudget.allocatedPaise - kaBudget.reservedPaise - kaBudget.committedPaise - kaBudget.spentPaise;
    const existingAdj = await prisma.budgetLedger.findFirst({
      where: { budgetId: mhBudget.id, notes: 'Pilot dataset synthetic budget provisioning' },
    });
    if (!existingAdj) {
      mhAvail += mhAdjustPaise;
      await prisma.budget.update({
        where: { id: mhBudget.id },
        data: { allocatedPaise: { increment: mhAdjustPaise } },
      });
      await prisma.budgetLedger.create({
        data: {
          budgetId: mhBudget.id,
          eventType: BudgetLedgerEventType.ADJUST,
          amountPaise: mhAdjustPaise,
          balanceAfterPaise: mhAvail,
          actorId: adminMh.id,
          referenceType: 'Budget',
          referenceId: mhBudget.id,
          notes: 'Pilot dataset synthetic budget provisioning',
        },
      });
      kaAvail += kaAdjustPaise;
      await prisma.budget.update({
        where: { id: kaBudget.id },
        data: { allocatedPaise: { increment: kaAdjustPaise } },
      });
      await prisma.budgetLedger.create({
        data: {
          budgetId: kaBudget.id,
          eventType: BudgetLedgerEventType.ADJUST,
          amountPaise: kaAdjustPaise,
          balanceAfterPaise: kaAvail,
          actorId: adminKa.id,
          referenceType: 'Budget',
          referenceId: kaBudget.id,
          notes: 'Pilot dataset synthetic budget provisioning',
        },
      });
    }

    // 5. Create 78 Equipment Support Requests (12 SUBMITTED, 8 UNDER_REVIEW, 10 APPROVED/ORDERED, 6 IN_TRANSIT/AT_DEALER, 42 DELIVERED/UTILIZATION_REVIEWED)
    const verifiedPilotWs = pilotWorkshops.filter((w) => w.isVerified);
    const smallCat = catalogItems[0]; // lowest unit price (~₹450–₹750)
    const requestStatuses: BenefitRequestStatus[] = [
      ...Array(12).fill(BenefitRequestStatus.SUBMITTED),
      ...Array(8).fill(BenefitRequestStatus.UNDER_REVIEW),
      ...Array(5).fill(BenefitRequestStatus.APPROVED),
      ...Array(5).fill(BenefitRequestStatus.ORDERED),
      ...Array(3).fill(BenefitRequestStatus.IN_TRANSIT),
      ...Array(3).fill(BenefitRequestStatus.AT_DEALER),
      ...Array(30).fill(BenefitRequestStatus.DELIVERED),
      ...Array(12).fill(BenefitRequestStatus.UTILIZATION_REVIEWED),
    ];

    const mhProcAllocIds: string[] = [];
    const kaProcAllocIds: string[] = [];

    for (let idx = 0; idx < requestStatuses.length; idx++) {
      const ws = verifiedPilotWs[idx % verifiedPilotWs.length];
      const st = requestStatuses[idx];
      const cat = catalogItems[idx % Math.min(3, catalogItems.length)];
      const reason = `PLT-REQ-${String(idx + 1).padStart(3, '0')}: Workshop functional tool requirement`;
      const existingReq = await prisma.benefitRequest.findFirst({ where: { reason } });
      if (existingReq) continue;

      const req = await prisma.benefitRequest.create({
        data: {
          workshopId: ws.id,
          catalogItemId: cat.id,
          catalogVersion: cat.currentVersion,
          requestedUnitPricePaise: cat.unitPricePaise,
          quantity: 1,
          requestedTotalPaise: cat.unitPricePaise,
          reason,
          expectedUtilization: 'Daily two-wheeler service & tyre safety check',
          expectedBenefit: 'Faster turnaround and accurate pressure/tread servicing',
          status: st,
          submittedById: ws.userId,
          reviewedById: st !== BenefitRequestStatus.SUBMITTED ? fieldPune.id : null,
          approvedById:
            st !== BenefitRequestStatus.SUBMITTED && st !== BenefitRequestStatus.UNDER_REVIEW
              ? ws.regionId === mh.id ? adminMh.id : adminKa.id
              : null,
        },
      });

      if (st !== BenefitRequestStatus.SUBMITTED) {
        const factor = (idx % 5) + 1;
        const n2v = calculateN2VScore({
          need: Math.min(5, 3 + (factor % 3)),
          utilization: Math.min(5, 3 + ((factor + 1) % 3)),
          businessImpact: Math.min(5, 2 + (factor % 4)),
          costEffectiveness: 4,
          priorHistory: 3,
        });
        await prisma.needAssessment.create({
          data: {
            benefitRequestId: req.id,
            assessorId: fieldPune.id,
            need: Math.min(5, 3 + (factor % 3)),
            utilization: Math.min(5, 3 + ((factor + 1) % 3)),
            businessImpact: Math.min(5, 2 + (factor % 4)),
            costEffectiveness: 4,
            priorHistory: 3,
            computedScore: n2v.score,
            priorityBand:
              n2v.score >= 80 ? 'HIGH' : n2v.score >= 60 ? 'STANDARD' : 'LOW',
            rationale: 'Synthetic field N2V assessment for competition dataset',
          },
        });
      }

      if (
        st !== BenefitRequestStatus.SUBMITTED &&
        st !== BenefitRequestStatus.UNDER_REVIEW
      ) {
        const budget = ws.regionId === mh.id ? mhBudget : kaBudget;
        const approverId = ws.regionId === mh.id ? adminMh.id : adminKa.id;
        const alloc = await prisma.benefitAllocation.create({
          data: {
            benefitRequestId: req.id,
            workshopId: ws.id,
            catalogItemId: cat.id,
            catalogVersion: cat.currentVersion,
            unitPricePaise: cat.unitPricePaise,
            quantity: 1,
            approvedTotalPaise: cat.unitPricePaise,
            approvedById: approverId,
            status:
              st === BenefitRequestStatus.APPROVED
                ? 'AWAITING_PROCUREMENT'
                : st === BenefitRequestStatus.ORDERED
                ? 'PO_ISSUED'
                : st === BenefitRequestStatus.IN_TRANSIT
                ? 'IN_TRANSIT'
                : st === BenefitRequestStatus.AT_DEALER
                ? 'AT_DEALER'
                : 'DELIVERED',
          },
        });

        const resStatus =
          st === BenefitRequestStatus.APPROVED
            ? BudgetReservationStatus.RESERVED
            : st === BenefitRequestStatus.ORDERED ||
              st === BenefitRequestStatus.IN_TRANSIT ||
              st === BenefitRequestStatus.AT_DEALER
            ? BudgetReservationStatus.COMMITTED
            : BudgetReservationStatus.SPENT;

        await prisma.budgetReservation.create({
          data: {
            budget: { connect: { id: budget.id } },
            allocation: { connect: { id: alloc.id } },
            amountPaise: cat.unitPricePaise,
            status: resStatus,
          },
        });

        if (ws.regionId === mh.id) mhAvail -= cat.unitPricePaise;
        else kaAvail -= cat.unitPricePaise;
        const balAfter = ws.regionId === mh.id ? mhAvail : kaAvail;

        if (resStatus === BudgetReservationStatus.RESERVED) {
          await prisma.budget.update({ where: { id: budget.id }, data: { reservedPaise: { increment: cat.unitPricePaise } } });
          await prisma.budgetLedger.create({ data: { budgetId: budget.id, eventType: BudgetLedgerEventType.RESERVE, amountPaise: cat.unitPricePaise, balanceAfterPaise: balAfter, actorId: approverId, referenceType: 'BenefitAllocation', referenceId: alloc.id } });
        } else if (resStatus === BudgetReservationStatus.COMMITTED) {
          await prisma.budget.update({ where: { id: budget.id }, data: { committedPaise: { increment: cat.unitPricePaise } } });
          await prisma.budgetLedger.create({ data: { budgetId: budget.id, eventType: BudgetLedgerEventType.RESERVE, amountPaise: cat.unitPricePaise, balanceAfterPaise: balAfter, actorId: approverId, referenceType: 'BenefitAllocation', referenceId: alloc.id } });
          await prisma.budgetLedger.create({ data: { budgetId: budget.id, eventType: BudgetLedgerEventType.COMMIT, amountPaise: cat.unitPricePaise, balanceAfterPaise: balAfter, actorId: approverId, referenceType: 'BenefitAllocation', referenceId: alloc.id } });
        } else {
          await prisma.budget.update({ where: { id: budget.id }, data: { spentPaise: { increment: cat.unitPricePaise } } });
          await prisma.budgetLedger.create({ data: { budgetId: budget.id, eventType: BudgetLedgerEventType.RESERVE, amountPaise: cat.unitPricePaise, balanceAfterPaise: balAfter, actorId: approverId, referenceType: 'BenefitAllocation', referenceId: alloc.id } });
          await prisma.budgetLedger.create({ data: { budgetId: budget.id, eventType: BudgetLedgerEventType.COMMIT, amountPaise: cat.unitPricePaise, balanceAfterPaise: balAfter, actorId: approverId, referenceType: 'BenefitAllocation', referenceId: alloc.id } });
          await prisma.budgetLedger.create({ data: { budgetId: budget.id, eventType: BudgetLedgerEventType.SPEND, amountPaise: cat.unitPricePaise, balanceAfterPaise: balAfter, actorId: approverId, referenceType: 'BenefitAllocation', referenceId: alloc.id } });
        }

        if (st !== BenefitRequestStatus.APPROVED) {
          if (ws.regionId === mh.id) mhProcAllocIds.push(alloc.id);
          else kaProcAllocIds.push(alloc.id);
        }

        // Create shipments/handovers/utilization for IN_TRANSIT, AT_DEALER, DELIVERED, UTILIZATION_REVIEWED
        if (
          st === BenefitRequestStatus.IN_TRANSIT ||
          st === BenefitRequestStatus.AT_DEALER ||
          st === BenefitRequestStatus.DELIVERED ||
          st === BenefitRequestStatus.UTILIZATION_REVIEWED
        ) {
          const shipStatus =
            st === BenefitRequestStatus.IN_TRANSIT
              ? ShipmentStatus.IN_TRANSIT
              : ShipmentStatus.RECEIVED;

          const ship = await prisma.shipment.create({
            data: {
              shipmentNumber: `PLT-SHP-${String(idx + 1).padStart(4, '0')}`,
              distributorId: distributor.id,
              dealerHubId: ws.dealerHubId,
              regionId: ws.regionId,
              status: shipStatus,
              trackingRef: `TRK-PLT-2026-${String(idx + 1).padStart(3, '0')}`,
              createdById: distMh.id,
              dispatchedAt: new Date(Date.now() - 5 * 86400_000),
              receivedAt: shipStatus === ShipmentStatus.RECEIVED ? new Date(Date.now() - 2 * 86400_000) : null,
              receivedById: shipStatus === ShipmentStatus.RECEIVED ? dealerPune.id : null,
              items: {
                create: { allocationId: alloc.id, catalogItemId: cat.id, quantity: 1 },
              },
            },
          });

          if (
            st === BenefitRequestStatus.DELIVERED ||
            st === BenefitRequestStatus.UTILIZATION_REVIEWED
          ) {
            await prisma.equipmentHandover.create({
              data: {
                allocationId: alloc.id,
                workshopId: ws.id,
                dealerHubId: ws.dealerHubId,
                catalogItemId: cat.id,
                quantity: 1,
                status: HandoverStatus.DELIVERED,
                initiatedById: dealerPune.id,
                acknowledgedById: ws.userId,
                acknowledgedAt: new Date(Date.now() - 86400_000),
                evidenceNotes: `Delivered against ${ship.shipmentNumber}`,
              },
            });

            if (st === BenefitRequestStatus.UTILIZATION_REVIEWED) {
              await prisma.utilizationReview.create({
                data: {
                  allocationId: alloc.id,
                  workshopId: ws.id,
                  status: UtilizationReviewStatus.COMPLETED,
                  dueDate: new Date(Date.now() + 30 * 86400_000),
                  equipmentCondition: EquipmentCondition.GOOD,
                  isInUse: true,
                  usageFrequency: 'DAILY',
                  timeSavingsNotes: 'Saves ~8 minutes per two-wheeler tyre check',
                  assessorId: fieldPune.id,
                  source: AssessmentSource.VERIFIED_FIELD,
                  completedAt: new Date(),
                },
              });
            }
          }
        }
      }
    }

    // Create reconciled ProcurementBatch + PurchaseOrder + GoodsReceipt + SupplierInvoice + InventoryBalance for MH & KA
    for (const [label, regId, budgetId, allocIds, actorId] of [
      ['MH', mh.id, mhBudget.id, mhProcAllocIds, adminMh.id],
      ['KA', ka.id, kaBudget.id, kaProcAllocIds, adminKa.id],
    ] as const) {
      if (allocIds.length === 0) continue;
      const batchCode = `PLT-BATCH-${label}-01`;
      const existingBatch = await prisma.procurementBatch.findUnique({ where: { batchCode } });
      if (!existingBatch) {
        const allocRows = await prisma.benefitAllocation.findMany({ where: { id: { in: [...allocIds] } } });
        const totalPaise = allocRows.reduce((s, a) => s + a.approvedTotalPaise, 0);
        const batch = await prisma.procurementBatch.create({
          data: {
            batchCode,
            regionId: regId,
            budgetId,
            status: ProcurementBatchStatus.COMPLETED,
            totalQuantity: allocRows.length,
            totalAmountPaise: totalPaise,
            createdById: actorId,
            items: {
              create: allocRows.map((a) => ({
                allocationId: a.id,
                catalogItemId: a.catalogItemId,
                quantity: a.quantity,
                unitPricePaise: a.unitPricePaise,
                totalAmountPaise: a.approvedTotalPaise,
              })),
            },
          },
        });
        const po = await prisma.purchaseOrder.create({
          data: {
            poNumber: `PLT-PO-${label}-001`,
            batchId: batch.id,
            supplierId: supplier.id,
            distributorId: distributor.id,
            regionId: regId,
            budgetId,
            status: PurchaseOrderStatus.RECONCILED,
            totalAmountPaise: totalPaise,
            expectedDeliveryDate: new Date(Date.now() + 7 * 86400_000),
            createdById: actorId,
            confirmedById: actorId,
            confirmedAt: new Date(Date.now() - 7 * 86400_000),
            items: {
              create: [{ catalogItemId: smallCat.id, quantity: allocRows.length, unitPricePaise: smallCat.unitPricePaise, totalAmountPaise: totalPaise }],
            },
          },
          include: { items: true },
        });
        await prisma.goodsReceipt.create({
          data: {
            receiptNumber: `PLT-GRN-${label}-001`,
            purchaseOrderId: po.id,
            distributorId: distributor.id,
            receivedById: distMh.id,
            notes: 'Synthetic pilot warehouse receipt reconciled with PO',
            items: {
              create: [{
                purchaseOrderItemId: po.items[0].id,
                catalogItemId: smallCat.id,
                receivedQuantity: allocRows.length,
                acceptedQuantity: allocRows.length,
                rejectedQuantity: 0,
              }],
            },
          },
        });
        await prisma.supplierInvoice.create({
          data: {
            invoiceNumber: `PLT-INV-${label}-001`,
            purchaseOrderId: po.id,
            supplierId: supplier.id,
            amountPaise: totalPaise,
            reconciledById: actorId,
          },
        });
        await prisma.inventoryBalance.upsert({
          where: {
            locationType_locationId_catalogItemId: {
              locationType: 'DISTRIBUTOR',
              locationId: distributor.id,
              catalogItemId: smallCat.id,
            },
          },
          update: { onHandQuantity: { increment: 10 } },
          create: {
            locationType: 'DISTRIBUTOR',
            locationId: distributor.id,
            catalogItemId: smallCat.id,
            onHandQuantity: 10,
            reservedQuantity: 0,
          },
        });
      }
    }

    // 6. 65 Trained Mechanics (LearningProgress + Quiz + Practical + Recognition)
    const mod = learningModules[0];
    if (mod) {
      for (let i = 0; i < Math.min(65, verifiedPilotWs.length); i++) {
        const ws = verifiedPilotWs[i];
        const existingAward = await prisma.recognitionAward.findFirst({
          where: { workshopId: ws.id, userId: ws.userId },
        });
        if (existingAward) continue;

        await prisma.learningProgress.upsert({
          where: { userId_moduleId: { userId: ws.userId, moduleId: mod.id } },
          update: {},
          create: {
            userId: ws.userId,
            workshopId: ws.id,
            moduleId: mod.id,
            moduleVersion: mod.currentVersion,
            completedCount: mod.lessons.length,
            totalLessons: mod.lessons.length,
            isCompleted: true,
            completedAt: new Date(),
          },
        });
        await prisma.assessmentAttempt.create({
          data: {
            userId: ws.userId,
            workshopId: ws.id,
            moduleId: mod.id,
            moduleVersion: mod.currentVersion,
            scorePct: 100,
            passed: true,
            submittedIndex: [0],
          },
        });
        await prisma.practicalSkillAssessment.create({
          data: {
            workshopId: ws.id,
            userId: ws.userId,
            assessorId: fieldPune.id,
            targetLevel: i < 20 ? RecognitionTier.EXPERT : RecognitionTier.SKILLED,
            outcome: 'COMPETENT',
            rubricScores: { pressureCheck: 5, treadInspection: 5, valveCare: 4, customerCommunication: 5 },
            evidenceNotes: 'Synthetic pilot practical assessment',
          },
        });
        const tier = i < 20 ? RecognitionTier.EXPERT : RecognitionTier.SKILLED;
        const award = await prisma.recognitionAward.create({
          data: {
            workshopId: ws.id,
            userId: ws.userId,
            level: tier,
            policyVersion: policy.version,
            issuedById: ws.regionId === mh.id ? adminMh.id : adminKa.id,
          },
        });
        await prisma.recognitionHistory.create({
          data: {
            awardId: award.id,
            actorId: ws.regionId === mh.id ? adminMh.id : adminKa.id,
            action: 'ISSUED',
            notes: `Synthetic pilot recognition award issued (${tier})`,
          },
        });
        await prisma.professionalIdentityCard.create({
          data: {
            workshopId: ws.id,
            userId: ws.userId,
            publicToken: crypto.randomBytes(12).toString('hex'),
            displayLevel: tier,
          },
        });
      }
    }

    // 7. 96 Verified Attributed Tyre Units (32 verified purchases x 3 units = 96) + 6 PENDING + 18 Referrals
    const product = products[0];
    if (product && allSellers.length > 0) {
      for (let i = 1; i <= 38; i++) {
        const ws = verifiedPilotWs[i % verifiedPilotWs.length];
        const seller = allSellers[i % allSellers.length];
        const invNorm = `PLT-TYRE-INV-2026-${String(i).padStart(4, '0')}`;
        const existingPur = await prisma.tyrePurchase.findFirst({
          where: { invoiceNumberNormalized: invNorm },
        });
        if (existingPur) continue;

        const isVerifiedPur = i <= 32;
        const units = 3;
        const ref = await prisma.referral.create({
          data: {
            workshopId: ws.id,
            createdById: ws.userId,
            tokenHash: crypto.randomBytes(32).toString('hex'),
            shortCode: `PLT${String(i).padStart(5, '0')}`,
            vehicleCategory: TyreVehicleCategory.SCOOTER,
            requestedProductId: product.id,
            preferredDealerHubId: ws.dealerHubId,
            status: isVerifiedPur ? ReferralStatus.VERIFIED : ReferralStatus.PRESENTED,
            expiresAt: new Date(Date.now() + 14 * 86400_000),
          },
        });

        const pur = await prisma.tyrePurchase.create({
          data: {
            sourceType: i % 3 === 0 ? PurchaseSourceType.STOCKING_SELF_SALE : PurchaseSourceType.NON_STOCKING_REFERRAL,
            workshopId: ws.id,
            sellerId: seller.id,
            referralId: ref.id,
            invoiceNumberRaw: invNorm,
            invoiceNumberNormalized: invNorm,
            financialYear: 'FY2026-27',
            invoiceDate: new Date(Date.now() - (i % 20) * 86400_000),
            totalAmountPaise: product.indicativePricePaise * units,
            totalTyreUnits: units,
            status: isVerifiedPur ? PurchaseStatus.VERIFIED : PurchaseStatus.PENDING_VERIFICATION,
            submittedById: dealerPune.id,
            items: {
              create: {
                productId: product.id,
                quantity: units,
                unitPricePaise: product.indicativePricePaise,
                lineTotalPaise: product.indicativePricePaise * units,
              },
            },
          },
        });

        if (isVerifiedPur) {
          const revId = ws.regionId === mh.id ? adminMh.id : adminKa.id;
          await prisma.purchaseVerification.create({
            data: {
              purchaseId: pur.id,
              reviewerId: revId,
              decision: PurchaseStatus.VERIFIED,
              notes: 'Synthetic pilot purchase verified',
            },
          });
          await prisma.advocacyEvent.create({
            data: {
              workshopId: ws.id,
              sourceType: pur.sourceType,
              eventType: 'PURCHASE_VERIFIED',
              purchaseId: pur.id,
              referralId: ref.id,
              unitsDelta: units,
              actorId: revId,
            },
          });
        }
      }
    }

    // 8. Support Tickets & Tyre Health Checks
    for (let i = 1; i <= 8; i++) {
      const ws = verifiedPilotWs[i];
      const ticketNumber = `PLT-TKT-${String(i).padStart(4, '0')}`;
      const exists = await prisma.supportTicket.findUnique({ where: { ticketNumber } });
      if (!exists) {
        await prisma.supportTicket.create({
          data: {
            ticketNumber,
            workshopId: ws.id,
            regionId: ws.regionId,
            createdById: ws.userId,
            subject: `Workshop support inquiry #${i}`,
            category: i % 2 === 0 ? 'EQUIPMENT' : 'LEARNING',
            description: 'Synthetic pilot support inquiry for queue demonstration.',
            priority: i <= 2 ? SupportTicketPriority.HIGH : SupportTicketPriority.NORMAL,
            status: i <= 4 ? SupportTicketStatus.OPEN : SupportTicketStatus.RESOLVED,
            resolutionSummary: i > 4 ? 'Resolved by regional support desk' : null,
          },
        });
      }
      await prisma.tyreHealthCheck.create({
        data: {
          workshopId: ws.id,
          recordedById: ws.userId,
          clientOperationId: `plt-thc-${i}`,
          vehicleCategory: TyreVehicleCategory.COMMUTER_MOTORCYCLE,
          tyrePosition: 'REAR',
          pressurePsi: 32,
          outcome: TyreHealthOutcome.NO_OBVIOUS_CONCERNS,
          notes: 'Synthetic brand-neutral tread observation',
        },
      }).catch(() => {});
    }

    const finalCounts = {
      workshops: await prisma.workshop.count(),
      nonStockingWorkshops: await prisma.workshop.count({ where: { stockingType: StockingType.NON_STOCKING } }),
      stockingWorkshops: await prisma.workshop.count({ where: { stockingType: StockingType.STOCKING } }),
      dealerHubs: await prisma.dealerHub.count(),
      benefitRequests: await prisma.benefitRequest.count(),
      trainedMechanics: await prisma.assessmentAttempt.count({ where: { passed: true } }),
      verifiedAttributedUnits: (await prisma.tyrePurchase.aggregate({
        where: { status: PurchaseStatus.VERIFIED },
        _sum: { totalTyreUnits: true },
      }))._sum.totalTyreUnits ?? 0,
    };

    console.log('PILOT_PROVISION_COMPLETE=' + JSON.stringify(finalCounts, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
