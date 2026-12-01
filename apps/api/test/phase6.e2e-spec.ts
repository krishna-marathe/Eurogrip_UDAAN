import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 6 Intelligence Center, DiD Impact, Financial Simulator & Fraud Control (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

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
    await app.close();
  });

  it('enforces RBAC, scoped analytics, DiD pilot impact, financial scenario versioning, GTM targets, fraud review and CSV export', async () => {
    const mech = request.agent(app.getHttpServer());
    await mech
      .post('/api/v1/auth/login')
      .send({ username: 'mech_pune_ns', password: 'UdaanDemo!2026' })
      .expect(200);

    // Mechanic must be denied access to Intelligence Center
    await mech.get('/api/v1/analytics/overview').expect(403);
    await mech.get('/api/v1/fraud/cases').expect(403);

    const regWest = request.agent(app.getHttpServer());
    await regWest
      .post('/api/v1/auth/login')
      .send({ username: 'admin_mh', password: 'UdaanDemo!2026' })
      .expect(200);

    const natAdmin = request.agent(app.getHttpServer());
    await natAdmin
      .post('/api/v1/auth/login')
      .send({ username: 'admin_national', password: 'UdaanDemo!2026' })
      .expect(200);

    // 1. Overview & Advocacy Analytics
    const overviewRes = await natAdmin.get('/api/v1/analytics/overview').expect(200);
    expect(overviewRes.body.dataClassification).toBe('OPERATIONAL_DB');
    expect(overviewRes.body.scope).toBe('National');
    expect(overviewRes.body.kpis.verifiedEnrolledWorkshops.value).toBeGreaterThanOrEqual(1);

    const regOverviewRes = await regWest.get('/api/v1/analytics/overview').expect(200);
    expect(regOverviewRes.body.scope).toContain('Region-scoped');

    const advRes = await natAdmin.get('/api/v1/analytics/advocacy').expect(200);
    expect(advRes.body.disclaimer).toContain('NOT equivalent to incremental sales');

    // 2. Pilot DiD Impact (seeded PILOT-MH-2026-DEMO)
    const pilotsRes = await natAdmin.get('/api/v1/pilots').expect(200);
    expect(pilotsRes.body.data.length).toBeGreaterThanOrEqual(1);
    const pilotId = pilotsRes.body.data[0].id;

    const didRes = await natAdmin.get(`/api/v1/pilots/${pilotId}/impact`).expect(200);
    expect(didRes.body.impact.status).toBe('COMPUTED');
    expect(didRes.body.impact.rawDifference).toBe(80);
    expect(didRes.body.impact.recommendationShareDiffPp).toBe(10);

    // 3. Financial Scenario Calculation & Saving (Regional Admin cannot save, National Admin can)
    const simRes = await regWest
      .post('/api/v1/financial-scenarios/calculate')
      .send({
        enrolledWorkshops: 10000,
        activeParticipationRate: 0.7,
        incrementalTyresPerActive: 10,
        exposureFactor: 1,
        realizationPerTyrePaise: 150000,
        contributionPerTyrePaise: 20000,
        variableCostPerEnrolledPaise: 110000,
        fixedCostPaise: 300000000,
      })
      .expect(201);
    expect(simRes.body.affordabilityBenchmark.affordableWorkshops).toBe(29090);

    await regWest
      .post('/api/v1/financial-scenarios')
      .send({
        name: 'Unauthorized Reg Scenario',
        enrolledWorkshops: 5000,
        activeParticipationRate: 0.7,
        incrementalTyresPerActive: 10,
        exposureFactor: 1,
        realizationPerTyrePaise: 150000,
        contributionPerTyrePaise: 20000,
        variableCostPerEnrolledPaise: 110000,
        fixedCostPaise: 300000000,
      })
      .expect(403);

    const saveRes = await natAdmin
      .post('/api/v1/financial-scenarios')
      .send({
        name: 'E2E Test Scenario',
        enrolledWorkshops: 12000,
        activeParticipationRate: 0.75,
        incrementalTyresPerActive: 12,
        exposureFactor: 1,
        realizationPerTyrePaise: 150000,
        contributionPerTyrePaise: 20000,
        variableCostPerEnrolledPaise: 110000,
        fixedCostPaise: 300000000,
      })
      .expect(201);
    expect(saveRes.body.scenario.name).toBe('E2E Test Scenario');

    // 4. Program Targets & Expansion Readiness
    const targetsRes = await natAdmin.get('/api/v1/program-targets').expect(200);
    expect(targetsRes.body.targets.length).toBe(12);

    const gatesRes = await natAdmin.get('/api/v1/expansion-readiness').expect(200);
    expect(gatesRes.body.gates.length).toBe(5);

    // 5. Fraud Case Review + Audit Log
    const fraudListRes = await regWest.get('/api/v1/fraud/cases').expect(200);
    expect(fraudListRes.body.data.length).toBeGreaterThanOrEqual(1);
    const caseId = fraudListRes.body.data[0].id;

    const reviewRes = await regWest
      .post(`/api/v1/fraud/cases/${caseId}/review`)
      .send({
        decision: 'UNDER_REVIEW',
        notes: 'Assigned to Pune cluster lead for physical check.',
      })
      .expect(201);
    expect(reviewRes.body.fraudCase.status).toBe('UNDER_REVIEW');

    // 6. CSV Export + Export Audit
    const csvRes = await natAdmin
      .get('/api/v1/reports/export?reportType=workshops')
      .expect(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('InfluenceID,WorkshopName');

    const auditCount = await prisma.reportExportAudit.count();
    expect(auditCount).toBeGreaterThanOrEqual(1);
  });
});
