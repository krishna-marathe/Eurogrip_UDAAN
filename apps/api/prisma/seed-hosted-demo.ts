import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { execSync } from 'child_process';
import { ensurePhase7DemoData } from './seed-phase7';

const LOCAL_ONLY_DBS = new Set([
  'udaan_dev',
  'udaan_test',
  'udaan_browser_test',
]);

async function main() {
  if (process.env.HOSTED_DEMO_PROVISION !== 'true') {
    throw new Error(
      'SAFETY GUARD: Set HOSTED_DEMO_PROVISION=true to run hosted demo provisioning.',
    );
  }

  const password = process.env.HOSTED_DEMO_PASSWORD || '';
  if (
    password.length < 12 ||
    password === 'UdaanDemo!2026' ||
    password.toLowerCase().includes('changeme')
  ) {
    throw new Error(
      'SAFETY GUARD: HOSTED_DEMO_PASSWORD must be >= 12 characters and not a default placeholder.',
    );
  }

  const dbUrl = process.env.DATABASE_URL || '';
  let dbName: string;
  try {
    dbName = new URL(dbUrl).pathname.replace(/^\/+/, '').trim();
  } catch {
    throw new Error('SAFETY GUARD: Invalid DATABASE_URL.');
  }
  if (LOCAL_ONLY_DBS.has(dbName)) {
    throw new Error(
      `SAFETY GUARD: Refusing hosted provisioning against local DB '${dbName}'.`,
    );
  }

  // Non-destructive base seed via temporary non-production sub-invocation
  // using the operator-supplied HOSTED_DEMO_PASSWORD (never --reset)
  execSync('npx tsx prisma/seed.ts', {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'staging',
      DEMO_SEED_PASSWORD: password,
    },
  });

  // Sync passwords on synthetic demo accounts if already present and ensure Phase 7 data
  const prisma = new PrismaClient();
  try {
    const hash = await bcrypt.hash(password, 10);
    await prisma.user.updateMany({
      where: { isDemoSeed: true },
      data: { passwordHash: hash },
    });
    await ensurePhase7DemoData(prisma);
    console.log(
      `Hosted synthetic demo dataset provisioned safely on '${dbName}' (non-destructive).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
