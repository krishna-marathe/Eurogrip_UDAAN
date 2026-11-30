import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AvailabilityStatus,
  PurchaseSourceType,
  TyreVehicleCategory,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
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

export class CreateReferralDto {
  @ApiProperty()
  @IsUUID()
  workshopId!: string;

  @ApiPropertyOptional({ enum: TyreVehicleCategory })
  @IsOptional()
  @IsEnum(TyreVehicleCategory)
  vehicleCategory?: TyreVehicleCategory;

  @ApiPropertyOptional({ example: 'Rear' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  tyrePosition?: string;

  @ApiPropertyOptional({ example: '90/100-10' })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  requestedTyreSize?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  requestedProductId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  preferredDealerHubId?: string;
}

export class ConfirmAvailabilityDto {
  @ApiProperty()
  @IsUUID()
  productId!: string;

  @ApiProperty({ enum: AvailabilityStatus })
  @IsEnum(AvailabilityStatus)
  status!: AvailabilityStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  notes?: string;
}

export class CreateFulfilmentRequestDto {
  @ApiProperty()
  @IsUUID()
  referralId!: string;

  @ApiProperty()
  @IsUUID()
  dealerHubId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  productId?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  quantity?: number;
}

export class ConfirmFulfilmentDto {
  @ApiProperty({
    enum: [
      AvailabilityStatus.CONFIRMED_AVAILABLE,
      AvailabilityStatus.CONFIRMED_UNAVAILABLE,
    ],
  })
  @IsEnum(AvailabilityStatus)
  availabilityStatus!: AvailabilityStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  notes?: string;
}

export class TyrePurchaseLineDto {
  @ApiProperty()
  @IsUUID()
  productId!: string;

  @ApiProperty({ minimum: 1, maximum: 50 })
  @IsInt()
  @Min(1)
  @Max(50)
  quantity!: number;
}

export class SubmitTyrePurchaseDto {
  @ApiProperty({ enum: PurchaseSourceType })
  @IsEnum(PurchaseSourceType)
  sourceType!: PurchaseSourceType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  workshopId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(128)
  referralToken?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(16)
  referralShortCode?: string;

  @ApiProperty({ example: 'INV-PUNE-2026-101' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  invoiceNumber!: string;

  @ApiProperty({ example: '2026-12-01' })
  @IsDateString()
  invoiceDate!: string;

  @ApiProperty({ type: [TyrePurchaseLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => TyrePurchaseLineDto)
  items!: TyrePurchaseLineDto[];

  @ApiPropertyOptional({ example: 'DEMO-EVIDENCE-REF-001' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  evidenceRef?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  evidenceNotes?: string;
}

export class PurchaseDecisionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  notes?: string;
}

export class ReversePurchaseDto {
  @ApiProperty({ example: 'Customer returned tyre / invoice cancelled' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  reason!: string;
}
