import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ObservationState,
  TyreHealthOutcome,
  TyreVehicleCategory,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class ObservationItemDto {
  @ApiProperty({ example: 'TREAD_WEAR' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  aspect!: string;

  @ApiProperty({ enum: ObservationState })
  @IsEnum(ObservationState)
  state!: ObservationState;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  detail?: string;
}

export class CreateTyreHealthCheckDto {
  @ApiProperty()
  @IsUUID()
  workshopId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  clientOperationId?: string;

  @ApiProperty({ enum: TyreVehicleCategory })
  @IsEnum(TyreVehicleCategory)
  vehicleCategory!: TyreVehicleCategory;

  @ApiProperty({ example: 'REAR' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  tyrePosition!: string;

  @ApiPropertyOptional({ example: '90/100-10' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  tyreSize?: string;

  @ApiPropertyOptional({ example: 32 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  pressurePsi?: number;

  @ApiProperty({ enum: TyreHealthOutcome })
  @IsEnum(TyreHealthOutcome)
  outcome!: TyreHealthOutcome;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @ApiProperty({ type: [ObservationItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ObservationItemDto)
  observations!: ObservationItemDto[];
}
