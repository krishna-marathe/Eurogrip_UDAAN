import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'dealer_pune' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  username!: string;

  @ApiProperty({ example: 'UdaanDemo!2026' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password!: string;
}
