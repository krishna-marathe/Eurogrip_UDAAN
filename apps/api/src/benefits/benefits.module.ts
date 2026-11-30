import { Module } from '@nestjs/common';
import { ScopeService } from '../common/guards/scope.service';
import { BenefitsController } from './benefits.controller';
import { BenefitsService } from './benefits.service';

@Module({
  controllers: [BenefitsController],
  providers: [BenefitsService, ScopeService],
  exports: [BenefitsService],
})
export class BenefitsModule {}
