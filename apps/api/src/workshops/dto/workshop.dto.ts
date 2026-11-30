import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  EquipmentCondition,
  LocationTier,
  StockingType,
  VerificationStatus,
  WorkshopCategory,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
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
  ValidateNested,
} from 'class-validator';

export class InitialEquipmentDto {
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

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;
}

export class CreateWorkshopDto {
  @ApiProperty({ example: 'Shivaji Puncture & Tyre Works (Demo)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'Mahesh Pawar (Demo)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  ownerName!: string;

  @ApiProperty({ example: '9820001234' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  contactPhone!: string;

  @ApiProperty({ enum: WorkshopCategory })
  @IsEnum(WorkshopCategory)
  category!: WorkshopCategory;

  @ApiProperty({ enum: StockingType })
  @IsEnum(StockingType)
  stockingType!: StockingType;

  @ApiProperty({ enum: LocationTier })
  @IsEnum(LocationTier)
  locationTier!: LocationTier;

  @ApiProperty({ type: [String], example: ['Puncture Repair', 'Air Fill'] })
  @IsArray()
  @IsString({ each: true })
  servicesOffered!: string[];

  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(1)
  @Max(100)
  workerCount!: number;

  @ApiProperty({ example: 'mr' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10)
  preferredLanguage!: string;

  @ApiProperty({ example: 'Pune' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  city!: string;

  @ApiProperty({ example: 'Demo Chowk, Kothrud, Pune' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  addressLine!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  latitude?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  longitude?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  dealerHubId?: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  consentAccepted!: boolean;

  @ApiPropertyOptional({
    example: 'mech_shivaji_demo',
    description: 'Optional local-demo mechanic username to provision',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  mechanicUsername?: string;

  @ApiPropertyOptional({ type: [InitialEquipmentDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InitialEquipmentDto)
  initialEquipment?: InitialEquipmentDto[];
}

export class UpdateWorkshopDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  ownerName?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  servicesOffered?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  workerCount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(10)
  preferredLanguage?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  addressLine?: string;
}

export class VerifyWorkshopDto {
  @ApiProperty({
    enum: [
      VerificationStatus.VERIFIED,
      VerificationStatus.REJECTED,
      VerificationStatus.CORRECTION_REQUIRED,
    ],
  })
  @IsEnum(VerificationStatus)
  decision!: VerificationStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class ListWorkshopsQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ enum: VerificationStatus })
  @IsOptional()
  @IsEnum(VerificationStatus)
  verificationStatus?: VerificationStatus;

  @ApiPropertyOptional({ enum: StockingType })
  @IsOptional()
  @IsEnum(StockingType)
  stockingType?: StockingType;

  @ApiPropertyOptional({ enum: WorkshopCategory })
  @IsOptional()
  @IsEnum(WorkshopCategory)
  category?: WorkshopCategory;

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
