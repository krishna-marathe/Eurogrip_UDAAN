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
});
