import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 7 Recognition, Learning, Tyre Health, Support & Engagement Analytics (e2e)', () => {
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

  it('enforces learning server grading, non-self-certification, recognition progression, tyre-health neutrality, support workflow & engagement analytics', async () => {
    const mech = request.agent(app.getHttpServer());
    await mech
      .post('/api/v1/auth/login')
      .send({ username: 'mech_pune_ns', password: 'UdaanDemo!2026' })
      .expect(200);

    const fieldRep = request.agent(app.getHttpServer());
    await fieldRep
      .post('/api/v1/auth/login')
      .send({ username: 'field_pune', password: 'UdaanDemo!2026' })
      .expect(200);

    const adminMh = request.agent(app.getHttpServer());
    await adminMh
      .post('/api/v1/auth/login')
      .send({ username: 'admin_mh', password: 'UdaanDemo!2026' })
      .expect(200);

    const ws = await prisma.workshop.findUniqueOrThrow({
      where: { influenceId: 'UDN-MH-PNQ-0001' },
    });
    const mechUser = await prisma.user.findUniqueOrThrow({
      where: { username: 'mech_pune_ns' },
    });

    // 1. Learning modules do not expose correctIndex; server grades quizzes
    const modsRes = await mech
      .get(`/api/v1/learning/modules?workshopId=${ws.id}`)
      .expect(200);
    const reqSkilled = modsRes.body.modules.filter(
      (m: { isRequiredFor: string | null }) => m.isRequiredFor === 'SKILLED',
    );
    expect(reqSkilled.length).toBeGreaterThanOrEqual(2);
    expect(reqSkilled[0].questions[0].correctIndex).toBeUndefined();

    // Complete required SKILLED modules via quiz
    for (const mod of reqSkilled) {
      await mech
        .post(`/api/v1/learning/modules/${mod.id}/quiz`)
        .send({
          workshopId: ws.id,
          answers: mod.questions.map(() => 0),
        })
        .expect(201);
    }

    // 2. Mechanic cannot self-certify or issue recognition -> 403
    await mech
      .post('/api/v1/learning/practical-assessments')
      .send({
        userId: mechUser.id,
        workshopId: ws.id,
        targetLevel: 'SKILLED',
        outcome: 'COMPETENT',
        rubricScores: { pressureCheck: 5 },
        evidenceNotes: 'Self attempt',
      })
      .expect(403);

    // 3. Cannot issue SKILLED before authorized practical assessment -> 400
    await fieldRep
      .post('/api/v1/recognition/issue')
      .send({ workshopId: ws.id, userId: mechUser.id, level: 'SKILLED' })
      .expect(400);

    // 4. Field assessor records COMPETENT practical -> issue SKILLED -> duplicate blocked (409)
    await fieldRep
      .post('/api/v1/learning/practical-assessments')
      .send({
        userId: mechUser.id,
        workshopId: ws.id,
        targetLevel: 'SKILLED',
        outcome: 'COMPETENT',
        rubricScores: { pressureCheck: 5, treadInspection: 5 },
        evidenceNotes: 'Verified on-site inspection',
      })
      .expect(201);

    const recRes = await fieldRep
      .post('/api/v1/recognition/issue')
      .send({ workshopId: ws.id, userId: mechUser.id, level: 'SKILLED' })
      .expect(201);
    expect(recRes.body.award.level).toBe('SKILLED');

    await fieldRep
      .post('/api/v1/recognition/issue')
      .send({ workshopId: ws.id, userId: mechUser.id, level: 'SKILLED' })
      .expect(409);

    // Revocation audit trail (admin_mh)
    const revRes = await adminMh
      .post(`/api/v1/recognition/${recRes.body.award.id}/revoke`)
      .send({ reason: 'Phase 8.1 audit revocation verification' })
      .expect(201);
    expect(revRes.body.award.status).toBe('REVOKED');
    expect(revRes.body.award.history.some((h: { action: string }) => h.action === 'REVOKED')).toBe(true);

    // 5. Public identity endpoint exposes scoped card without private PII
    const wsRec = await mech
      .get(`/api/v1/workshops/${ws.id}/recognition`)
      .expect(200);
    const cardToken = wsRec.body.cards[0].publicToken;
    const pubIdRes = await request(app.getHttpServer())
      .get(`/api/v1/public/identity/${cardToken}`)
      .expect(200);
    expect(pubIdRes.headers['cache-control']).toBe('no-store');
    expect(pubIdRes.body.influenceId).toBe('UDN-MH-PNQ-0001');

    // 6. Tyre Health Check is brand-neutral and idempotent; does not create referrals or sales
    const referralsBefore = await prisma.referral.count({
      where: { workshopId: ws.id },
    });
    const opId = `th-op-${Date.now()}`;
    const th1 = await mech
      .post('/api/v1/tyre-health/checks')
      .send({
        workshopId: ws.id,
        clientOperationId: opId,
        vehicleCategory: 'SCOOTER',
        tyrePosition: 'REAR',
        outcome: 'REPLACEMENT_DISCUSSION_RECOMMENDED',
        observations: [
          { aspect: 'TREAD_WEAR', state: 'OBSERVED' },
          { aspect: 'VISIBLE_DAMAGE', state: 'UNCERTAIN' },
        ],
      })
      .expect(201);
    expect(th1.body.deduplicated).toBe(false);

    const th2 = await mech
      .post('/api/v1/tyre-health/checks')
      .send({
        workshopId: ws.id,
        clientOperationId: opId,
        vehicleCategory: 'SCOOTER',
        tyrePosition: 'REAR',
        outcome: 'REPLACEMENT_DISCUSSION_RECOMMENDED',
        observations: [{ aspect: 'TREAD_WEAR', state: 'OBSERVED' }],
      })
      .expect(201);
    expect(th2.body.deduplicated).toBe(true);

    const referralsAfter = await prisma.referral.count({
      where: { workshopId: ws.id },
    });
    expect(referralsAfter).toBe(referralsBefore);

    // 7. Support Ticket + Regional Resolve + Notification + Engagement Analytics
    const tktRes = await mech
      .post('/api/v1/support/tickets')
      .send({
        workshopId: ws.id,
        subject: 'Gauge calibration query',
        category: 'Workshop Equipment Support',
        description: 'Need guidance on checking air gauge calibration.',
      })
      .expect(201);
    const tktId = tktRes.body.ticket.id;

    await adminMh
      .post(`/api/v1/support/tickets/${tktId}/transition`)
      .send({ status: 'RESOLVED', resolutionSummary: 'Calibration guide shared.' })
      .expect(201);

    const notifRes = await mech.get('/api/v1/notifications').expect(200);
    expect(notifRes.body.unreadCount).toBeGreaterThanOrEqual(1);

    const engRes = await adminMh.get('/api/v1/analytics/engagement').expect(200);
    expect(engRes.body.learning.completedModules).toBeGreaterThanOrEqual(2);
    expect(engRes.body.tyreHealth.totalObservations).toBeGreaterThanOrEqual(1);
  });
});
