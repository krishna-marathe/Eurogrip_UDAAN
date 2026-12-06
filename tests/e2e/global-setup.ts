import { execSync } from 'child_process';
import { assertAuthorizedResetTarget } from '../../apps/api/prisma/seed-guard';

const BROWSER_TEST_DB_URL =
  process.env.BROWSER_TEST_DATABASE_URL ||
  'postgresql://udaan:udaan_dev_password_change_me@localhost:55432/udaan_browser_test?schema=public';

export default async function globalSetup() {
  assertAuthorizedResetTarget(BROWSER_TEST_DB_URL, 'test');
  execSync('npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma', {
    stdio: 'inherit',
    env: {
      ...process.env,
      DATABASE_URL: BROWSER_TEST_DB_URL,
      DIRECT_URL: BROWSER_TEST_DB_URL,
    },
  });
  execSync('npm run db:reset:demo --workspace=@udaan/api', {
    stdio: 'inherit',
    env: {
      ...process.env,
      DATABASE_URL: BROWSER_TEST_DB_URL,
      DIRECT_URL: BROWSER_TEST_DB_URL,
      NODE_ENV: 'test',
    },
  });
}
