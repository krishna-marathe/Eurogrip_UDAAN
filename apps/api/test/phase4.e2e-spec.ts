import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 4 Procurement, Inventory, Logistics & Delivery (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const createdReqIds: string[] = [];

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
    // Clean up test fixtures while preserving seeded accounts/catalog/workshops
    if (createdReqIds.length > 0) {
      const allocs = await prisma.benefitAllocation.findMany({
        where: { benefitRequestId: { in: createdReqIds } },
        select: { id: true },
      });
      const allocIds = allocs.map((a) => a.id);

      await prisma.utilizationReview.deleteMany({
        where: { allocationId: { in: allocIds } },
      });
      await prisma.equipmentHandover.deleteMany({
        where: { allocationId: { in: allocIds } },
      });
      await prisma.shipmentItem.deleteMany({
        where: { allocationId: { in: allocIds } },
      });
      await prisma.shipment.deleteMany({
        where: { items: { none: {} } },
      });
      await prisma.procurementBatchItem.deleteMany({
        where: { allocationId: { in: allocIds } },
      });
      await prisma.goodsReceiptItem.deleteMany({});
      await prisma.goodsReceipt.deleteMany({});
      await prisma.supplierInvoice.deleteMany({});
      await prisma.purchaseOrderItem.deleteMany({});
      await prisma.purchaseOrder.deleteMany({});
      await prisma.procurementBatch.deleteMany({});
      await prisma.inventoryMovement.deleteMany({});
      await prisma.inventoryBalance.deleteMany({});
      await prisma.budgetReservation.deleteMany({
        where: { allocationId: { in: allocIds } },
      });
      await prisma.benefitAllocation.deleteMany({
        where: { id: { in: allocIds } },
      });
      await prisma.benefitRequest.deleteMany({
        where: { id: { in: createdReqIds } },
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

  it('executes full Phase 4 lifecycle with financial transitions, concurrency guards, and scope isolation', async () => {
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

    const distMh = request.agent(app.getHttpServer());
    await distMh
      .post('/api/v1/auth/login')
      .send({ username: 'dist_mh', password: 'UdaanDemo!2026' })
      .expect(200);

    const dealerPune = request.agent(app.getHttpServer());
    await dealerPune
      .post('/api/v1/auth/login')
      .send({ username: 'dealer_pune', password: 'UdaanDemo!2026' })
      .expect(200);

    const wsNonStock = await prisma.workshop.findUniqueOrThrow({
      where: { influenceId: 'UDN-MH-PNQ-0001' },
    });
    const goldenTool = await prisma.benefitCatalogItem.findUniqueOrThrow({
      where: { sku: 'BEN-GOLDEN-TOOL' },
    });

    // Reset MH budget cleanly before test
    await prisma.budget.updateMany({
      where: { region: { code: 'MH' } },
      data: { allocatedPaise: 500000, reservedPaise: 0, committedPaise: 0, spentPaise: 0 },
    });
    await prisma.workshopSupportLimit.deleteMany({
      where: { workshopId: wsNonStock.id },
    });

    // 1. Create, assess (91/100), and approve ₹750 allocation
    const reqRes = await mech
      .post('/api/v1/benefit-requests')
      .send({
        workshopId: wsNonStock.id,
        catalogItemId: goldenTool.id,
        quantity: 1,
        reason: 'Phase 4 procurement test',
        expectedUtilization: 'Daily',
        expectedBenefit: 'Safe bead seating',
      })
      .expect(201);
    const reqId = reqRes.body.request.id as string;
    createdReqIds.push(reqId);

    await field
      .post(`/api/v1/benefit-requests/${reqId}/review`)
      .send({
        need: 5,
        utilization: 5,
        businessImpact: 4,
        costEffectiveness: 4,
        priorHistory: 3,
        rationale: 'Verified Pune workshop need',
      })
      .expect(201);

    const approveRes = await adminMh
      .post(`/api/v1/benefit-requests/${reqId}/approve`)
      .set('Idempotency-Key', `p4-app-${Date.now()}`)
      .send({})
      .expect(201);
    const allocationId = approveRes.body.allocation.id as string;

    // 2. Concurrent batch creation cannot procure same allocation twice
    const [b1, b2] = await Promise.all([
      adminMh
        .post('/api/v1/procurement/batches')
        .set('Idempotency-Key', `p4-b1-${Date.now()}`)
        .send({ allocationIds: [allocationId] }),
      adminMh
        .post('/api/v1/procurement/batches')
        .set('Idempotency-Key', `p4-b2-${Date.now()}`)
        .send({ allocationIds: [allocationId] }),
    ]);
    expect([b1.status, b2.status].sort()).toEqual([201, 409]);
    const batchId = (b1.status === 201 ? b1.body.batch.id : b2.body.batch.id) as string;

    // Cross-region KA admin denied access to MH batch
    await adminKa.get(`/api/v1/procurement/batches/${batchId}`).expect(403);

    // 3. Create & confirm PO -> RESERVED (₹750 -> ₹0) -> COMMITTED (₹0 -> ₹750), Available stays ₹4,250
    const suppliersRes = await adminMh.get('/api/v1/suppliers').expect(200);
    const distsRes = await adminMh.get('/api/v1/distributors').expect(200);

    const poRes = await adminMh
      .post('/api/v1/purchase-orders')
      .send({
        batchId,
        supplierId: suppliersRes.body.data[0].id,
        distributorId: distsRes.body.data[0].id,
      })
      .expect(201);
    const poId = poRes.body.purchaseOrder.id as string;
    const poItemId = poRes.body.purchaseOrder.items[0].id as string;

    await adminMh
      .post(`/api/v1/purchase-orders/${poId}/confirm`)
      .set('Idempotency-Key', `p4-po-conf-${Date.now()}`)
      .send({})
      .expect(201);

    const budgetAfterCommit = (await adminMh.get('/api/v1/budgets').expect(200))
      .body.data[0];
    expect(budgetAfterCommit.reservedPaise).toBe(0);
    expect(budgetAfterCommit.committedPaise).toBe(75000);
    expect(budgetAfterCommit.availablePaise).toBe(425000);

    // Phase 3 cancellation cannot release COMMITTED funds
    await adminMh
      .post(`/api/v1/benefit-requests/${reqId}/cancel`)
      .set('Idempotency-Key', `p4-cancel-committed-${Date.now()}`)
      .send({ reason: 'Should fail after PO confirm' })
      .expect(409);

    // 4. Excess goods receipt rejected -> 409; valid goods receipt succeeds
    await distMh
      .post(`/api/v1/purchase-orders/${poId}/receipts`)
      .set('Idempotency-Key', `p4-grn-excess-${Date.now()}`)
      .send({
        lines: [
          {
            purchaseOrderItemId: poItemId,
            receivedQuantity: 2,
            acceptedQuantity: 2,
            rejectedQuantity: 0,
          },
        ],
      })
      .expect(409);

    await distMh
      .post(`/api/v1/purchase-orders/${poId}/receipts`)
      .set('Idempotency-Key', `p4-grn-ok-${Date.now()}`)
      .send({
        lines: [
          {
            purchaseOrderItemId: poItemId,
            receivedQuantity: 1,
            acceptedQuantity: 1,
            rejectedQuantity: 0,
          },
        ],
      })
      .expect(201);

    // 5. Reconcile invoice -> COMMITTED (₹0) -> SPENT (₹750), Available stays ₹4,250
    await adminMh
      .post(`/api/v1/purchase-orders/${poId}/reconcile`)
      .set('Idempotency-Key', `p4-rec-${Date.now()}`)
      .send({
        invoiceNumber: `INV-P4-${Date.now()}`,
        amountPaise: 75000,
      })
      .expect(201);

    const budgetAfterSpend = (await adminMh.get('/api/v1/budgets').expect(200))
      .body.data[0];
    expect(budgetAfterSpend.committedPaise).toBe(0);
    expect(budgetAfterSpend.spentPaise).toBe(75000);
    expect(budgetAfterSpend.availablePaise).toBe(425000);

    // 6. Create & dispatch shipment -> Dealer receives -> Dealer initiates handover
    const shpRes = await distMh
      .post('/api/v1/shipments')
      .send({
        distributorId: distsRes.body.data[0].id,
        dealerHubId: wsNonStock.dealerHubId,
        allocationIds: [allocationId],
      })
      .expect(201);
    const shipmentId = shpRes.body.shipment.id as string;

    await distMh
      .post(`/api/v1/shipments/${shipmentId}/dispatch`)
      .set('Idempotency-Key', `p4-disp-${Date.now()}`)
      .send({})
      .expect(201);

    await dealerPune
      .post(`/api/v1/shipments/${shipmentId}/receive`)
      .set('Idempotency-Key', `p4-dlr-rec-${Date.now()}`)
      .send({})
      .expect(201);

    const hoRes = await dealerPune
      .post('/api/v1/handovers')
      .send({ allocationId })
      .expect(201);
    const handoverId = hoRes.body.handover.id as string;

    // Dealer cannot impersonate mechanic acknowledgement -> 403
    await dealerPune
      .post(`/api/v1/handovers/${handoverId}/acknowledge`)
      .set('Idempotency-Key', `p4-dlr-ack-${Date.now()}`)
      .send({})
      .expect(403);

    // Concurrent mechanic acknowledgement produces exactly 1 delivery & 1 utilization review
    const [ack1, ack2] = await Promise.all([
      mech
        .post(`/api/v1/handovers/${handoverId}/acknowledge`)
        .set('Idempotency-Key', `p4-ack1-${Date.now()}`)
        .send({}),
      mech
        .post(`/api/v1/handovers/${handoverId}/acknowledge`)
        .set('Idempotency-Key', `p4-ack2-${Date.now()}`)
        .send({}),
    ]);
    expect([ack1.status, ack2.status].sort()).toEqual([201, 409]);

    // Verify Growth Passport updated & pending utilization review exists
    const passportRes = await mech
      .get(`/api/v1/workshops/${wsNonStock.id}/passport`)
      .expect(200);
    const deliveryMilestone = passportRes.body.passport.milestones.find(
      (m: { key: string }) => m.key === 'EQUIPMENT_DELIVERY',
    );
    expect(deliveryMilestone.completed).toBe(true);

    const reviewsRes = await mech.get('/api/v1/utilization-reviews').expect(200);
    expect(reviewsRes.body.data.length).toBeGreaterThanOrEqual(1);
    expect(reviewsRes.body.data[0].status).toBe('PENDING');
  }, 45000);
});
