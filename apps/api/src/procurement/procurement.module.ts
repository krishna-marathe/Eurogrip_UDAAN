import { Module } from '@nestjs/common';
import { ScopeService } from '../common/guards/scope.service';
import { ProcurementController } from './procurement.controller';
import { ProcurementService } from './procurement.service';

@Module({
  controllers: [ProcurementController],
  providers: [ProcurementService, ScopeService],
  exports: [ProcurementService],
})
export class ProcurementModule {}
