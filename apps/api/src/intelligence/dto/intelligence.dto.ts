import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CohortGroupType,
  FraudCaseStatus,
  StockingType,
  WorkshopCategory,
} from '@prisma/client';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class AnalyticsFilterDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  regionId?: string;

  @ApiPropertyOptional({ enum: StockingType })
  @IsOptional()
  @IsEnum(StockingType)
  stockingType?: StockingType;

  @ApiPropertyOptional({ enum: WorkshopCategory })
  @IsOptional()
  @IsEnum(WorkshopCategory)
  category?: WorkshopCategory;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reportType?: string;
}

export class CreatePilotDto {
  @ApiProperty({ example: 'PILOT-KA-2027' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  code!: string;

  @ApiProperty({ example: 'Karnataka Pilot Evaluation (Demo)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name!: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(400)
  objective!: string;

  @ApiProperty({ default: 6 })
  @IsInt()
  @Min(1)
  @Max(24)
  observationMonths!: number;

  @ApiProperty({ default: 26000000 })
  @IsInt()
  @Min(0)
  indicativeBudgetPaise!: number;
}

export class AddPilotObservationDto {
  @ApiProperty({ enum: CohortGroupType })
  @IsEnum(CohortGroupType)
  groupType!: CohortGroupType;

  @ApiProperty({ enum: ['BEFORE', 'AFTER'] })
  @IsString()
  @IsNotEmpty()
  periodType!: 'BEFORE' | 'AFTER';

  @ApiProperty({ example: 60 })
  @IsInt()
  @Min(1)
  workshopCount!: number;

  @ApiProperty({ example: 6 })
  @IsNumber()
  @Min(0.5)
  exposureMonths!: number;

  @ApiProperty({ example: 320 })
  @IsInt()
  @Min(0)
  tyresSold!: number;

  @ApiPropertyOptional({ example: 400 })
  @IsOptional()
  @IsInt()
  @Min(0)
  recommendationOpportunities?: number;

  @ApiPropertyOptional({ example: 120 })
  @IsOptional()
  @IsInt()
  @Min(0)
  eurogripRecommendations?: number;

  @ApiProperty({ example: 'IMPORTED_PILOT_CSV' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  source!: string;
}

export class CalculateScenarioDto {
  @ApiProperty({ example: 10000 })
  @IsInt()
  @Min(1)
  @Max(1000000)
  enrolledWorkshops!: number;

  @ApiProperty({ example: 0.7 })
  @IsNumber()
  @Min(0)
  @Max(1)
  activeParticipationRate!: number;

  @ApiProperty({ example: 10 })
  @IsNumber()
  @Min(0)
  @Max(200)
  incrementalTyresPerActive!: number;

  @ApiProperty({ example: 1.0 })
  @IsNumber()
  @Min(0)
  @Max(1)
  exposureFactor!: number;

  @ApiProperty({ example: 100000 })
  @IsInt()
  @Min(100)
  realizationPerTyrePaise!: number;

  @ApiProperty({ example: 20000 })
  @IsInt()
  @Min(100)
  contributionPerTyrePaise!: number;

  @ApiProperty({ example: 125000 })
  @IsInt()
  @Min(0)
  variableCostPerEnrolledPaise!: number;

  @ApiProperty({ example: 150000000 })
  @IsInt()
  @Min(0)
  fixedCostPaise!: number;
}

export class SaveScenarioDto extends CalculateScenarioDto {
  @ApiProperty({ example: 'Conservative 10k Scenario' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;
}

export class ReviewFraudCaseDto {
  @ApiProperty({
    enum: [
      FraudCaseStatus.UNDER_REVIEW,
      FraudCaseStatus.EVIDENCE_REQUIRED,
      FraudCaseStatus.RESOLVED,
      FraudCaseStatus.DISMISSED,
    ],
  })
  @IsEnum(FraudCaseStatus)
  decision!: FraudCaseStatus;

  @ApiProperty({ example: 'Verified legitimate high-volume repair shop; dismissing flag.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  notes!: string;
}
