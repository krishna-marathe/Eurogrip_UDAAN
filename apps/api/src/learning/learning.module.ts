import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ScopeService } from '../common/guards/scope.service';
import { LearningController } from './learning.controller';
import { LearningService } from './learning.service';

@Module({
  imports: [AuthModule],
  controllers: [LearningController],
  providers: [LearningService, ScopeService],
  exports: [LearningService],
})
export class LearningModule {}
