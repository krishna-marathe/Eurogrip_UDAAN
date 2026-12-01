const AUTHORIZED_RESET_DATABASES = new Set([
  'udaan_test',
  'udaan_browser_test',
]);

const AUTHORIZED_LOCAL_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  'udaan-postgres',
]);

/**
 * Fails closed unless DATABASE_URL positively identifies an authorized local test database.
 * Prevents --reset from ever wiping udaan_dev or hosted/production databases.
 */
export function assertAuthorizedResetTarget(
  databaseUrl: string | undefined,
  nodeEnv: string | undefined,
): string {
  if (nodeEnv === 'production') {
    throw new Error('SAFETY GUARD: Refusing database reset in NODE_ENV=production');
  }
  if (!databaseUrl || !databaseUrl.trim()) {
    throw new Error('SAFETY GUARD: DATABASE_URL is missing; failing closed.');
  }

  let dbName: string;
  let host: string;
  try {
    const parsed = new URL(databaseUrl);
    dbName = parsed.pathname.replace(/^\/+/, '').trim();
    host = parsed.hostname.toLowerCase();
  } catch {
    throw new Error('SAFETY GUARD: Invalid DATABASE_URL; failing closed.');
  }

  if (!AUTHORIZED_LOCAL_HOSTS.has(host)) {
    throw new Error(
      `SAFETY GUARD: Refusing --reset on non-local host '${host || 'unknown'}'.`,
    );
  }

  if (!AUTHORIZED_RESET_DATABASES.has(dbName)) {
    throw new Error(
      `SAFETY GUARD: Refusing --reset on non-test database '${dbName || 'unknown'}'. Only udaan_test and udaan_browser_test are authorized.`,
    );
  }

  return dbName;
}
