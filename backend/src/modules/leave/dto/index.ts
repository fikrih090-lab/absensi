import { IsNotEmpty, IsString, IsOptional, IsDateString, IsEnum } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LeaveType } from '@prisma/client';

export class CreateLeaveDto {
  @ApiProperty({ enum: LeaveType }) @IsNotEmpty() @IsEnum(LeaveType) type: LeaveType;
  @ApiProperty() @IsNotEmpty() @IsDateString() startDate: string;
  @ApiProperty() @IsNotEmpty() @IsDateString() endDate: string;
  @ApiProperty() @IsNotEmpty() @IsString() reason: string;
  @ApiPropertyOptional() @IsOptional() @IsString() attachment?: string;
}

export class ApproveLeaveDto {
  @ApiProperty({ enum: ['APPROVED', 'REJECTED'] })
  @IsNotEmpty() @IsString() decision: 'APPROVED' | 'REJECTED';
  @ApiPropertyOptional() @IsOptional() @IsString() rejectReason?: string;
}
