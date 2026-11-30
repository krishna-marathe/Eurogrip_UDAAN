import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateProcurementBatchDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  allocationIds!: string[];
}

export class CreatePurchaseOrderDto {
  @ApiProperty()
  @IsUUID()
  batchId!: string;

  @ApiProperty()
  @IsUUID()
  supplierId!: string;

  @ApiProperty()
  @IsUUID()
  distributorId!: string;

  @ApiPropertyOptional({ example: 7 })
  @IsOptional()
  @IsInt()
  @Min(1)
  leadTimeDays?: number;
}

export class GoodsReceiptLineDto {
  @ApiProperty()
  @IsUUID()
  purchaseOrderItemId!: string;

  @ApiProperty()
  @IsInt()
  @Min(1)
  receivedQuantity!: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  acceptedQuantity!: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  rejectedQuantity!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  defectNotes?: string;
}

export class ReceiveGoodsDto {
  @ApiProperty({ type: [GoodsReceiptLineDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => GoodsReceiptLineDto)
  lines!: GoodsReceiptLineDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}

export class ReconcileInvoiceDto {
  @ApiProperty({ example: 'INV-DEMO-2026-001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  invoiceNumber!: string;

  @ApiProperty({ example: 75000 })
  @IsInt()
  @Min(1)
  amountPaise!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}
