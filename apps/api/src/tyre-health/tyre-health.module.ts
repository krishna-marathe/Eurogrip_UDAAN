import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ScopeService } from '../common/guards/scope.service';
import { TyreHealthController } from './tyre-health.controller';
import { TyreHealthService } from './tyre-health.service';

@Module({
  imports: [AuthModule],
  controllers: [TyreHealthController],
  providers: [TyreHealthService, ScopeService],
  exports: [TyreHealthService],
})
export class TyreHealthModule {}
