import { AuthService } from './auth.service';
import { EmailDeliveryService } from './email-delivery.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuthService production safety guard', () => {
  it('throws if DEMO_AUTH_ENABLED=true in production', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevDemo = process.env.DEMO_AUTH_ENABLED;
    process.env.NODE_ENV = 'production';
    process.env.DEMO_AUTH_ENABLED = 'true';

    const service = new AuthService(
      {} as PrismaService,
      new EmailDeliveryService(),
    );
    expect(() => service.onModuleInit()).toThrow(/forbidden/i);

    process.env.NODE_ENV = prevEnv;
    process.env.DEMO_AUTH_ENABLED = prevDemo;
  });

  it('allows forgotPassword when email provider is configured in production even with PUBLIC_REGISTRATION_ENABLED=false', async () => {
    const prevEnv = process.env.NODE_ENV;
    const prevReg = process.env.PUBLIC_REGISTRATION_ENABLED;
    const prevEmail = process.env.EMAIL_PROVIDER_ENABLED;
    const prevKey = process.env.RESEND_API_KEY;
    const prevFrom = process.env.EMAIL_FROM;
    const prevBase = process.env.PUBLIC_BASE_URL;

    process.env.NODE_ENV = 'production';
    process.env.PUBLIC_REGISTRATION_ENABLED = 'false';
    process.env.EMAIL_PROVIDER_ENABLED = 'true';
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.EMAIL_FROM = 'Eurogrip Udaan <onboarding@resend.dev>';
    process.env.PUBLIC_BASE_URL = 'https://eurogrip-udaan-pl38.vercel.app';

    const mockPrisma = {
      user: { findUnique: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const service = new AuthService(mockPrisma, new EmailDeliveryService());

    const forgotRes = await service.forgotPassword('missing@example.com');
    expect(forgotRes).toEqual({ ok: true, emailDeliveryConfigured: true });

    await expect(
      service.register({
        displayName: 'Blocked',
        email: 'blocked@example.com',
        password: 'LongTestPassword!2026',
        confirmPassword: 'LongTestPassword!2026',
        termsAccepted: true,
      }),
    ).rejects.toThrow(/restricted/i);

    process.env.NODE_ENV = prevEnv;
    process.env.PUBLIC_REGISTRATION_ENABLED = prevReg;
    process.env.EMAIL_PROVIDER_ENABLED = prevEmail;
    process.env.RESEND_API_KEY = prevKey;
    process.env.EMAIL_FROM = prevFrom;
    process.env.PUBLIC_BASE_URL = prevBase;
  });

  it('blocks forgotPassword in production when email provider is not configured', async () => {
    const prevEnv = process.env.NODE_ENV;
    const prevEmail = process.env.EMAIL_PROVIDER_ENABLED;
    process.env.NODE_ENV = 'production';
    process.env.EMAIL_PROVIDER_ENABLED = 'false';

    const service = new AuthService(
      {} as PrismaService,
      new EmailDeliveryService(),
    );
    await expect(service.forgotPassword('u@example.com')).rejects.toThrow(
      /email delivery provider/i,
    );

    process.env.NODE_ENV = prevEnv;
    process.env.EMAIL_PROVIDER_ENABLED = prevEmail;
  });
});
