import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ScopeService } from '../common/guards/scope.service';
import { IntelligenceController } from './intelligence.controller';
import { IntelligenceService } from './intelligence.service';

@Module({
  imports: [AuthModule],
  controllers: [IntelligenceController],
  providers: [IntelligenceService, ScopeService],
  exports: [IntelligenceService],
})
export class IntelligenceModule {}
