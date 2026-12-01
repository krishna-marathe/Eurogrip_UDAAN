import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RecognitionTier } from '@prisma/client';
import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class IssueRecognitionDto {
  @ApiProperty()
  @IsUUID()
  workshopId!: string;

  @ApiPropertyOptional({ description: 'Required for SKILLED and EXPERT; null/omitted for workshop-level PARTNER' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiProperty({ enum: RecognitionTier })
  @IsEnum(RecognitionTier)
  level!: RecognitionTier;
}

export class RevokeRecognitionDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(400)
  reason!: string;
}
