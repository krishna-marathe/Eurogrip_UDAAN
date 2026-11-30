import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BenefitRequestStatus, N2VPriorityBand } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateBenefitRequestDto {
  @ApiProperty()
  @IsUUID()
  workshopId!: string;

  @ApiProperty()
  @IsUUID()
  catalogItemId!: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  quantity?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  linkedEquipmentId?: string;

  @ApiProperty({ example: 'Need accurate gauge to replace worn workshop gauge' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(400)
  reason!: string;

  @ApiProperty({ example: 'Daily air pressure checks (~15 vehicles/day)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  expectedUtilization!: string;

  @ApiProperty({ example: 'Faster and safer tyre pressure diagnostics' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  expectedBenefit!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  observations?: string;
}

export class ReviewNeedAssessmentDto {
  @ApiProperty({ minimum: 1, maximum: 5, example: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  need!: number;

  @ApiProperty({ minimum: 1, maximum: 5, example: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  utilization!: number;

  @ApiProperty({ minimum: 1, maximum: 5, example: 4 })
  @IsInt()
  @Min(1)
  @Max(5)
  businessImpact!: number;

  @ApiProperty({ minimum: 1, maximum: 5, example: 4 })
  @IsInt()
  @Min(1)
  @Max(5)
  costEffectiveness!: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 5, example: 3 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  priorHistory?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  workshopAssessmentId?: string;

  @ApiProperty({
    example: 'Verified worn gauge during Pune cluster inspection.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  rationale!: string;
}

export class ApproveBenefitRequestDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  overrideReason?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  acknowledgePriceChange?: boolean;
}

export class DecisionReasonDto {
  @ApiProperty({ example: 'Deferred to next cycle due to regional cap' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  reason!: string;
}

export class ListBenefitRequestsQueryDto {
  @ApiPropertyOptional({ enum: BenefitRequestStatus })
  @IsOptional()
  @IsEnum(BenefitRequestStatus)
  status?: BenefitRequestStatus;

  @ApiPropertyOptional({ enum: N2VPriorityBand })
  @IsOptional()
  @IsEnum(N2VPriorityBand)
  priorityBand?: N2VPriorityBand;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;
}

export class UpdateCatalogItemDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(100)
  unitPricePaise?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  notes?: string;
}
