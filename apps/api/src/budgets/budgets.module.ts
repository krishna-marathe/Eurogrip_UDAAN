import { Module } from '@nestjs/common';
import { ScopeService } from '../common/guards/scope.service';
import { BudgetsController } from './budgets.controller';
import { BudgetsService } from './budgets.service';

@Module({
  controllers: [BudgetsController],
  providers: [BudgetsService, ScopeService],
  exports: [BudgetsService],
})
export class BudgetsModule {}
