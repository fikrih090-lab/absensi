// ============================================================================
// Attendance DTOs — Data transfer objects for attendance operations
// ============================================================================

import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsOptional,
  IsBoolean,
  IsDateString,
  IsUUID,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

/**
 * CheckInDto — Payload for employee check-in.
 */
export class CheckInDto {
  @ApiProperty({ example: -6.2088, description: 'Current latitude' })
  @IsNotEmpty()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude: number;

  @ApiProperty({ example: 106.8456, description: 'Current longitude' })
  @IsNotEmpty()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude: number;

  @ApiPropertyOptional({ description: 'Device unique identifier' })
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiProperty({ description: 'Device local timestamp (ISO 8601)' })
  @IsNotEmpty()
  @IsDateString()
  deviceTimestamp: string;

  @ApiPropertyOptional({ description: 'Reverse-geocoded address string' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ description: 'Optional notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ description: 'Offline UUID (for offline sync deduplication)' })
  @IsOptional()
  @IsString()
  offlineId?: string;

  @ApiPropertyOptional({ description: 'Whether this was submitted offline', default: false })
  @IsOptional()
  @IsBoolean()
  isOffline?: boolean;
}

/**
 * CheckOutDto — Payload for employee check-out.
 */
export class CheckOutDto {
  @ApiProperty({ example: -6.2088, description: 'Current latitude' })
  @IsNotEmpty()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude: number;

  @ApiProperty({ example: 106.8456, description: 'Current longitude' })
  @IsNotEmpty()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude: number;

  @ApiPropertyOptional({ description: 'Device unique identifier' })
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiProperty({ description: 'Device local timestamp (ISO 8601)' })
  @IsNotEmpty()
  @IsDateString()
  deviceTimestamp: string;

  @ApiPropertyOptional({ description: 'Reverse-geocoded address string' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ description: 'Optional notes' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ description: 'Offline UUID' })
  @IsOptional()
  @IsString()
  offlineId?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isOffline?: boolean;
}

/**
 * AttendanceQueryDto — Filters for querying attendance records.
 */
export class AttendanceQueryDto {
  @ApiPropertyOptional({ description: 'Filter by user ID' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({ description: 'Filter by department ID' })
  @IsOptional()
  @IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ description: 'Start date (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'End date (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ description: 'Filter by status' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Filter by shift ID' })
  @IsOptional()
  @IsUUID()
  shiftId?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  limit?: number = 20;
}

/**
 * ManualCorrectionDto — Manual attendance correction request.
 */
export class ManualCorrectionDto {
  @ApiProperty({ description: 'Attendance ID to correct' })
  @IsNotEmpty()
  @IsUUID()
  attendanceId: string;

  @ApiProperty({ description: 'Reason for correction' })
  @IsNotEmpty()
  @IsString()
  reason: string;

  @ApiPropertyOptional({ description: 'Corrected check-in time' })
  @IsOptional()
  @IsDateString()
  checkInTime?: string;

  @ApiPropertyOptional({ description: 'Corrected check-out time' })
  @IsOptional()
  @IsDateString()
  checkOutTime?: string;

  @ApiPropertyOptional({ description: 'Corrected status' })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Corrected notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

/**
 * ApprovalDto — Approve or reject a correction request.
 */
export class ApprovalDto {
  @ApiProperty({ description: 'Correction request ID' })
  @IsNotEmpty()
  @IsUUID()
  correctionId: string;

  @ApiProperty({ description: 'Approval decision', enum: ['APPROVED', 'REJECTED'] })
  @IsNotEmpty()
  @IsString()
  decision: 'APPROVED' | 'REJECTED';

  @ApiPropertyOptional({ description: 'Reason for rejection' })
  @IsOptional()
  @IsString()
  rejectReason?: string;
}

/**
 * OfflineSyncDto — Batch sync of offline attendance records.
 */
export class OfflineSyncDto {
  @ApiProperty({ description: 'Array of offline attendance records', type: [CheckInDto] })
  @IsNotEmpty()
  records: Array<{
    offlineId: string;
    type: 'CHECK_IN' | 'CHECK_OUT';
    latitude: number;
    longitude: number;
    deviceTimestamp: string;
    address?: string;
    notes?: string;
    photo?: string; // Base64 encoded
  }>;
}
