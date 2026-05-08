import { IsNotEmpty, IsString, IsOptional, IsInt, IsBoolean, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';

export class CreateShiftDto {
  @ApiProperty({ example: 'Morning Shift' }) @IsNotEmpty() @IsString() name: string;
  @ApiProperty({ example: 'SHIFT-A' }) @IsNotEmpty() @IsString() @MaxLength(20) code: string;
  @ApiProperty({ example: '08:00' }) @IsNotEmpty() @IsString() startTime: string;
  @ApiProperty({ example: '17:00' }) @IsNotEmpty() @IsString() endTime: string;
  @ApiPropertyOptional({ example: '12:00' }) @IsOptional() @IsString() breakStartTime?: string;
  @ApiPropertyOptional({ example: '13:00' }) @IsOptional() @IsString() breakEndTime?: string;
  @ApiPropertyOptional({ default: 15 }) @IsOptional() @IsInt() graceMinutes?: number;
  @ApiPropertyOptional({ default: 0 }) @IsOptional() @IsInt() overtimeMinutes?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isFlexible?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() flexStartMin?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() flexStartMax?: string;
}

export class UpdateShiftDto extends PartialType(CreateShiftDto) {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isActive?: boolean;
}
