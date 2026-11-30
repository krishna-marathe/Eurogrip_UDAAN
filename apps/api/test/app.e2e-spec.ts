import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import {
  AssessmentType,
  EquipmentCondition,
  LocationTier,
  StockingType,
  VerificationStatus,
  WorkshopCategory,
} from '@prisma/client';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Eurogrip Udaan Phase 1 & 2 Integration (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const runSuffix = Date.now().toString().slice(-6);
  const createdWorkshopIds: string[] = [];
  const createdUsernames: string[] = [];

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
    if (createdWorkshopIds.length > 0) {
      await prisma.workshop.deleteMany({
        where: { id: { in: createdWorkshopIds } },
      });
    }
    if (createdUsernames.length > 0) {
      await prisma.user.deleteMany({
        where: { username: { in: createdUsernames } },
      });
    }
    await app.close();
  });

  it('GET /api/v1/health returns DB connected', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.db).toBe('connected');
  });

  it('denies unauthenticated access, blocks CSRF disallowed origin, and invalidates session on logout', async () => {
    await request(app.getHttpServer()).get('/api/v1/users/me').expect(401);
    await request(app.getHttpServer()).get('/api/v1/workshops').expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('Origin', 'https://evil.example.com')
      .send({ username: 'dealer_pune', password: 'UdaanDemo!2026' })
      .expect(403);

    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/v1/auth/login')
      .send({ username: 'dealer_pune', password: 'UdaanDemo!2026' })
      .expect(200);
    await agent.get('/api/v1/users/me').expect(200);

    await agent.post('/api/v1/auth/logout').expect(200);
    await agent.get('/api/v1/users/me').expect(401);
  });

  it('supports non-stocking & stocking registration, duplicate flag, atomic/idempotent/concurrent verification, assessments, and scoped isolation', async () => {
    const dealerPune = request.agent(app.getHttpServer());
    await dealerPune
      .post('/api/v1/auth/login')
      .send({ username: 'dealer_pune', password: 'UdaanDemo!2026' })
      .expect(200);

    const hubsRes = await dealerPune.get('/api/v1/dealer-hubs').expect(200);
    const puneHubId = hubsRes.body.data[0].id as string;

    // 1. Invalid registration payload -> 400
    await dealerPune
      .post('/api/v1/workshops')
      .send({ name: 'Incomplete' })
      .expect(400);

    // 2. Unauthorized dealer trying to create in Nashik hub -> 403
    const nashikHub = await prisma.dealerHub.findUniqueOrThrow({
      where: { code: 'HUB-NASHIK-01' },
    });
    await dealerPune
      .post('/api/v1/workshops')
      .send({
        name: `Cross Hub Test ${runSuffix}`,
        ownerName: 'Test Owner',
        contactPhone: `9899${runSuffix}`,
        category: WorkshopCategory.ROADSIDE_PUNCTURE_SHOP,
        stockingType: StockingType.NON_STOCKING,
        locationTier: LocationTier.URBAN,
        servicesOffered: ['Puncture Repair'],
        workerCount: 1,
        preferredLanguage: 'mr',
        city: 'Nashik',
        addressLine: 'Demo Street',
        dealerHubId: nashikHub.id,
        consentAccepted: true,
      })
      .expect(403);

    // 3. Successful non-stocking workshop registration + provisioned mechanic user
    const mechUsername = `mech_it_${runSuffix}`;
    createdUsernames.push(mechUsername);
    const nonStockPhone = `9811${runSuffix}`;
    const ws1Res = await dealerPune
      .post('/api/v1/workshops')
      .send({
        name: `Integration Puncture ${runSuffix}`,
        ownerName: 'Suresh Demo',
        contactPhone: nonStockPhone,
        category: WorkshopCategory.ROADSIDE_PUNCTURE_SHOP,
        stockingType: StockingType.NON_STOCKING,
        locationTier: LocationTier.URBAN,
        servicesOffered: ['Puncture Repair', 'Air Fill'],
        workerCount: 2,
        preferredLanguage: 'mr',
        city: 'Pune',
        addressLine: 'Demo Chowk, Pune',
        dealerHubId: puneHubId,
        consentAccepted: true,
        mechanicUsername: mechUsername,
      })
      .expect(201);

    const ws1Id = ws1Res.body.workshop.id as string;
    createdWorkshopIds.push(ws1Id);
    expect(ws1Res.body.workshop.stockingType).toBe(StockingType.NON_STOCKING);
    expect(ws1Res.body.workshop.verificationStatus).toBe(
      VerificationStatus.PENDING,
    );
    expect(ws1Res.body.provisionedMechanicUsername).toBe(mechUsername);

    // 4. Successful stocking workshop + duplicate contact flag (not rejected)
    const ws2Res = await dealerPune
      .post('/api/v1/workshops')
      .send({
        name: `Integration Stockist ${runSuffix}`,
        ownerName: 'Mahesh Demo',
        contactPhone: nonStockPhone, // triggers duplicateFlag
        category: WorkshopCategory.TYRE_RETAILER_AND_FITTER,
        stockingType: StockingType.STOCKING,
        locationTier: LocationTier.SEMI_URBAN,
        servicesOffered: ['Tyre Fitment'],
        workerCount: 3,
        preferredLanguage: 'hi',
        city: 'Pune',
        addressLine: 'Demo Highway, Pune',
        dealerHubId: puneHubId,
        consentAccepted: true,
      })
      .expect(201);
    createdWorkshopIds.push(ws2Res.body.workshop.id);
    expect(ws2Res.body.workshop.stockingType).toBe(StockingType.STOCKING);
    expect(ws2Res.body.workshop.duplicateFlag).toBe(true);

    // 5. Newly registered mechanic logs in, cannot self-verify -> 403
    const newMech = request.agent(app.getHttpServer());
    await newMech
      .post('/api/v1/auth/login')
      .send({ username: mechUsername, password: 'UdaanDemo!2026' })
      .expect(200);

    await newMech
      .post(`/api/v1/workshops/${ws1Id}/verify`)
      .send({ decision: VerificationStatus.VERIFIED })
      .expect(403);

    // 6. Concurrent verification by dealer -> exactly 1 GrowthPassport & Influence ID
    const [v1, v2] = await Promise.all([
      dealerPune
        .post(`/api/v1/workshops/${ws1Id}/verify`)
        .send({ decision: VerificationStatus.VERIFIED, notes: 'Verified 1' }),
      dealerPune
        .post(`/api/v1/workshops/${ws1Id}/verify`)
        .send({ decision: VerificationStatus.VERIFIED, notes: 'Verified 2' }),
    ]);
    expect(v1.status).toBe(201);
    expect(v2.status).toBe(201);
    expect(v1.body.workshop.influenceId).toBeTruthy();
    expect(v1.body.workshop.influenceId).toBe(v2.body.workshop.influenceId);
    expect(v1.body.workshop.growthPassport.id).toBe(
      v2.body.workshop.growthPassport.id,
    );

    // Repeated verification returns idempotentReplay: true
    const v3 = await dealerPune
      .post(`/api/v1/workshops/${ws1Id}/verify`)
      .send({ decision: VerificationStatus.VERIFIED })
      .expect(201);
    expect(v3.body.idempotentReplay).toBe(true);

    // 7. Needs assessments (history preserved) + invalid payload check
    const catalogRes = await dealerPune
      .get('/api/v1/equipment/catalog')
      .expect(200);
    const gauge = catalogRes.body.data.find(
      (i: { code: string }) => i.code === 'EQ-PRESSURE-GAUGE',
    );
    const lever = catalogRes.body.data.find(
      (i: { code: string }) => i.code === 'EQ-TYRE-LEVER',
    );

    await dealerPune
      .post(`/api/v1/workshops/${ws1Id}/assessments`)
      .send({ assessmentType: AssessmentType.BASELINE })
      .expect(400);

    await dealerPune
      .post(`/api/v1/workshops/${ws1Id}/assessments`)
      .send({
        assessmentType: AssessmentType.BASELINE,
        activitiesFrequency: {
          punctureRepairsPerWeek: 40,
          tyreChangesPerWeek: 10,
          airChecksPerWeek: 90,
        },
        capabilities: ['Puncture Repair', 'Air Fill'],
        existingTools: [
          {
            equipmentItemId: gauge.id,
            condition: EquipmentCondition.WORN,
            quantity: 1,
          },
        ],
        missingTools: [
          {
            equipmentItemId: lever.id,
            condition: EquipmentCondition.MISSING,
            quantity: 1,
          },
        ],
        priorityRequirements: 'Replacement pressure gauge and tyre levers',
        expectedBenefit: 'Faster tubeless puncture repair',
      })
      .expect(201);

    await newMech
      .post(`/api/v1/workshops/${ws1Id}/assessments`)
      .send({
        assessmentType: AssessmentType.FOLLOW_UP,
        activitiesFrequency: {
          punctureRepairsPerWeek: 45,
          tyreChangesPerWeek: 12,
          airChecksPerWeek: 95,
        },
        capabilities: ['Puncture Repair'],
        existingTools: [],
        missingTools: [],
        priorityRequirements: 'Need tubeless repair kit',
        expectedBenefit: 'Handle tubeless scooters',
      })
      .expect(201);

    // Newly registered mechanic accesses its own Growth Passport & preserved history
    const passportRes = await newMech
      .get(`/api/v1/workshops/${ws1Id}/passport`)
      .expect(200);
    expect(passportRes.body.passport.influenceId).toBe(
      v1.body.workshop.influenceId,
    );
    expect(passportRes.body.passport.assessments).toHaveLength(2);
    expect(passportRes.body.passport.progressPercent).toBe(100);

    // Mechanic ownership isolation: cannot access ws2 passport
    await newMech
      .get(`/api/v1/workshops/${ws2Res.body.workshop.id}/passport`)
      .expect(403);

    // 8. Regional admin territory isolation
    const adminMh = request.agent(app.getHttpServer());
    await adminMh
      .post('/api/v1/auth/login')
      .send({ username: 'admin_mh', password: 'UdaanDemo!2026' })
      .expect(200);
    await adminMh.get(`/api/v1/workshops/${ws1Id}`).expect(200);

    const adminKa = request.agent(app.getHttpServer());
    await adminKa
      .post('/api/v1/auth/login')
      .send({ username: 'admin_ka', password: 'UdaanDemo!2026' })
      .expect(200);
    await adminKa.get(`/api/v1/workshops/${ws1Id}`).expect(403);
    await adminKa.get(`/api/v1/workshops/${ws1Id}/passport`).expect(403);
  }, 30000);
});
