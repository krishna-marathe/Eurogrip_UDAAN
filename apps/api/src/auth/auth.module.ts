import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EmailDeliveryService } from './email-delivery.service';

@Module({
  controllers: [AuthController],
  providers: [AuthService, EmailDeliveryService],
  exports: [EmailDeliveryService],
})
export class AuthModule {}
