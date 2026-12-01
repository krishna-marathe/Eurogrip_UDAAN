const AUTHORIZED_RESET_DATABASES = new Set([
  'udaan_test',
  'udaan_browser_test',
]);

/**
 * Fails closed unless DATABASE_URL positively identifies an authorized test database.
 * Prevents --reset from ever wiping udaan_dev or production databases.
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
  try {
    const parsed = new URL(databaseUrl);
    dbName = parsed.pathname.replace(/^\/+/, '').trim();
  } catch {
    throw new Error('SAFETY GUARD: Invalid DATABASE_URL; failing closed.');
  }

  if (!AUTHORIZED_RESET_DATABASES.has(dbName)) {
    throw new Error(
      `SAFETY GUARD: Refusing --reset on non-test database '${dbName || 'unknown'}'. Only udaan_test and udaan_browser_test are authorized.`,
    );
  }

  return dbName;
}
