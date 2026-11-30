import 'dotenv/config';
import {
  PrismaClient,
  Role,
  ScopeType,
  StockingType,
  VerificationStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || 'UdaanDemo!2026';

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL: Refusing to run demo seed in NODE_ENV=production');
  }

  const isReset = process.argv.includes('--reset');
  if (isReset) {
    await prisma.auditLog.deleteMany({});
    await prisma.outboxEvent.deleteMany({});
    await prisma.idempotencyRecord.deleteMany({});
    await prisma.session.deleteMany({});
    await prisma.growthPassport.deleteMany({});
    await prisma.workshopMember.deleteMany({});
    await prisma.workshop.deleteMany({});
    await prisma.roleAssignment.deleteMany({});
    await prisma.user.deleteMany({});
    await prisma.dealerHub.deleteMany({});
    await prisma.distributor.deleteMany({});
    await prisma.cluster.deleteMany({});
    await prisma.region.deleteMany({});
  }

  const existingNational = await prisma.user.findUnique({
    where: { username: 'admin_national' },
  });
  if (existingNational && !isReset) {
    console.log('Demo seed already present. Pass --reset to re-seed.');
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
    mh.id, // ScopeId unused for NATIONAL, using deterministic UUID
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
  await createUser(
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
      passwordHash,
      language: 'mr',
      isDemoSeed: true,
    },
  });

  const mechStock = await prisma.user.create({
    data: {
      username: 'mech_pune_s',
      displayName: 'Kothrud Moto Garage (Demo)',
      passwordHash,
      language: 'hi',
      isDemoSeed: true,
    },
  });

  // Workshops
  const wsNonStock = await prisma.workshop.create({
    data: {
      influenceId: 'UDN-MH-PNQ-0001',
      name: 'Ramesh Puncture & Repair (Demo)',
      regionId: mh.id,
      clusterId: pune.id,
      dealerHubId: puneHub.id,
      stockingType: StockingType.NON_STOCKING,
      verificationStatus: VerificationStatus.VERIFIED,
      city: 'Pune',
      addressLine: 'Demo Lane 1, Shivajinagar, Pune',
      isDemoSeed: true,
      members: {
        create: { userId: mechNonStock.id, isPrimary: true },
      },
      growthPassport: {
        create: { tierLabel: 'Partner' },
      },
    },
  });

  const wsStock = await prisma.workshop.create({
    data: {
      influenceId: 'UDN-MH-PNQ-0002',
      name: 'Kothrud Moto Care (Demo)',
      regionId: mh.id,
      clusterId: pune.id,
      dealerHubId: puneHub.id,
      stockingType: StockingType.STOCKING,
      verificationStatus: VerificationStatus.VERIFIED,
      city: 'Pune',
      addressLine: 'Demo Road 4, Kothrud, Pune',
      isDemoSeed: true,
      members: {
        create: { userId: mechStock.id, isPrimary: true },
      },
      growthPassport: {
        create: { tierLabel: 'Partner' },
      },
    },
  });

  // Karnataka workshop for cross-territory permission verification
  await prisma.workshop.create({
    data: {
      influenceId: 'UDN-KA-BLR-0001',
      name: 'Indiranagar Two-Wheeler Bay (Demo)',
      regionId: ka.id,
      clusterId: blr.id,
      dealerHubId: blrHub.id,
      stockingType: StockingType.NON_STOCKING,
      verificationStatus: VerificationStatus.VERIFIED,
      city: 'Bengaluru',
      addressLine: 'Demo 100ft Road, Bengaluru',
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

  console.log(
    `Seeded Eurogrip Udaan synthetic demo data (MH Dist: ${mhDist.code}, 3 workshops, 9 demo accounts).`,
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
