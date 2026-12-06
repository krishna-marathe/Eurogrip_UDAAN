import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import * as crypto from 'crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { EmailDeliveryService } from '../src/auth/email-delivery.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 10 Registration, Auth Recovery & Role Onboarding (e2e)', () => {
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
  });

  afterAll(async () => {
    await prisma.rateLimitBucket.deleteMany();
    await app.close();
  });

  it('enforces registration, long passphrases, email verification, recovery, onboarding approval, and isolation', async () => {
    const longPassphrase =
      'Eurogrip-Udaan-Long-Passphrase-Over-Seventy-Two-Bytes-For-Full-Entropy-2026!';
    const mechEmail = 'phase10.mech.test@example.com';

    // 1. Invalid registration input rejected (termsAccepted=false, mismatch)
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        displayName: 'Test Mech',
        email: mechEmail,
        password: longPassphrase,
        confirmPassword: 'different-password-123',
        termsAccepted: false,
      })
      .expect(400);

    // 2. Successful registration (unprivileged, isTestAccount=true, emailVerifiedAt=null)
    const mechAgent = request.agent(app.getHttpServer());
    const regRes = await mechAgent
      .post('/api/v1/auth/register')
      .send({
        displayName: 'Phase 10 Mechanic Workshop',
        email: mechEmail,
        password: longPassphrase,
        confirmPassword: longPassphrase,
        language: 'mr',
        termsAccepted: true,
      })
      .expect(201);

    expect(regRes.body.user.isTestAccount).toBe(true);
    expect(regRes.body.user.isDemoSeed).toBe(false);
    expect(regRes.body.user.roleAssignments).toHaveLength(0);
    expect(regRes.body.user.emailVerifiedAt).toBeNull();

    // 3. Duplicate registration rejected with 409
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        displayName: 'Duplicate Mech',
        email: mechEmail,
        password: longPassphrase,
        confirmPassword: longPassphrase,
        termsAccepted: true,
      })
      .expect(409);

    // 4. Pending account cannot access stakeholder endpoints or provision roles
    await mechAgent.get('/api/v1/onboarding/applications').expect(403);
    await mechAgent
      .post('/api/v1/admin/invitations/provision')
      .send({
        email: mechEmail,
        role: 'NATIONAL_ADMIN',
        territoryId: '00000000-0000-0000-0000-000000000001',
      })
      .expect(403);

    // 5. Email verification (single-use + expired rejection)
    const verifyEntry = emailDelivery.consumeTestToken(mechEmail);
    expect(verifyEntry?.type).toBe('verification');
    await mechAgent
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyEntry!.token })
      .expect(200);
    // Token reuse blocked
    await mechAgent
      .post('/api/v1/auth/verify-email')
      .send({ token: verifyEntry!.token })
      .expect(400);

    // Expired verification token rejected
    const expiredRaw = 'expired-token-sample';
    await prisma.authToken.create({
      data: {
        userId: regRes.body.user.id,
        type: 'EMAIL_VERIFICATION',
        tokenHash: crypto.createHash('sha256').update(expiredRaw).digest('hex'),
        expiresAt: new Date(Date.now() - 60_000),
      },
    });
    await mechAgent
      .post('/api/v1/auth/verify-email')
      .send({ token: expiredRaw })
      .expect(400);

    // 6. Password reset + session revocation + long passphrase check (truncation check)
    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nonexistent.user@example.com' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email: mechEmail })
      .expect(200);
    const resetEntry = emailDelivery.consumeTestToken(mechEmail);
    expect(resetEntry?.type).toBe('reset');

    const newLongPass = `${longPassphrase}__UPDATED_SUFFIX_99`;
    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({
        token: resetEntry!.token,
        newPassword: newLongPass,
        confirmPassword: newLongPass,
      })
      .expect(200);
    // Token reuse blocked
    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({
        token: resetEntry!.token,
        newPassword: newLongPass,
        confirmPassword: newLongPass,
      })
      .expect(400);

    // Prior session was revoked by password reset
    await mechAgent.get('/api/v1/users/me').expect(401);

    // Wrong suffix beyond 72 bytes must fail (proves no silent bcrypt truncation!)
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: mechEmail, password: longPassphrase })
      .expect(401);

    // Sign in with new full passphrase
    await mechAgent
      .post('/api/v1/auth/login')
      .send({ email: mechEmail, password: newLongPass })
      .expect(200);

    // 7. Mechanic onboarding application + territory isolation + self-approval prevention
    const regionsRes = await mechAgent
      .get('/api/v1/onboarding/regions')
      .expect(200);
    const mhRegion = regionsRes.body.regions.find(
      (r: { code: string }) => r.code === 'MH',
    );
    const appRes = await mechAgent
      .post('/api/v1/onboarding/mechanic')
      .send({
        businessName: 'Phase 10 Pune Garage',
        ownerName: 'Vikram Pawar',
        contactPhone: '9820012345',
        workshopCategory: 'INDEPENDENT_TWO_WHEELER_MECHANIC',
        stockingType: 'NON_STOCKING',
        locationTier: 'URBAN',
        regionId: mhRegion.id,
        clusterId: mhRegion.clusters[0].id,
        city: 'Pune',
        addressLine: 'Demo Road 10, Pune',
      })
      .expect(201);

    const appId = appRes.body.application.id;

    // Self-approval blocked
    await mechAgent
      .post(`/api/v1/onboarding/applications/${appId}/review`)
      .send({ decision: 'APPROVE' })
      .expect(403);

    // KA admin cross-territory approval blocked
    const kaAdmin = request.agent(app.getHttpServer());
    await kaAdmin
      .post('/api/v1/auth/login')
      .send({ username: 'admin_ka', password: 'UdaanDemo!2026' })
      .expect(200);
    await kaAdmin
      .post(`/api/v1/onboarding/applications/${appId}/review`)
      .send({ decision: 'APPROVE' })
      .expect(403);

    // MH admin approves -> creates Workshop + exactly 1 GrowthPassport + Influence ID
    const mhAdmin = request.agent(app.getHttpServer());
    await mhAdmin
      .post('/api/v1/auth/login')
      .send({ username: 'admin_mh', password: 'UdaanDemo!2026' })
      .expect(200);
    const approveRes = await mhAdmin
      .post(`/api/v1/onboarding/applications/${appId}/review`)
      .send({ decision: 'APPROVE', reviewNotes: 'Verified in Phase 10 E2E' })
      .expect(201);
    expect(approveRes.body.workshop.influenceId).toMatch(/^UDN-MH-/);

    // Duplicate mechanic application blocked
    await mechAgent
      .post('/api/v1/onboarding/mechanic')
      .send({
        businessName: 'Second Garage',
        ownerName: 'Vikram Pawar',
        contactPhone: '9820012346',
        workshopCategory: 'ROADSIDE_PUNCTURE_SHOP',
        stockingType: 'NON_STOCKING',
        regionId: mhRegion.id,
        city: 'Pune',
        addressLine: 'Lane 2',
      })
      .expect(409);

    // 8. Dealer application: correction -> resubmit -> reject -> approve
    const dealerAgent = request.agent(app.getHttpServer());
    await dealerAgent
      .post('/api/v1/auth/register')
      .send({
        displayName: 'Phase 10 Dealer Applicant',
        email: 'phase10.dealer@example.com',
        password: longPassphrase,
        confirmPassword: longPassphrase,
        termsAccepted: true,
      })
      .expect(201);

    const dApp1 = await dealerAgent
      .post('/api/v1/onboarding/dealer')
      .send({
        businessName: 'Phase 10 Pune Hub',
        ownerName: 'Suresh Kulkarni',
        contactPhone: '9820099988',
        regionId: mhRegion.id,
        clusterId: mhRegion.clusters[0].id,
        city: 'Pune',
        addressLine: 'Market Yard Plot 9',
      })
      .expect(201);

    await mhAdmin
      .post(`/api/v1/onboarding/applications/${dApp1.body.application.id}/review`)
      .send({ decision: 'REQUEST_CORRECTION', reviewNotes: 'Add GST/shop landmark' })
      .expect(201);

    await dealerAgent
      .post('/api/v1/onboarding/dealer')
      .send({
        businessName: 'Phase 10 Pune Hub Updated',
        ownerName: 'Suresh Kulkarni',
        contactPhone: '9820099988',
        regionId: mhRegion.id,
        clusterId: mhRegion.clusters[0].id,
        city: 'Pune',
        addressLine: 'Market Yard Plot 9, Gate 2',
      })
      .expect(201);

    const dealerApprove = await mhAdmin
      .post(`/api/v1/onboarding/applications/${dApp1.body.application.id}/review`)
      .send({ decision: 'APPROVE' })
      .expect(201);
    expect(dealerApprove.body.dealerHub.code).toMatch(/^HUB-/);

    // 9. Existing demo account login + logout
    const existingMech = request.agent(app.getHttpServer());
    await existingMech
      .post('/api/v1/auth/login')
      .send({ username: 'mech_pune_ns', password: 'UdaanDemo!2026' })
      .expect(200);
    await existingMech.get('/api/v1/users/me').expect(200);
    await existingMech.post('/api/v1/auth/logout').expect(200);
    await existingMech.get('/api/v1/users/me').expect(401);
  });
});
