import { assertAuthorizedResetTarget } from '../../prisma/seed-guard';

describe('Database Reset Safety Guard', () => {
  it('allows udaan_test and udaan_browser_test in non-production', () => {
    expect(
      assertAuthorizedResetTarget(
        'postgresql://udaan:pass@localhost:55432/udaan_test?schema=public',
        'test',
      ),
    ).toBe('udaan_test');

    expect(
      assertAuthorizedResetTarget(
        'postgresql://udaan:pass@localhost:55432/udaan_browser_test?schema=public',
        'development',
      ),
    ).toBe('udaan_browser_test');
  });

  it('fails closed on udaan_dev, production, unknown, or empty URLs', () => {
    expect(() =>
      assertAuthorizedResetTarget(
        'postgresql://udaan:pass@localhost:55432/udaan_dev?schema=public',
        'development',
      ),
    ).toThrow(/Refusing --reset/);

    expect(() =>
      assertAuthorizedResetTarget(
        'postgresql://udaan:pass@localhost:55432/udaan_test?schema=public',
        'production',
      ),
    ).toThrow(/NODE_ENV=production/);

    expect(() =>
      assertAuthorizedResetTarget(
        'postgresql://udaan:pass@postgres.prod.example.com:5432/udaan_test?schema=public',
        'development',
      ),
    ).toThrow(/non-local host/);

    expect(() => assertAuthorizedResetTarget('', 'development')).toThrow(
      /failing closed/,
    );
    expect(() =>
      assertAuthorizedResetTarget('not-a-valid-url', 'development'),
    ).toThrow(/failing closed/);
  });
});
