import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @ApiPropertyOptional({ example: 'dealer_pune' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  username?: string;

  @ApiPropertyOptional({ example: 'mechanic@example.com' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  email?: string;

  @ApiProperty({ example: 'StrongPassphrase!2026' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  password!: string;
}
