import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ScopeService } from '../common/guards/scope.service';
import { RecognitionController } from './recognition.controller';
import { RecognitionService } from './recognition.service';

@Module({
  imports: [AuthModule],
  controllers: [RecognitionController],
  providers: [RecognitionService, ScopeService],
  exports: [RecognitionService],
})
export class RecognitionModule {}
