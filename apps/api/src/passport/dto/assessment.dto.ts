import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AssessmentType, EquipmentCondition } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ToolObservationDto {
  @ApiProperty()
  @IsUUID()
  equipmentItemId!: string;

  @ApiProperty({ enum: EquipmentCondition })
  @IsEnum(EquipmentCondition)
  condition!: EquipmentCondition;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  quantity?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  notes?: string;
}

export class ActivitiesFrequencyDto {
  @ApiProperty({ example: 35 })
  @IsInt()
  @Min(0)
  @Max(1000)
  punctureRepairsPerWeek!: number;

  @ApiProperty({ example: 12 })
  @IsInt()
  @Min(0)
  @Max(1000)
  tyreChangesPerWeek!: number;

  @ApiProperty({ example: 80 })
  @IsInt()
  @Min(0)
  @Max(5000)
  airChecksPerWeek!: number;
}

export class CreateAssessmentDto {
  @ApiProperty({ enum: AssessmentType, default: AssessmentType.BASELINE })
  @IsEnum(AssessmentType)
  assessmentType!: AssessmentType;

  @ApiProperty({ type: ActivitiesFrequencyDto })
  @ValidateNested()
  @Type(() => ActivitiesFrequencyDto)
  activitiesFrequency!: ActivitiesFrequencyDto;

  @ApiProperty({ type: [String], example: ['Puncture Repair', 'Tube Change'] })
  @IsArray()
  @IsString({ each: true })
  capabilities!: string[];

  @ApiProperty({ type: [ToolObservationDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ToolObservationDto)
  existingTools!: ToolObservationDto[];

  @ApiProperty({ type: [ToolObservationDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ToolObservationDto)
  missingTools!: ToolObservationDto[];

  @ApiProperty({ example: 'Need accurate pressure gauge and tyre lever pair' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(400)
  priorityRequirements!: string;

  @ApiProperty({ example: 'Faster tubeless puncture turnaround without rim scratches' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(400)
  expectedBenefit!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  observations?: string;
}
