process.env.DATABASE_URL =
  'postgresql://udaan:udaan_dev_password_change_me@localhost:55432/udaan_test?schema=public';
process.env.DIRECT_URL = process.env.DATABASE_URL;
process.env.DEMO_AUTH_ENABLED = 'true';
process.env.TEST_CAPTURE_AUTH_TOKENS = 'true';
process.env.JWT_SECRET = 'isolated_test_jwt_secret_32_chars_min';
