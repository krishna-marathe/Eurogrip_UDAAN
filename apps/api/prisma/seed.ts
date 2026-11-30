import 'dotenv/config';
import {
  AssessmentSource,
  EquipmentCondition,
  LocationTier,
  PrismaClient,
  Role,
  ScopeType,
  StockingType,
  VerificationStatus,
  WorkshopCategory,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEMO_PASSWORD = process.env.DEMO_SEED_PASSWORD || 'UdaanDemo!2026';

const DEMO_EQUIPMENT = [
  {
    code: 'EQ-PRESSURE-GAUGE',
    name: 'Air Pressure Gauge',
    category: 'Measurement',
    description: 'Two-wheeler tyre pressure gauge (PSI/bar)',
  },
  {
    code: 'EQ-PUNCTURE-KIT',
    name: 'Tubeless Puncture Repair Kit',
    category: 'Repair',
    description: 'Reamer, plugger, and repair strips',
  },
  {
    code: 'EQ-TYRE-LEVER',
    name: 'Tyre Lever Set (Pair)',
    category: 'Mounting',
    description: 'Forged steel two-wheeler tyre levers',
  },
  {
    code: 'EQ-TREAD-GAUGE',
    name: 'Tread Depth Gauge',
    category: 'Measurement',
    description: 'Manual tread depth indicator (mm)',
  },
  {
    code: 'EQ-VALVE-TOOL',
    name: 'Valve Core & Stem Tool',
    category: 'Repair',
    description: 'Valve core remover and stem puller',
  },
  {
    code: 'EQ-BEAD-SEATER',
    name: 'Bead Seater / Rim Protector',
    category: 'Mounting',
    description: 'Rim protection sleeves for tubeless mounting',
  },
];

async function ensureEquipmentCatalog() {
  for (const item of DEMO_EQUIPMENT) {
    await prisma.equipmentItem.upsert({
      where: { code: item.code },
      update: {
        name: item.name,
        category: item.category,
        description: item.description,
      },
      create: {
        ...item,
        isDemoSeed: true,
      },
    });
  }
}

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL: Refusing to run demo seed in NODE_ENV=production');
  }

  const isReset = process.argv.includes('--reset');
  if (isReset) {
    await prisma.workshopAssessment.deleteMany({});
    await prisma.workshopEquipment.deleteMany({});
    await prisma.workshopVerification.deleteMany({});
    await prisma.consent.deleteMany({});
    await prisma.auditLog.deleteMany({});
    await prisma.outboxEvent.deleteMany({});
    await prisma.idempotencyRecord.deleteMany({});
    await prisma.session.deleteMany({});
    await prisma.growthPassport.deleteMany({});
    await prisma.workshopMember.deleteMany({});
    await prisma.workshop.deleteMany({});
    await prisma.equipmentItem.deleteMany({});
    await prisma.roleAssignment.deleteMany({});
    await prisma.user.deleteMany({});
    await prisma.dealerHub.deleteMany({});
    await prisma.distributor.deleteMany({});
    await prisma.cluster.deleteMany({});
    await prisma.region.deleteMany({});
  }

  await ensureEquipmentCatalog();

  const existingNational = await prisma.user.findUnique({
    where: { username: 'admin_national' },
  });
  if (existingNational && !isReset) {
    console.log(
      'Demo seed already present (equipment catalog synced). Pass --reset to re-seed.',
    );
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
    mh.id,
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
  const dealerPune = await createUser(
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
      phoneNormalized: '9820000001',
      passwordHash,
      language: 'mr',
      isDemoSeed: true,
    },
  });

  const mechStock = await prisma.user.create({
    data: {
      username: 'mech_pune_s',
      displayName: 'Kothrud Moto Garage (Demo)',
      phoneNormalized: '9820000002',
      passwordHash,
      language: 'hi',
      isDemoSeed: true,
    },
  });

  const gaugeItem = await prisma.equipmentItem.findUniqueOrThrow({
    where: { code: 'EQ-PRESSURE-GAUGE' },
  });
  const leverItem = await prisma.equipmentItem.findUniqueOrThrow({
    where: { code: 'EQ-TYRE-LEVER' },
  });

  // Workshops
  const wsNonStock = await prisma.workshop.create({
    data: {
      influenceId: 'UDN-MH-PNQ-0001',
      name: 'Ramesh Puncture & Repair (Demo)',
      normalizedName: 'ramesh puncture & repair (demo)',
      ownerName: 'Ramesh Shinde (Demo)',
      contactPhoneNormalized: '9820000001',
      regionId: mh.id,
      clusterId: pune.id,
      dealerHubId: puneHub.id,
      category: WorkshopCategory.ROADSIDE_PUNCTURE_SHOP,
      stockingType: StockingType.NON_STOCKING,
      locationTier: LocationTier.URBAN,
      verificationStatus: VerificationStatus.VERIFIED,
      servicesOffered: ['Puncture Repair', 'Air Fill', 'Tube Replacement'],
      workerCount: 2,
      preferredLanguage: 'mr',
      city: 'Pune',
      addressLine: 'Demo Lane 1, Shivajinagar, Pune',
      latitude: 18.5308,
      longitude: 73.8475,
      onboardedById: dealerPune.id,
      isDemoSeed: true,
      members: {
        create: { userId: mechNonStock.id, isPrimary: true },
      },
      growthPassport: {
        create: { tierLabel: 'Partner', participationStatus: 'ACTIVE_PARTNER' },
      },
      verifications: {
        create: {
          actorId: dealerPune.id,
          decision: VerificationStatus.VERIFIED,
          notes: 'Seeded demo verification',
        },
      },
      consents: {
        create: {
          actorId: dealerPune.id,
          consentType: 'PROGRAM_PARTICIPATION',
          accepted: true,
        },
      },
      equipment: {
        create: [
          {
            equipmentItemId: gaugeItem.id,
            condition: EquipmentCondition.WORN,
            quantity: 1,
            isRequired: false,
            source: AssessmentSource.VERIFIED_FIELD,
          },
          {
            equipmentItemId: leverItem.id,
            condition: EquipmentCondition.MISSING,
            quantity: 1,
            isRequired: true,
            source: AssessmentSource.VERIFIED_FIELD,
          },
        ],
      },
    },
  });

  const wsStock = await prisma.workshop.create({
    data: {
      influenceId: 'UDN-MH-PNQ-0002',
      name: 'Kothrud Moto Care (Demo)',
      normalizedName: 'kothrud moto care (demo)',
      ownerName: 'Suresh Kulkarni (Demo)',
      contactPhoneNormalized: '9820000002',
      regionId: mh.id,
      clusterId: pune.id,
      dealerHubId: puneHub.id,
      category: WorkshopCategory.TYRE_RETAILER_AND_FITTER,
      stockingType: StockingType.STOCKING,
      locationTier: LocationTier.URBAN,
      verificationStatus: VerificationStatus.VERIFIED,
      servicesOffered: ['Tyre Fitment', 'General Service', 'Puncture Repair'],
      workerCount: 4,
      preferredLanguage: 'hi',
      city: 'Pune',
      addressLine: 'Demo Road 4, Kothrud, Pune',
      latitude: 18.5074,
      longitude: 73.8077,
      onboardedById: dealerPune.id,
      isDemoSeed: true,
      members: {
        create: { userId: mechStock.id, isPrimary: true },
      },
      growthPassport: {
        create: { tierLabel: 'Partner', participationStatus: 'ACTIVE_PARTNER' },
      },
    },
  });

  // Karnataka workshop for cross-territory permission verification
  await prisma.workshop.create({
    data: {
      influenceId: 'UDN-KA-BLR-0001',
      name: 'Indiranagar Two-Wheeler Bay (Demo)',
      normalizedName: 'indiranagar two-wheeler bay (demo)',
      ownerName: 'Karthik Rao (Demo)',
      contactPhoneNormalized: '9845000001',
      regionId: ka.id,
      clusterId: blr.id,
      dealerHubId: blrHub.id,
      category: WorkshopCategory.INDEPENDENT_TWO_WHEELER_MECHANIC,
      stockingType: StockingType.NON_STOCKING,
      locationTier: LocationTier.URBAN,
      verificationStatus: VerificationStatus.VERIFIED,
      servicesOffered: ['General Service', 'Tyre Replacement'],
      workerCount: 3,
      preferredLanguage: 'en',
      city: 'Bengaluru',
      addressLine: 'Demo 100ft Road, Bengaluru',
      latitude: 12.9784,
      longitude: 77.6408,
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
    `Seeded Eurogrip Udaan synthetic demo data (MH Dist: ${mhDist.code}, 3 workshops, 9 demo accounts, 6 equipment items).`,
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
