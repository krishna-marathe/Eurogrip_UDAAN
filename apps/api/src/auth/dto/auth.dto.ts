import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Aarav Auto Care' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  displayName!: string;

  @ApiProperty({ example: 'aarav.workshop@example.com' })
  @IsEmail()
  @MaxLength(160)
  email!: string;

  @ApiProperty({ minLength: 10, maxLength: 512 })
  @IsString()
  @MinLength(10)
  @MaxLength(512)
  password!: string;

  @ApiProperty({ minLength: 10, maxLength: 512 })
  @IsString()
  @MinLength(10)
  @MaxLength(512)
  confirmPassword!: string;

  @ApiPropertyOptional({ enum: ['en', 'hi', 'mr'], default: 'en' })
  @IsOptional()
  @IsIn(['en', 'hi', 'mr'])
  language?: 'en' | 'hi' | 'mr';

  @ApiProperty({ example: true })
  @IsBoolean()
  termsAccepted!: boolean;
}

export class VerifyEmailDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  token!: string;
}

export class EmailOnlyDto {
  @ApiProperty({ example: 'aarav.workshop@example.com' })
  @IsEmail()
  @MaxLength(160)
  email!: string;
}

export class ResetPasswordDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  token!: string;

  @ApiProperty({ minLength: 10, maxLength: 512 })
  @IsString()
  @MinLength(10)
  @MaxLength(512)
  newPassword!: string;

  @ApiProperty({ minLength: 10, maxLength: 512 })
  @IsString()
  @MinLength(10)
  @MaxLength(512)
  confirmPassword!: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  currentPassword!: string;

  @ApiProperty({ minLength: 10, maxLength: 512 })
  @IsString()
  @MinLength(10)
  @MaxLength(512)
  newPassword!: string;

  @ApiProperty({ minLength: 10, maxLength: 512 })
  @IsString()
  @MinLength(10)
  @MaxLength(512)
  confirmPassword!: string;
}

export class NotificationPreferencesDto {
  @IsOptional()
  @IsBoolean()
  inAppEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  learningUpdates?: boolean;

  @IsOptional()
  @IsBoolean()
  equipmentUpdates?: boolean;

  @IsOptional()
  @IsBoolean()
  supportUpdates?: boolean;
}

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  displayName?: string;

  @IsOptional()
  @IsIn(['en', 'hi', 'mr'])
  language?: 'en' | 'hi' | 'mr';

  @IsOptional()
  notificationPreferences?: NotificationPreferencesDto;
}

export class CloseAccountDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  password!: string;
}

export class AcceptInvitationDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  token!: string;

  @ApiProperty({ minLength: 10, maxLength: 512 })
  @IsString()
  @MinLength(10)
  @MaxLength(512)
  password!: string;

  @ApiProperty({ minLength: 10, maxLength: 512 })
  @IsString()
  @MinLength(10)
  @MaxLength(512)
  confirmPassword!: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  termsAccepted!: boolean;
}
