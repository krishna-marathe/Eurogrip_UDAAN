import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EquipmentCondition } from '@prisma/client';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CreateShipmentDto {
  @ApiProperty()
  @IsUUID()
  distributorId!: string;

  @ApiProperty()
  @IsUUID()
  dealerHubId!: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  allocationIds!: string[];

  @ApiPropertyOptional({ example: 'TRK-DEMO-001' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  trackingRef?: string;
}

export class InitiateHandoverDto {
  @ApiProperty()
  @IsUUID()
  allocationId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  evidenceNotes?: string;
}

export class AcknowledgeHandoverDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  evidenceNotes?: string;
}

export class CompleteUtilizationReviewDto {
  @ApiProperty({ enum: EquipmentCondition })
  @IsEnum(EquipmentCondition)
  equipmentCondition!: EquipmentCondition;

  @ApiProperty()
  @IsBoolean()
  isInUse!: boolean;

  @ApiProperty({ example: 'Daily (10–15 two-wheelers)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  usageFrequency!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  timeSavingsNotes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  capabilityNotes?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  mechanicFeedback?: string;
}
