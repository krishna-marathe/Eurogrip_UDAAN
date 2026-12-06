import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { EmailDeliveryService } from './email-delivery.service';
import { RateLimitService } from './rate-limit.service';

@Module({
  controllers: [AuthController],
  providers: [AuthService, EmailDeliveryService, RateLimitService],
  exports: [EmailDeliveryService, RateLimitService],
})
export class AuthModule {}
