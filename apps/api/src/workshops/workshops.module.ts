import { Module } from '@nestjs/common';
import { ScopeService } from '../common/guards/scope.service';
import { WorkshopsController } from './workshops.controller';
import { WorkshopsService } from './workshops.service';

@Module({
  controllers: [WorkshopsController],
  providers: [WorkshopsService, ScopeService],
  exports: [WorkshopsService, ScopeService],
})
export class WorkshopsModule {}
