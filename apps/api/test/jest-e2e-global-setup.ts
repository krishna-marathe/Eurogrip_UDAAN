import { execSync } from 'child_process';
import path from 'path';
import { assertAuthorizedResetTarget } from '../prisma/seed-guard';

const TEST_DB_URL =
  'postgresql://udaan:udaan_dev_password_change_me@localhost:55432/udaan_test?schema=public';

export default async function globalSetup() {
  assertAuthorizedResetTarget(TEST_DB_URL, 'test');
  const apiRoot = path.resolve(__dirname, '..');
  const env = {
    ...process.env,
    DATABASE_URL: TEST_DB_URL,
    DIRECT_URL: TEST_DB_URL,
    NODE_ENV: 'test',
  };
  execSync('npx prisma migrate deploy --schema=prisma/schema.prisma', {
    cwd: apiRoot,
    stdio: 'inherit',
    env,
  });
  execSync('npm run db:reset:demo', {
    cwd: apiRoot,
    stdio: 'inherit',
    env,
  });
}
