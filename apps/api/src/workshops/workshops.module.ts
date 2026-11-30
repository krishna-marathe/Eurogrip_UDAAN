import { Module } from '@nestjs/common';
import { ScopeService } from '../common/guards/scope.service';
import { WorkshopsController } from './workshops.controller';

@Module({
  controllers: [WorkshopsController],
  providers: [ScopeService],
})
export class WorkshopsModule {}
