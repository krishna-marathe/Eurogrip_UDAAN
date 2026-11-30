import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import {
  AvailabilityStatus,
  PurchaseSourceType,
  TyreVehicleCategory,
} from '@prisma/client';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 5 Influence Network, Referrals & Purchase Attribution (e2e)', () => {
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

  it('enforces referral security, public lookup headers/fields, concurrent redemption, independent verification, stocking self-sale, and reversal', async () => {
    const mechNs = request.agent(app.getHttpServer());
    await mechNs
      .post('/api/v1/auth/login')
      .send({ username: 'mech_pune_ns', password: 'UdaanDemo!2026' })
      .expect(200);

    const mechStock = request.agent(app.getHttpServer());
    await mechStock
      .post('/api/v1/auth/login')
      .send({ username: 'mech_pune_s', password: 'UdaanDemo!2026' })
      .expect(200);

    const dealerPune = request.agent(app.getHttpServer());
    await dealerPune
      .post('/api/v1/auth/login')
      .send({ username: 'dealer_pune', password: 'UdaanDemo!2026' })
      .expect(200);

    const dealerNashik = request.agent(app.getHttpServer());
    await dealerNashik
      .post('/api/v1/auth/login')
      .send({ username: 'dealer_nashik', password: 'UdaanDemo!2026' })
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
    const wsStock = await prisma.workshop.findUniqueOrThrow({
      where: { influenceId: 'UDN-MH-PNQ-0002' },
    });
    const product = await prisma.product.findUniqueOrThrow({
      where: { sku: 'TYRE-DEMO-SC-90100' },
    });

    // 1. Mechanic cannot create referral for another workshop -> 403
    await mechNs
      .post('/api/v1/referrals')
      .send({ workshopId: wsStock.id })
      .expect(403);

    // 2. Verified non-stocking mechanic creates referral & replaces unused token
    const ref1 = await mechNs
      .post('/api/v1/referrals')
      .send({
        workshopId: wsNonStock.id,
        vehicleCategory: TyreVehicleCategory.SCOOTER,
        tyrePosition: 'Rear',
        requestedTyreSize: '90/100-10',
        requestedProductId: product.id,
      })
      .expect(201);
    const oldToken = ref1.body.rawToken as string;
    const oldRefId = ref1.body.referral.id as string;

    const repRes = await mechNs
      .post(`/api/v1/referrals/${oldRefId}/replace-token`)
      .expect(201);
    const activeToken = repRes.body.rawToken as string;
    expect(activeToken).not.toBe(oldToken);

    // Old cancelled token cannot be redeemed
    await dealerPune
      .post('/api/v1/tyre-purchases')
      .set('Idempotency-Key', `old-tok-${Date.now()}`)
      .send({
        sourceType: PurchaseSourceType.NON_STOCKING_REFERRAL,
        referralToken: oldToken,
        invoiceNumber: `INV-OLD-${Date.now()}`,
        invoiceDate: '2026-12-01',
        items: [{ productId: product.id, quantity: 1 }],
      })
      .expect(409);

    // 3. Public lookup returns only safe fields + no-store + no-referrer (does NOT increment advocacy)
    const pubRes = await request(app.getHttpServer())
      .get(`/api/v1/public/referrals/${activeToken}`)
      .expect(200);
    expect(pubRes.headers['cache-control']).toBe('no-store');
    expect(pubRes.headers['referrer-policy']).toBe('no-referrer');
    expect(pubRes.body.referral.workshopName).toBe(wsNonStock.name);
    expect(pubRes.body.referral.contactPhoneNormalized).toBeUndefined();

    // 4. Dealer confirms availability
    await dealerPune
      .post(`/api/v1/dealers/${wsNonStock.dealerHubId}/availability`)
      .send({
        productId: product.id,
        status: AvailabilityStatus.CONFIRMED_AVAILABLE,
      })
      .expect(201);

    // 5. Concurrent redemption by two dealers -> exactly 1 succeeds, 1 gets 409
    const invBase = `INV-CONC-${Date.now()}`;
    const [p1, p2] = await Promise.all([
      dealerPune
        .post('/api/v1/tyre-purchases')
        .set('Idempotency-Key', `p5-c1-${Date.now()}`)
        .send({
          sourceType: PurchaseSourceType.NON_STOCKING_REFERRAL,
          referralToken: activeToken,
          invoiceNumber: invBase,
          invoiceDate: '2026-12-01',
          items: [{ productId: product.id, quantity: 1 }],
        }),
      dealerNashik
        .post('/api/v1/tyre-purchases')
        .set('Idempotency-Key', `p5-c2-${Date.now()}`)
        .send({
          sourceType: PurchaseSourceType.NON_STOCKING_REFERRAL,
          referralToken: activeToken,
          invoiceNumber: `${invBase}-2`,
          invoiceDate: '2026-12-01',
          items: [{ productId: product.id, quantity: 1 }],
        }),
    ]);
    expect([p1.status, p2.status].sort()).toEqual([201, 409]);
    const purchaseId = (
      p1.status === 201 ? p1.body.purchase.id : p2.body.purchase.id
    ) as string;

    // 6. Advocacy units remain 0 before independent verification
    const advBefore = await mechNs
      .get(`/api/v1/workshops/${wsNonStock.id}/advocacy`)
      .expect(200);
    expect(advBefore.body.advocacy.netAttributedTyreUnits).toBe(0);

    // 7. Cross-territory KA admin denied verification -> 403
    await adminKa
      .post(`/api/v1/tyre-purchases/${purchaseId}/verify`)
      .set('Idempotency-Key', `ka-ver-${Date.now()}`)
      .send({})
      .expect(403);

    // 8. Concurrent verification by MH admin -> exactly 1 attribution
    const [v1, v2] = await Promise.all([
      adminMh
        .post(`/api/v1/tyre-purchases/${purchaseId}/verify`)
        .set('Idempotency-Key', `mh-v1-${Date.now()}`)
        .send({}),
      adminMh
        .post(`/api/v1/tyre-purchases/${purchaseId}/verify`)
        .set('Idempotency-Key', `mh-v2-${Date.now()}`)
        .send({}),
    ]);
    expect([v1.status, v2.status].sort()).toEqual([201, 409]);

    const advAfterVerify = await mechNs
      .get(`/api/v1/workshops/${wsNonStock.id}/advocacy`)
      .expect(200);
    expect(advAfterVerify.body.advocacy.netAttributedTyreUnits).toBe(1);

    // 9. Stocking self-sale (2 units) -> seller cannot verify own purchase -> MH admin verifies
    const ssRes = await mechStock
      .post('/api/v1/tyre-purchases')
      .set('Idempotency-Key', `ss-${Date.now()}`)
      .send({
        sourceType: PurchaseSourceType.STOCKING_SELF_SALE,
        workshopId: wsStock.id,
        invoiceNumber: `INV-SS-${Date.now()}`,
        invoiceDate: '2026-12-01',
        items: [{ productId: product.id, quantity: 2 }],
      })
      .expect(201);
    const ssId = ssRes.body.purchase.id as string;

    await mechStock
      .post(`/api/v1/tyre-purchases/${ssId}/verify`)
      .set('Idempotency-Key', `ss-self-ver-${Date.now()}`)
      .send({})
      .expect(403);

    await adminMh
      .post(`/api/v1/tyre-purchases/${ssId}/verify`)
      .set('Idempotency-Key', `ss-mh-ver-${Date.now()}`)
      .send({})
      .expect(201);

    const advStock = await mechStock
      .get(`/api/v1/workshops/${wsStock.id}/advocacy`)
      .expect(200);
    expect(advStock.body.advocacy.netAttributedTyreUnits).toBe(2);
    expect(advStock.body.advocacy.verifiedStockingPurchases).toBe(1);

    // 10. Full purchase reversal -> net units drop from 1 -> 0; repeat reversal -> 409
    await adminMh
      .post(`/api/v1/tyre-purchases/${purchaseId}/reverse`)
      .set('Idempotency-Key', `rev1-${Date.now()}`)
      .send({ reason: 'Customer returned tyre' })
      .expect(201);

    await adminMh
      .post(`/api/v1/tyre-purchases/${purchaseId}/reverse`)
      .set('Idempotency-Key', `rev2-${Date.now()}`)
      .send({ reason: 'Repeat reversal' })
      .expect(409);

    const advAfterReverse = await mechNs
      .get(`/api/v1/workshops/${wsNonStock.id}/advocacy`)
      .expect(200);
    expect(advAfterReverse.body.advocacy.netAttributedTyreUnits).toBe(0);
    expect(advAfterReverse.body.advocacy.reversedPurchases).toBe(1);
  }, 30000);
});
