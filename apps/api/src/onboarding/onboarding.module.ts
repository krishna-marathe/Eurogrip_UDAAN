import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ScopeService } from '../common/guards/scope.service';
import { OnboardingController } from './onboarding.controller';
import { OnboardingService } from './onboarding.service';

@Module({
  imports: [AuthModule],
  controllers: [OnboardingController],
  providers: [OnboardingService, ScopeService],
})
export class OnboardingModule {}
