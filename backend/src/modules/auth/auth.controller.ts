// ============================================================================
// Auth Controller — Authentication API endpoints
// ============================================================================

import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Req,
  Param,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { LoginDto, RefreshTokenDto, RegisterDto, ChangePasswordDto } from './dto';
import { Public, CurrentUser, Roles } from '../../common/decorators';
import { JwtAuthGuard, RolesGuard } from '../../common/guards';

/**
 * AuthController exposes REST endpoints for authentication operations.
 *
 * Public routes:
 *  - POST /auth/login
 *  - POST /auth/refresh
 *
 * Protected routes:
 *  - POST /auth/register (SUPER_ADMIN, HR)
 *  - POST /auth/logout
 *  - GET /auth/profile
 *  - GET /auth/sessions
 *  - DELETE /auth/sessions/:id
 *  - POST /auth/change-password
 */
@ApiTags('Authentication')
@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ==========================================================================
  // PUBLIC ENDPOINTS
  // ==========================================================================

  /**
   * POST /auth/login — Authenticate user and return tokens.
   */
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User login', description: 'Authenticate with email and password' })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  async login(@Body() dto: LoginDto, @Req() req: Request) {
    const ipAddress = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];
    return this.authService.login(dto, ipAddress, userAgent);
  }

  /**
   * POST /auth/refresh — Refresh access token using refresh token.
   */
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token', description: 'Use refresh token to get new tokens' })
  @ApiResponse({ status: 200, description: 'Tokens refreshed' })
  @ApiResponse({ status: 401, description: 'Invalid refresh token' })
  async refreshToken(@Body() dto: RefreshTokenDto) {
    return this.authService.refreshToken(dto);
  }

  // ==========================================================================
  // PROTECTED ENDPOINTS
  // ==========================================================================

  /**
   * POST /auth/register — Register a new user (admin only).
   */
  @Post('register')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('SUPER_ADMIN', 'HR')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Register new user', description: 'Create a new user account (Admin/HR only)' })
  @ApiResponse({ status: 201, description: 'User registered' })
  @ApiResponse({ status: 409, description: 'Email/Employee ID already exists' })
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  /**
   * POST /auth/logout — Logout current session or all sessions.
   */
  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout', description: 'Invalidate current session' })
  async logout(@CurrentUser('sub') userId: string, @Req() req: Request) {
    const deviceId = req.headers['x-device-id'] as string;
    const ipAddress = req.ip || req.socket.remoteAddress;
    return this.authService.logout(userId, deviceId, ipAddress);
  }

  /**
   * GET /auth/profile — Get current user profile.
   */
  @Get('profile')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get profile', description: 'Get current user profile' })
  async getProfile(@CurrentUser('sub') userId: string) {
    return this.authService.getProfile(userId);
  }

  /**
   * POST /auth/change-password — Change current user's password.
   */
  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change password' })
  async changePassword(
    @CurrentUser('sub') userId: string,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(userId, dto);
  }

  /**
   * GET /auth/sessions — Get active device sessions.
   */
  @Get('sessions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get active sessions', description: 'List all active device sessions' })
  async getActiveSessions(@CurrentUser('sub') userId: string) {
    return this.authService.getActiveSessions(userId);
  }

  /**
   * DELETE /auth/sessions/:id — Revoke a specific device session.
   */
  @Delete('sessions/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke session', description: 'Revoke a specific device session' })
  async revokeSession(
    @CurrentUser('sub') userId: string,
    @Param('id') sessionId: string,
  ) {
    return this.authService.revokeSession(userId, sessionId);
  }
}
