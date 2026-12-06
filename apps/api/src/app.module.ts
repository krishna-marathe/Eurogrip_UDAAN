import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { AdvocacyModule } from './advocacy/advocacy.module';
import { AuthModule } from './auth/auth.module';
import { BenefitsModule } from './benefits/benefits.module';
import { BudgetsModule } from './budgets/budgets.module';
import { OriginCsrfMiddleware } from './common/middleware/origin-csrf.middleware';
import { HealthController } from './health/health.controller';
import { IntelligenceModule } from './intelligence/intelligence.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { LearningModule } from './learning/learning.module';
import { LogisticsModule } from './logistics/logistics.module';
import { PassportModule } from './passport/passport.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProcurementModule } from './procurement/procurement.module';
import { RecognitionModule } from './recognition/recognition.module';
import { SupportModule } from './support/support.module';
import { TyreHealthModule } from './tyre-health/tyre-health.module';
import { WorkshopsModule } from './workshops/workshops.module';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    OnboardingModule,
    WorkshopsModule,
    PassportModule,
    BenefitsModule,
    BudgetsModule,
    ProcurementModule,
    LogisticsModule,
    AdvocacyModule,
    IntelligenceModule,
    LearningModule,
    RecognitionModule,
    TyreHealthModule,
    SupportModule,
  ],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(OriginCsrfMiddleware).forRoutes('*');
  }
}
