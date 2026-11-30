import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { OriginCsrfMiddleware } from './common/middleware/origin-csrf.middleware';
import { HealthController } from './health/health.controller';
import { PassportModule } from './passport/passport.module';
import { PrismaModule } from './prisma/prisma.module';
import { WorkshopsModule } from './workshops/workshops.module';

@Module({
  imports: [PrismaModule, AuthModule, WorkshopsModule, PassportModule],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(OriginCsrfMiddleware).forRoutes('*');
  }
}
