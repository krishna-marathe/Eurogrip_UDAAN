import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { EmailDeliveryService } from '../src/auth/email-delivery.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 10.2 Invitations, Auth Status & PostgreSQL Distributed Rate Limits (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let emailDelivery: EmailDeliveryService;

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
    emailDelivery = app.get(EmailDeliveryService);
    await prisma.rateLimitBucket.deleteMany();
  });

  afterAll(async () => {
    await prisma.rateLimitBucket.deleteMany();
    await app.close();
  });

  it('enforces admin invitation boundaries, personal password activation, and PostgreSQL rate limits', async () => {
    const statusRes = await request(app.getHttpServer())
      .get('/api/v1/auth/status')
      .expect(200);
    expect(statusRes.body).toEqual({
      publicRegistrationEnabled: true,
      emailDeliveryConfigured: false,
    });

    const mhAdmin = request.agent(app.getHttpServer());
    await mhAdmin
      .post('/api/v1/auth/login')
      .send({ username: 'admin_mh', password: 'UdaanDemo!2026' })
      .expect(200);

    const regions = await prisma.region.findMany({
      include: { clusters: true },
    });
    const mh = regions.find((r) => r.code === 'MH')!;
    const ka = regions.find((r) => r.code === 'KA')!;

    // Regional admin cannot invite another Regional Admin or cross-territory KA Field Rep
    await mhAdmin
      .post('/api/v1/admin/invitations')
      .send({
        email: 'blocked.ra@example.com',
        displayName: 'Blocked RA',
        role: 'REGIONAL_ADMIN',
        territoryId: mh.id,
      })
      .expect(403);

    await mhAdmin
      .post('/api/v1/admin/invitations')
      .send({
        email: 'blocked.ka@example.com',
        displayName: 'Blocked KA',
        role: 'FIELD_REP',
        territoryId: ka.clusters[0].id,
      })
      .expect(403);

    // Regional admin invites a Field Rep in MH cluster
    const inviteEmail = 'mh.field.invited@example.com';
    await mhAdmin
      .post('/api/v1/admin/invitations')
      .send({
        email: inviteEmail,
        displayName: 'Invited MH Field Rep',
        role: 'FIELD_REP',
        territoryId: mh.clusters[0].id,
        language: 'mr',
      })
      .expect(201);

    const invEntry = emailDelivery.consumeTestToken(inviteEmail);
    expect(invEntry?.type).toBe('invitation');

    // Participant accepts invitation with their own password (no shared demo password)
    const ownPass = 'MyIndependentFieldRepPass!2026';
    const inviteAgent = request.agent(app.getHttpServer());
    const acceptRes = await inviteAgent
      .post('/api/v1/auth/accept-invitation')
      .send({
        token: invEntry!.token,
        password: ownPass,
        confirmPassword: ownPass,
        termsAccepted: true,
      })
      .expect(200);

    expect(acceptRes.body.user.roleAssignments[0].role).toBe('FIELD_REP');

    // Invitation token reuse blocked
    await request(app.getHttpServer())
      .post('/api/v1/auth/accept-invitation')
      .send({
        token: invEntry!.token,
        password: ownPass,
        confirmPassword: ownPass,
        termsAccepted: true,
      })
      .expect(400);

    // Distributed PostgreSQL rate-limit enforcement (10/min on forgot-password -> 11th returns 429)
    for (let i = 0; i < 10; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'ratelimit.check@example.com' })
        .expect(200);
    }
    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'ratelimit.check@example.com' })
      .expect(429);

    // Password recovery remains available when PUBLIC_REGISTRATION_ENABLED=false
    await prisma.rateLimitBucket.deleteMany();
    const prevRegFlag = process.env.PUBLIC_REGISTRATION_ENABLED;
    process.env.PUBLIC_REGISTRATION_ENABLED = 'false';
    try {
      await request(app.getHttpServer())
        .post('/api/v1/auth/forgot-password')
        .send({ email: inviteEmail })
        .expect(200);
      const recoveryTok = emailDelivery.consumeTestToken(inviteEmail);
      expect(recoveryTok?.type).toBe('reset');
      const rotatedOwnPass = 'MyUpdatedFieldRepPass!2026';
      await request(app.getHttpServer())
        .post('/api/v1/auth/reset-password')
        .send({
          token: recoveryTok!.token,
          newPassword: rotatedOwnPass,
          confirmPassword: rotatedOwnPass,
        })
        .expect(200);
      // Old session was revoked by reset-password
      await inviteAgent.get('/api/v1/users/me').expect(401);
    } finally {
      if (prevRegFlag === undefined) {
        delete process.env.PUBLIC_REGISTRATION_ENABLED;
      } else {
        process.env.PUBLIC_REGISTRATION_ENABLED = prevRegFlag;
      }
    }
  });
});
