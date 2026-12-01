import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PracticalOutcome, RecognitionTier } from '@prisma/client';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateLearningProgressDto {
  @ApiProperty()
  @IsUUID()
  workshopId!: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  completedCount!: number;
}

export class SubmitQuizDto {
  @ApiProperty()
  @IsUUID()
  workshopId!: string;

  @ApiProperty({ type: [Number] })
  @IsArray()
  @ArrayMinSize(1)
  @IsInt({ each: true })
  answers!: number[];
}

export class RecordPracticalAssessmentDto {
  @ApiProperty()
  @IsUUID()
  userId!: string;

  @ApiProperty()
  @IsUUID()
  workshopId!: string;

  @ApiProperty({ enum: [RecognitionTier.SKILLED, RecognitionTier.EXPERT] })
  @IsEnum(RecognitionTier)
  targetLevel!: RecognitionTier;

  @ApiProperty({ enum: PracticalOutcome })
  @IsEnum(PracticalOutcome)
  outcome!: PracticalOutcome;

  @ApiProperty()
  @IsObject()
  rubricScores!: Record<string, number>;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(600)
  evidenceNotes!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  assessmentVersion?: string;
}
