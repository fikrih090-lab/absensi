// ============================================================================
// Auth Service — Core authentication business logic
// ============================================================================

import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { JwtPayload, JwtRefreshPayload } from '../../common/interfaces';
import { LoginDto, RefreshTokenDto, RegisterDto, ChangePasswordDto } from './dto';

/**
 * AuthService handles all authentication operations:
 * - User login with credential verification
 * - JWT access + refresh token generation
 * - Token refresh with rotation
 * - User registration
 * - Password management
 * - Device session tracking
 * - Activity logging
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  // ==========================================================================
  // LOGIN
  // ==========================================================================

  /**
   * Authenticate user with email/password and generate tokens.
   * Creates/updates device session for tracking.
   *
   * @param dto - Login credentials + device info
   * @param ipAddress - Client IP address
   * @param userAgent - Client user agent string
   * @returns Access token, refresh token, and user profile
   */
  async login(dto: LoginDto, ipAddress?: string, userAgent?: string) {
    const { email, password, deviceId, deviceName, deviceType, os, browser } = dto;

    // 1. Find user by email (include role for permissions)
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        role: true,
        department: true,
        shift: true,
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // 2. Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      // Log failed attempt
      await this.logActivity(user.id, 'login_failed', 'user', user.id, ipAddress, userAgent);
      throw new UnauthorizedException('Invalid email or password');
    }

    // 3. Generate tokens
    const tokens = await this.generateTokens(user, deviceId || uuidv4());

    // 4. Create/update device session
    const resolvedDeviceId = deviceId || uuidv4();
    await this.upsertDeviceSession({
      userId: user.id,
      deviceId: resolvedDeviceId,
      deviceName,
      deviceType,
      os,
      browser,
      ipAddress,
      refreshToken: tokens.refreshToken,
    });

    // 5. Update last login timestamp
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // 6. Log successful login
    await this.logActivity(user.id, 'login', 'user', user.id, ipAddress, userAgent);

    this.logger.log(`User ${user.email} logged in from ${ipAddress}`);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: {
        id: user.id,
        employeeId: user.employeeId,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
        avatar: user.avatar,
        role: user.role.name,
        department: user.department
          ? { id: user.department.id, name: user.department.name }
          : null,
        shift: user.shift
          ? { id: user.shift.id, name: user.shift.name, startTime: user.shift.startTime, endTime: user.shift.endTime }
          : null,
      },
    };
  }

  // ==========================================================================
  // REFRESH TOKEN
  // ==========================================================================

  /**
   * Refresh access token using a valid refresh token.
   * Implements token rotation — old refresh token is invalidated.
   *
   * @param dto - Refresh token payload
   * @returns New access and refresh tokens
   */
  async refreshToken(dto: RefreshTokenDto) {
    const { refreshToken, deviceId } = dto;

    try {
      // 1. Verify refresh token
      const payload = await this.jwtService.verifyAsync<JwtRefreshPayload>(
        refreshToken,
        { secret: this.configService.get<string>('jwt.refreshSecret') },
      );

      // 2. Find device session with this refresh token
      const session = await this.prisma.deviceSession.findFirst({
        where: {
          userId: payload.sub,
          refreshToken,
          isActive: true,
        },
      });

      if (!session) {
        throw new UnauthorizedException('Invalid refresh token — session not found');
      }

      // 3. Load user with role
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        include: { role: true },
      });

      if (!user || !user.isActive) {
        throw new UnauthorizedException('User account is inactive');
      }

      // 4. Generate new tokens (rotation)
      const tokens = await this.generateTokens(user, session.deviceId);

      // 5. Update session with new refresh token
      await this.prisma.deviceSession.update({
        where: { id: session.id },
        data: {
          refreshToken: tokens.refreshToken,
          lastActiveAt: new Date(),
        },
      });

      return {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  // ==========================================================================
  // LOGOUT
  // ==========================================================================

  /**
   * Logout user by invalidating their device session.
   *
   * @param userId - User ID
   * @param deviceId - Device to logout from (optional, all if not specified)
   */
  async logout(userId: string, deviceId?: string, ipAddress?: string) {
    if (deviceId) {
      // Logout from specific device
      await this.prisma.deviceSession.updateMany({
        where: { userId, deviceId },
        data: { isActive: false, refreshToken: null },
      });
    } else {
      // Logout from all devices
      await this.prisma.deviceSession.updateMany({
        where: { userId },
        data: { isActive: false, refreshToken: null },
      });
    }

    await this.logActivity(userId, 'logout', 'user', userId, ipAddress);
    this.logger.log(`User ${userId} logged out`);

    return { message: 'Logged out successfully' };
  }

  // ==========================================================================
  // REGISTER
  // ==========================================================================

  /**
   * Register a new user account.
   * Only SUPER_ADMIN and HR can register new users.
   *
   * @param dto - Registration data
   * @returns Created user profile
   */
  async register(dto: RegisterDto) {
    // Check for existing email
    const existingEmail = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existingEmail) {
      throw new ConflictException('Email already registered');
    }

    // Check for existing employee ID
    const existingEmpId = await this.prisma.user.findUnique({
      where: { employeeId: dto.employeeId },
    });
    if (existingEmpId) {
      throw new ConflictException('Employee ID already exists');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(dto.password, 12);

    // Create user
    const user = await this.prisma.user.create({
      data: {
        employeeId: dto.employeeId,
        email: dto.email,
        password: hashedPassword,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone,
        roleId: dto.roleId,
        departmentId: dto.departmentId,
        shiftId: dto.shiftId,
      },
      include: {
        role: true,
        department: true,
        shift: true,
      },
    });

    this.logger.log(`New user registered: ${user.email} (${user.employeeId})`);

    // Return user without password
    const { password: _, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }

  // ==========================================================================
  // CHANGE PASSWORD
  // ==========================================================================

  /**
   * Change user's password after verifying current password.
   *
   * @param userId - User ID
   * @param dto - Current and new password
   */
  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const isCurrentPasswordValid = await bcrypt.compare(
      dto.currentPassword,
      user.password,
    );

    if (!isCurrentPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    const hashedNewPassword = await bcrypt.hash(dto.newPassword, 12);

    await this.prisma.user.update({
      where: { id: userId },
      data: { password: hashedNewPassword },
    });

    // Invalidate all sessions (force re-login)
    await this.prisma.deviceSession.updateMany({
      where: { userId },
      data: { isActive: false, refreshToken: null },
    });

    this.logger.log(`User ${userId} changed password — all sessions invalidated`);

    return { message: 'Password changed successfully. Please login again.' };
  }

  // ==========================================================================
  // GET PROFILE
  // ==========================================================================

  /**
   * Get the current user's profile.
   */
  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        role: true,
        department: true,
        shift: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const { password: _, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }

  // ==========================================================================
  // SESSION MANAGEMENT
  // ==========================================================================

  /**
   * Get active device sessions for a user.
   */
  async getActiveSessions(userId: string) {
    return this.prisma.deviceSession.findMany({
      where: { userId, isActive: true },
      select: {
        id: true,
        deviceId: true,
        deviceName: true,
        deviceType: true,
        os: true,
        browser: true,
        ipAddress: true,
        lastActiveAt: true,
        createdAt: true,
      },
      orderBy: { lastActiveAt: 'desc' },
    });
  }

  /**
   * Revoke a specific device session.
   */
  async revokeSession(userId: string, sessionId: string) {
    await this.prisma.deviceSession.updateMany({
      where: { id: sessionId, userId },
      data: { isActive: false, refreshToken: null },
    });

    return { message: 'Session revoked successfully' };
  }

  // ==========================================================================
  // PRIVATE HELPERS
  // ==========================================================================

  /**
   * Generate JWT access and refresh tokens for a user.
   */
  private async generateTokens(
    user: any,
    deviceId: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const permissions: string[] = user.role?.permissions || [];

    const accessPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      employeeId: user.employeeId,
      role: user.role.name,
      permissions,
      departmentId: user.departmentId,
    };

    const refreshPayload: JwtRefreshPayload = {
      sub: user.id,
      deviceId,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: this.configService.get<string>('jwt.accessSecret'),
        expiresIn: this.configService.get<any>('jwt.accessExpiration'),
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: this.configService.get<string>('jwt.refreshSecret'),
        expiresIn: this.configService.get<any>('jwt.refreshExpiration'),
      }),
    ]);

    return { accessToken, refreshToken };
  }

  /**
   * Create or update a device session.
   */
  private async upsertDeviceSession(data: {
    userId: string;
    deviceId: string;
    deviceName?: string;
    deviceType?: string;
    os?: string;
    browser?: string;
    ipAddress?: string;
    refreshToken: string;
  }) {
    await this.prisma.deviceSession.upsert({
      where: {
        userId_deviceId: {
          userId: data.userId,
          deviceId: data.deviceId,
        },
      },
      create: {
        userId: data.userId,
        deviceId: data.deviceId,
        deviceName: data.deviceName,
        deviceType: data.deviceType,
        os: data.os,
        browser: data.browser,
        ipAddress: data.ipAddress,
        refreshToken: data.refreshToken,
        isActive: true,
      },
      update: {
        deviceName: data.deviceName,
        deviceType: data.deviceType,
        os: data.os,
        browser: data.browser,
        ipAddress: data.ipAddress,
        refreshToken: data.refreshToken,
        isActive: true,
        lastActiveAt: new Date(),
      },
    });
  }

  /**
   * Log user activity for audit trail.
   */
  private async logActivity(
    userId: string,
    action: string,
    entity?: string,
    entityId?: string,
    ipAddress?: string,
    userAgent?: string,
  ) {
    await this.prisma.activityLog.create({
      data: {
        userId,
        action,
        entity,
        entityId,
        ipAddress,
        userAgent,
      },
    });
  }
}
