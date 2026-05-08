// ============================================================================
// Auth DTOs — Data transfer objects for authentication
// ============================================================================

import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
  MaxLength,
  IsOptional,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * LoginDto — Credentials for user login.
 */
export class LoginDto {
  @ApiProperty({ example: 'admin@company.com', description: 'User email address' })
  @IsNotEmpty({ message: 'Email is required' })
  @IsEmail({}, { message: 'Invalid email format' })
  email: string;

  @ApiProperty({ example: 'Password123!', description: 'User password' })
  @IsNotEmpty({ message: 'Password is required' })
  @IsString()
  @MinLength(6, { message: 'Password must be at least 6 characters' })
  password: string;

  @ApiPropertyOptional({ description: 'Unique device identifier for session tracking' })
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiPropertyOptional({ description: 'Device name (e.g., "iPhone 15 Pro")' })
  @IsOptional()
  @IsString()
  deviceName?: string;

  @ApiPropertyOptional({ description: 'Device type: mobile, tablet, desktop' })
  @IsOptional()
  @IsString()
  deviceType?: string;

  @ApiPropertyOptional({ description: 'Operating system' })
  @IsOptional()
  @IsString()
  os?: string;

  @ApiPropertyOptional({ description: 'Browser name' })
  @IsOptional()
  @IsString()
  browser?: string;
}

/**
 * RefreshTokenDto — Refresh token payload for token rotation.
 */
export class RefreshTokenDto {
  @ApiProperty({ description: 'JWT refresh token' })
  @IsNotEmpty({ message: 'Refresh token is required' })
  @IsString()
  refreshToken: string;

  @ApiPropertyOptional({ description: 'Device identifier' })
  @IsOptional()
  @IsString()
  deviceId?: string;
}

/**
 * RegisterDto — User registration payload.
 */
export class RegisterDto {
  @ApiProperty({ example: 'EMP001', description: 'Employee ID' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(20)
  employeeId: string;

  @ApiProperty({ example: 'john@company.com' })
  @IsNotEmpty()
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'SecurePass123!' })
  @IsNotEmpty()
  @IsString()
  @MinLength(8, { message: 'Password must be at least 8 characters' })
  password: string;

  @ApiProperty({ example: 'John' })
  @IsNotEmpty()
  @IsString()
  @MaxLength(100)
  firstName: string;

  @ApiPropertyOptional({ example: 'Doe' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @ApiPropertyOptional({ example: '+6281234567890' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ description: 'Role ID (UUID)' })
  @IsNotEmpty()
  @IsString()
  roleId: string;

  @ApiPropertyOptional({ description: 'Department ID (UUID)' })
  @IsOptional()
  @IsString()
  departmentId?: string;

  @ApiPropertyOptional({ description: 'Shift ID (UUID)' })
  @IsOptional()
  @IsString()
  shiftId?: string;
}

/**
 * ChangePasswordDto — Change password payload.
 */
export class ChangePasswordDto {
  @ApiProperty({ description: 'Current password' })
  @IsNotEmpty()
  @IsString()
  currentPassword: string;

  @ApiProperty({ description: 'New password (min 8 chars)' })
  @IsNotEmpty()
  @IsString()
  @MinLength(8)
  newPassword: string;
}
