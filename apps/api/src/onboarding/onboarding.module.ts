import { Module } from '@nestjs/common';
import { ScopeService } from '../common/guards/scope.service';
import { OnboardingController } from './onboarding.controller';
import { OnboardingService } from './onboarding.service';

@Module({
  controllers: [OnboardingController],
  providers: [OnboardingService, ScopeService],
})
export class OnboardingModule {}
