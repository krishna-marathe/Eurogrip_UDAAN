import { defineConfig } from '@playwright/test';

const BROWSER_TEST_DB_URL =
  process.env.BROWSER_TEST_DATABASE_URL ||
  'postgresql://udaan:udaan_dev_password_change_me@localhost:55432/udaan_browser_test?schema=public';

export default defineConfig({
  testDir: './tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: 'http://localhost:5174',
    headless: true,
  },
  webServer: [
    {
      command: 'npm run start --workspace=@udaan/api',
      url: 'http://localhost:4100/api/v1/health',
      reuseExistingServer: false,
      timeout: 60000,
      env: {
        ...process.env,
        DATABASE_URL: BROWSER_TEST_DB_URL,
        DIRECT_URL: BROWSER_TEST_DB_URL,
        API_PORT: '4100',
        CORS_ORIGIN: 'http://localhost:5174',
        PUBLIC_BASE_URL: 'http://localhost:5174',
        DEMO_AUTH_ENABLED: 'true',
        JWT_SECRET: 'browser_test_jwt_secret_32_chars_minimum',
        NODE_ENV: 'test',
      },
    },
    {
      command: 'npx vite --port 5174 --strictPort',
      cwd: './apps/web',
      url: 'http://localhost:5174',
      reuseExistingServer: false,
      timeout: 60000,
      env: {
        ...process.env,
        VITE_API_BASE_URL: 'http://localhost:4100/api/v1',
      },
    },
  ],
});
