import { Module } from '@nestjs/common';
import { ScopeService } from '../common/guards/scope.service';
import { PassportController } from './passport.controller';
import { PassportService } from './passport.service';

@Module({
  controllers: [PassportController],
  providers: [PassportService, ScopeService],
  exports: [PassportService],
})
export class PassportModule {}
