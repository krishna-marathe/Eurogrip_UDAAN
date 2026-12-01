import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ScopeService } from '../common/guards/scope.service';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';

@Module({
  imports: [AuthModule],
  controllers: [SupportController],
  providers: [SupportService, ScopeService],
  exports: [SupportService],
})
export class SupportModule {}
