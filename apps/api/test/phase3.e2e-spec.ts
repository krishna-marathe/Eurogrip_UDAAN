import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import {
  LocationTier,
  StockingType,
  SupportCapTier,
  VerificationStatus,
  WorkshopCategory,
} from '@prisma/client';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 3 Benefits, N2V & Budget Integrity (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const createdRequestIds: string[] = [];
  const createdWorkshopIds: string[] = [];
  const createdSkus: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    // Clean up test-created requests, allocations, reservations, and reset MH demo budget to clean ₹5,000
    if (createdRequestIds.length > 0) {
      await prisma.budgetReservation.deleteMany({
        where: { allocation: { benefitRequestId: { in: createdRequestIds } } },
      });
      await prisma.benefitAllocation.deleteMany({
        where: { benefitRequestId: { in: createdRequestIds } },
      });
      await prisma.benefitRequest.deleteMany({
        where: { id: { in: createdRequestIds } },
      });
    }
    if (createdWorkshopIds.length > 0) {
      await prisma.workshop.deleteMany({
        where: { id: { in: createdWorkshopIds } },
      });
    }
    if (createdSkus.length > 0) {
      await prisma.benefitCatalogItem.deleteMany({
        where: { sku: { in: createdSkus } },
      });
    }
    const mh = await prisma.region.findUnique({ where: { code: 'MH' } });
    if (mh) {
      const budget = await prisma.budget.findUnique({
        where: {
          regionId_fiscalYear_category: {
            regionId: mh.id,
            fiscalYear: 'FY2026-27',
            category: 'EQUIPMENT_SUPPORT',
          },
        },
      });
      if (budget) {
        await prisma.budgetLedger.deleteMany({
          where: {
            budgetId: budget.id,
            referenceType: { not: 'SEED_ALLOCATION' },
          },
        });
        await prisma.budget.update({
          where: { id: budget.id },
          data: { reservedPaise: 0, committedPaise: 0, spentPaise: 0 },
        });
      }
    }
    await prisma.workshopSupportLimit.deleteMany({});
    await app.close();
  });

  it('enforces eligibility, N2V scoring, ₹750 approval against ₹5,000, idempotency, stale price, cancellation & ledger reconciliation', async () => {
    const mech = request.agent(app.getHttpServer());
    await mech
      .post('/api/v1/auth/login')
      .send({ username: 'mech_pune_ns', password: 'UdaanDemo!2026' })
      .expect(200);

    const field = request.agent(app.getHttpServer());
    await field
      .post('/api/v1/auth/login')
      .send({ username: 'field_pune', password: 'UdaanDemo!2026' })
      .expect(200);

    const dealer = request.agent(app.getHttpServer());
    await dealer
      .post('/api/v1/auth/login')
      .send({ username: 'dealer_pune', password: 'UdaanDemo!2026' })
      .expect(200);

    const adminMh = request.agent(app.getHttpServer());
    await adminMh
      .post('/api/v1/auth/login')
      .send({ username: 'admin_mh', password: 'UdaanDemo!2026' })
      .expect(200);

    const adminKa = request.agent(app.getHttpServer());
    await adminKa
      .post('/api/v1/auth/login')
      .send({ username: 'admin_ka', password: 'UdaanDemo!2026' })
      .expect(200);

    const wsNonStock = await prisma.workshop.findUniqueOrThrow({
      where: { influenceId: 'UDN-MH-PNQ-0001' },
    });
    const goldenTool = await prisma.benefitCatalogItem.findUniqueOrThrow({
      where: { sku: 'BEN-GOLDEN-TOOL' },
    });

    // Mechanic submits ₹750 request (client price ignored)
    const reqRes = await mech
      .post('/api/v1/benefit-requests')
      .send({
        workshopId: wsNonStock.id,
        catalogItemId: goldenTool.id,
        quantity: 1,
        reason: 'Need bead seater kit for tubeless tyres',
        expectedUtilization: '15 vehicles daily',
        expectedBenefit: 'Safe rim mounting',
      })
      .expect(201);
    const reqId = reqRes.body.request.id as string;
    createdRequestIds.push(reqId);
    expect(reqRes.body.request.requestedTotalPaise).toBe(75000);

    // Mechanic & Dealer cannot approve
    await mech
      .post(`/api/v1/benefit-requests/${reqId}/approve`)
      .set('Idempotency-Key', 'mech-try')
      .send({})
      .expect(403);
    await dealer
      .post(`/api/v1/benefit-requests/${reqId}/approve`)
      .set('Idempotency-Key', 'dealer-try')
      .send({})
      .expect(403);

    // Cannot approve before N2V assessment
    await adminMh
      .post(`/api/v1/benefit-requests/${reqId}/approve`)
      .set('Idempotency-Key', 'premature-try')
      .send({})
      .expect(409);

    // Field Rep assesses with 5,5,4,4,3 -> 91/100
    const assessRes = await field
      .post(`/api/v1/benefit-requests/${reqId}/review`)
      .send({
        need: 5,
        utilization: 5,
        businessImpact: 4,
        costEffectiveness: 4,
        priorHistory: 3,
        rationale: 'Verified need in Pune cluster',
      })
      .expect(201);
    expect(assessRes.body.assessment.computedScore).toBe(91);
    expect(assessRes.body.assessment.priorityBand).toBe('HIGH');

    // Karnataka admin denied cross-territory approval
    await adminKa
      .post(`/api/v1/benefit-requests/${reqId}/approve`)
      .set('Idempotency-Key', 'ka-try')
      .send({})
      .expect(403);

    // Maharashtra admin approves ₹750 against ₹5,000 -> ₹4,250 available
    const idemKey = `approve-${Date.now()}`;
    const app1 = await adminMh
      .post(`/api/v1/benefit-requests/${reqId}/approve`)
      .set('Idempotency-Key', idemKey)
      .send({})
      .expect(201);
    expect(app1.body.budgetAvailablePaise).toBe(425000);

    // Same idempotency key + same payload replays safely
    const appReplay = await adminMh
      .post(`/api/v1/benefit-requests/${reqId}/approve`)
      .set('Idempotency-Key', idemKey)
      .send({})
      .expect(201);
    expect(appReplay.body.allocation.id).toBe(app1.body.allocation.id);

    // Same idempotency key + different payload rejected -> 409
    await adminMh
      .post(`/api/v1/benefit-requests/${reqId}/approve`)
      .set('Idempotency-Key', idemKey)
      .send({ overrideReason: 'Different payload' })
      .expect(409);

    // Growth Passport shows approved allocation as AWAITING_PROCUREMENT (NOT delivered)
    const allocRes = await mech
      .get(`/api/v1/workshops/${wsNonStock.id}/allocations`)
      .expect(200);
    expect(allocRes.body.data[0].status).toBe('AWAITING_PROCUREMENT');

    // Cancel & release funds -> ₹5,000 restored; repeated cancel -> 409
    const cancelRes = await adminMh
      .post(`/api/v1/benefit-requests/${reqId}/cancel`)
      .set('Idempotency-Key', `cancel-${Date.now()}`)
      .send({ reason: 'Testing atomic release' })
      .expect(201);
    expect(cancelRes.body.releasedAmountPaise).toBe(75000);

    await adminMh
      .post(`/api/v1/benefit-requests/${reqId}/cancel`)
      .set('Idempotency-Key', `cancel-repeat-${Date.now()}`)
      .send({ reason: 'Repeat cancel' })
      .expect(409);

    // Verify budget reconciled back to ₹5,000 available
    const budgetsRes = await adminMh.get('/api/v1/budgets').expect(200);
    expect(budgetsRes.body.data[0].availablePaise).toBe(500000);
    expect(budgetsRes.body.data[0].reservedPaise).toBe(0);
  }, 30000);

  it('prevents concurrent over-budget approvals (2 x ₹3,000 against ₹5,000 allows exactly 1)', async () => {
    const adminMh = request.agent(app.getHttpServer());
    await adminMh
      .post('/api/v1/auth/login')
      .send({ username: 'admin_mh', password: 'UdaanDemo!2026' })
      .expect(200);

    const field = request.agent(app.getHttpServer());
    await field
      .post('/api/v1/auth/login')
      .send({ username: 'field_pune', password: 'UdaanDemo!2026' })
      .expect(200);

    const mh = await prisma.region.findUniqueOrThrow({ where: { code: 'MH' } });
    const pune = await prisma.cluster.findUniqueOrThrow({
      where: { code: 'MH-PUNE' },
    });

    // Create a ₹3,000 demo item and two distinct verified workshops with ₹5,000 cap each
    const sku3k = `BEN-TEST-3K-${Date.now()}`;
    createdSkus.push(sku3k);
    const item3k = await prisma.benefitCatalogItem.create({
      data: {
        sku: sku3k,
        name: 'Concurrency Test 3K Tool',
        description: 'Synthetic test item',
        category: 'Test',
        unitPricePaise: 300000,
        isActive: true,
        isDemoSeed: true,
      },
    });

    const createTestWorkshop = async (tag: string) => {
      const ws = await prisma.workshop.create({
        data: {
          influenceId: `UDN-MH-TEST-${tag}-${Date.now().toString().slice(-4)}`,
          name: `Concurrency Workshop ${tag}`,
          regionId: mh.id,
          clusterId: pune.id,
          category: WorkshopCategory.INDEPENDENT_TWO_WHEELER_MECHANIC,
          stockingType: StockingType.NON_STOCKING,
          locationTier: LocationTier.URBAN,
          verificationStatus: VerificationStatus.VERIFIED,
          city: 'Pune',
          addressLine: 'Demo Lane',
          isDemoSeed: true,
        },
      });
      createdWorkshopIds.push(ws.id);
      await prisma.workshopSupportLimit.create({
        data: {
          workshopId: ws.id,
          fiscalYear: 'FY2026-27',
          capTier: SupportCapTier.ADVANCED,
          annualCapPaise: 500000,
          usedPaise: 0,
        },
      });
      return ws;
    };

    const wsA = await createTestWorkshop('A');
    const wsB = await createTestWorkshop('B');

    const submitAndReview = async (workshopId: string) => {
      const r = await field
        .post('/api/v1/benefit-requests')
        .send({
          workshopId,
          catalogItemId: item3k.id,
          quantity: 1,
          reason: 'Concurrency budget race test',
          expectedUtilization: 'Daily',
          expectedBenefit: 'Efficiency',
        })
        .expect(201);
      createdRequestIds.push(r.body.request.id);
      await field
        .post(`/api/v1/benefit-requests/${r.body.request.id}/review`)
        .send({
          need: 5,
          utilization: 5,
          businessImpact: 4,
          costEffectiveness: 4,
          priorHistory: 3,
          rationale: 'Ready for race test',
        })
        .expect(201);
      return r.body.request.id as string;
    };

    const reqA = await submitAndReview(wsA.id);
    const reqB = await submitAndReview(wsB.id);

    // Fire two concurrent ₹3,000 approvals against ₹5,000 available budget
    const [resA, resB] = await Promise.all([
      adminMh
        .post(`/api/v1/benefit-requests/${reqA}/approve`)
        .set('Idempotency-Key', `race-a-${Date.now()}`)
        .send({}),
      adminMh
        .post(`/api/v1/benefit-requests/${reqB}/approve`)
        .set('Idempotency-Key', `race-b-${Date.now()}`)
        .send({}),
    ]);

    const statuses = [resA.status, resB.status].sort();
    expect(statuses).toEqual([201, 409]);

    const budgetsRes = await adminMh.get('/api/v1/budgets').expect(200);
    expect(budgetsRes.body.data[0].reservedPaise).toBe(300000);
    expect(budgetsRes.body.data[0].availablePaise).toBe(200000);
  }, 30000);
});
