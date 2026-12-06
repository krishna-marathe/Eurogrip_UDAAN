import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LocationTier, Role, StockingType, WorkshopCategory } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class SubmitMechanicOnboardingDto {
  @ApiProperty({ example: 'Om Sai Two Wheeler Repair' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  businessName!: string;

  @ApiProperty({ example: 'Ramesh Shinde' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  ownerName!: string;

  @ApiProperty({ example: '9820001122' })
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  contactPhone!: string;

  @ApiProperty({ enum: WorkshopCategory })
  @IsEnum(WorkshopCategory)
  workshopCategory!: WorkshopCategory;

  @ApiProperty({ enum: StockingType })
  @IsEnum(StockingType)
  stockingType!: StockingType;

  @ApiPropertyOptional({ enum: LocationTier, default: LocationTier.URBAN })
  @IsOptional()
  @IsEnum(LocationTier)
  locationTier?: LocationTier;

  @ApiProperty()
  @IsUUID()
  regionId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  clusterId?: string;

  @ApiProperty({ example: 'Pune' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  city!: string;

  @ApiProperty({ example: 'Lane 4, Shivajinagar' })
  @IsString()
  @MinLength(4)
  @MaxLength(200)
  addressLine!: string;
}

export class SubmitDealerOnboardingDto {
  @ApiProperty({ example: 'Deccan Tyre Hub' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  businessName!: string;

  @ApiProperty({ example: 'Suresh Kulkarni' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  ownerName!: string;

  @ApiProperty({ example: '9820002233' })
  @IsString()
  @MinLength(10)
  @MaxLength(20)
  contactPhone!: string;

  @ApiProperty()
  @IsUUID()
  regionId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  clusterId?: string;

  @ApiProperty({ example: 'Pune' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  city!: string;

  @ApiProperty({ example: 'Plot 12, Market Yard' })
  @IsString()
  @MinLength(4)
  @MaxLength(200)
  addressLine!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  notes?: string;
}

export class ReviewOnboardingDto {
  @ApiProperty({ enum: ['APPROVE', 'REJECT', 'REQUEST_CORRECTION'] })
  @IsIn(['APPROVE', 'REJECT', 'REQUEST_CORRECTION'])
  decision!: 'APPROVE' | 'REJECT' | 'REQUEST_CORRECTION';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(400)
  reviewNotes?: string;
}

export class ProvisionStaffRoleDto {
  @ApiProperty({ example: 'staff.member@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ enum: [Role.FIELD_REP, Role.DISTRIBUTOR, Role.REGIONAL_ADMIN] })
  @IsIn([Role.FIELD_REP, Role.DISTRIBUTOR, Role.REGIONAL_ADMIN])
  role!: 'FIELD_REP' | 'DISTRIBUTOR' | 'REGIONAL_ADMIN';

  @ApiProperty()
  @IsUUID()
  territoryId!: string;
}

export class CreateInvitationDto {
  @ApiProperty({ example: 'participant@example.com' })
  @IsEmail()
  @MaxLength(160)
  email!: string;

  @ApiProperty({ example: 'Ananya Joshi' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  displayName!: string;

  @ApiProperty({
    enum: [
      Role.MECHANIC,
      Role.DEALER,
      Role.FIELD_REP,
      Role.DISTRIBUTOR,
      Role.REGIONAL_ADMIN,
    ],
  })
  @IsIn([
    Role.MECHANIC,
    Role.DEALER,
    Role.FIELD_REP,
    Role.DISTRIBUTOR,
    Role.REGIONAL_ADMIN,
  ])
  role!: 'MECHANIC' | 'DEALER' | 'FIELD_REP' | 'DISTRIBUTOR' | 'REGIONAL_ADMIN';

  @ApiProperty()
  @IsUUID()
  territoryId!: string;

  @ApiPropertyOptional({ enum: ['en', 'hi', 'mr'], default: 'en' })
  @IsOptional()
  @IsIn(['en', 'hi', 'mr'])
  language?: 'en' | 'hi' | 'mr';
}
