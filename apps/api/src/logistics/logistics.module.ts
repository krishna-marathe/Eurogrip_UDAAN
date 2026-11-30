import { Module } from '@nestjs/common';
import { ScopeService } from '../common/guards/scope.service';
import { LogisticsController } from './logistics.controller';
import { LogisticsService } from './logistics.service';

@Module({
  controllers: [LogisticsController],
  providers: [LogisticsService, ScopeService],
  exports: [LogisticsService],
})
export class LogisticsModule {}
