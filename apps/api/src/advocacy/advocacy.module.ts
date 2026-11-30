import { Module } from '@nestjs/common';
import { ScopeService } from '../common/guards/scope.service';
import { AdvocacyController } from './advocacy.controller';
import { AdvocacyService } from './advocacy.service';

@Module({
  controllers: [AdvocacyController],
  providers: [AdvocacyService, ScopeService],
  exports: [AdvocacyService],
})
export class AdvocacyModule {}
