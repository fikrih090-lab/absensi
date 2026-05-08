// ============================================================================
// Attendance Service — Core attendance business logic
// ============================================================================

import {
  Injectable, BadRequestException, NotFoundException,
  ConflictException, Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import dayjs from 'dayjs';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import {
  CheckInDto, CheckOutDto, AttendanceQueryDto,
  ManualCorrectionDto, ApprovalDto, OfflineSyncDto,
} from './dto';
import {
  isWithinGeofence, calculateLateMinutes, calculateOvertimeMinutes,
  calculateWorkMinutes, isWeekend, detectSuspiciousGps,
  calculateDistance, calculateSkip, calculateTotalPages,
} from '../../common/utils';
import { AttendanceStatus, CheckType, ApprovalStatus } from '@prisma/client';

@Injectable()
export class AttendanceService {
  private readonly logger = new Logger(AttendanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Process employee check-in with GPS/geofence validation.
   */
  async checkIn(
    userId: string, dto: CheckInDto, photoPath?: string,
    ipAddress?: string, userAgent?: string,
  ) {
    const today = dayjs().startOf('day').toDate();

    // Prevent duplicate
    if (!dto.offlineId) {
      const existing = await this.prisma.attendance.findUnique({
        where: { userId_date: { userId, date: today } },
      });
      if (existing?.checkInTime) {
        throw new ConflictException('You have already checked in today');
      }
    } else {
      const existingOffline = await this.prisma.attendance.findUnique({
        where: { offlineId: dto.offlineId },
      });
      if (existingOffline) return existingOffline;
    }

    // GPS validation
    const gpsCheck = detectSuspiciousGps(dto.latitude, dto.longitude);

    // Geofence check
    const officeLat = this.configService.get<number>('office.latitude');
    const officeLng = this.configService.get<number>('office.longitude');
    const officeRadius = this.configService.get<number>('office.radius');

    const officeLocations = await this.prisma.officeLocation.findMany({
      where: { isActive: true },
    });

    let withinGeofence = isWithinGeofence(dto.latitude, dto.longitude, officeLat, officeLng, officeRadius);

    if (!withinGeofence) {
      for (const office of officeLocations) {
        if (isWithinGeofence(dto.latitude, dto.longitude, office.latitude, office.longitude, office.radius)) {
          withinGeofence = true;
          break;
        }
      }
    }

    if (!withinGeofence) {
      const distance = calculateDistance(dto.latitude, dto.longitude, officeLat, officeLng);
      throw new BadRequestException(
        `You are ${Math.round(distance)}m from the office. Max: ${officeRadius}m`,
      );
    }

    // Get user shift
    const user = await this.prisma.user.findUnique({
      where: { id: userId }, include: { shift: true },
    });

    // Check holiday
    const holiday = await this.prisma.holiday.findUnique({ where: { date: today } });

    // Determine status
    let status: AttendanceStatus = AttendanceStatus.PRESENT;
    let isLate = false;
    let lateMinutes = 0;
    const checkInTime = new Date(dto.deviceTimestamp || new Date());

    if (holiday) {
      status = AttendanceStatus.HOLIDAY;
    } else if (isWeekend(today)) {
      status = AttendanceStatus.WEEKEND;
    } else if (user?.shift) {
      lateMinutes = calculateLateMinutes(user.shift.startTime, checkInTime, user.shift.graceMinutes);
      if (lateMinutes > 0) { isLate = true; status = AttendanceStatus.LATE; }
    }

    // Create/update attendance
    const attendance = await this.prisma.attendance.upsert({
      where: { userId_date: { userId, date: today } },
      create: {
        userId, shiftId: user?.shiftId, date: today, status,
        checkInTime, checkInLat: dto.latitude, checkInLng: dto.longitude,
        checkInPhoto: photoPath, checkInAddress: dto.address,
        isLate, lateMinutes, isOffline: dto.isOffline || false,
        isSynced: !dto.isOffline, offlineId: dto.offlineId,
        deviceTimestamp: new Date(dto.deviceTimestamp), notes: dto.notes,
      },
      update: {
        checkInTime, checkInLat: dto.latitude, checkInLng: dto.longitude,
        checkInPhoto: photoPath, checkInAddress: dto.address, isLate, lateMinutes, status,
      },
    });

    // Create log
    await this.prisma.attendanceLog.create({
      data: {
        attendanceId: attendance.id, checkType: CheckType.CHECK_IN,
        timestamp: checkInTime, latitude: dto.latitude, longitude: dto.longitude,
        photo: photoPath, address: dto.address, deviceId: dto.deviceId,
        ipAddress, userAgent, isValid: withinGeofence && !gpsCheck.isSuspicious,
        validationMsg: gpsCheck.isSuspicious ? gpsCheck.reason : null,
      },
    });

    this.logger.log(`Check-in: ${userId} at ${dayjs(checkInTime).format('HH:mm')} (${isLate ? 'LATE' : 'ON TIME'})`);
    return attendance;
  }

  /**
   * Process employee check-out with overtime calculation.
   */
  async checkOut(
    userId: string, dto: CheckOutDto, photoPath?: string,
    ipAddress?: string, userAgent?: string,
  ) {
    const today = dayjs().startOf('day').toDate();

    const attendance = await this.prisma.attendance.findUnique({
      where: { userId_date: { userId, date: today } },
      include: { user: { include: { shift: true } } },
    });

    if (!attendance) throw new NotFoundException('No check-in found for today');
    if (attendance.checkOutTime) throw new ConflictException('Already checked out');

    const checkOutTime = new Date(dto.deviceTimestamp || new Date());
    const workMinutes = calculateWorkMinutes(attendance.checkInTime, checkOutTime);

    let overtimeMinutes = 0;
    let isOvertime = false;

    if (attendance.user?.shift) {
      overtimeMinutes = calculateOvertimeMinutes(
        attendance.user.shift.endTime, checkOutTime,
        attendance.user.shift.overtimeMinutes || 30,
      );
      if (overtimeMinutes > 0) isOvertime = true;
    }

    const updated = await this.prisma.attendance.update({
      where: { id: attendance.id },
      data: {
        checkOutTime, checkOutLat: dto.latitude, checkOutLng: dto.longitude,
        checkOutPhoto: photoPath, checkOutAddress: dto.address,
        workMinutes, isOvertime, overtimeMinutes,
      },
    });

    await this.prisma.attendanceLog.create({
      data: {
        attendanceId: attendance.id, checkType: CheckType.CHECK_OUT,
        timestamp: checkOutTime, latitude: dto.latitude, longitude: dto.longitude,
        photo: photoPath, address: dto.address, deviceId: dto.deviceId,
        ipAddress, userAgent,
      },
    });

    this.logger.log(`Check-out: ${userId} (Work: ${workMinutes}min, OT: ${overtimeMinutes}min)`);
    return updated;
  }

  /**
   * Get today's attendance for a user.
   */
  async getTodayAttendance(userId: string) {
    const today = dayjs().startOf('day').toDate();
    return this.prisma.attendance.findUnique({
      where: { userId_date: { userId, date: today } },
      include: { shift: true, logs: { orderBy: { timestamp: 'asc' } } },
    });
  }

  /**
   * Query attendance with pagination.
   */
  async findAll(query: AttendanceQueryDto) {
    const { userId, departmentId, startDate, endDate, status, shiftId, page, limit } = query;
    const skip = calculateSkip(page, limit);
    const where: any = { deletedAt: null };

    if (userId) where.userId = userId;
    if (shiftId) where.shiftId = shiftId;
    if (status) where.status = status as AttendanceStatus;
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate);
      if (endDate) where.date.lte = new Date(endDate);
    }
    if (departmentId) where.user = { departmentId };

    const [data, total] = await Promise.all([
      this.prisma.attendance.findMany({
        where, skip, take: limit,
        include: {
          user: { select: { id: true, employeeId: true, firstName: true, lastName: true, department: { select: { name: true } } } },
          shift: { select: { id: true, name: true, startTime: true, endTime: true } },
        },
        orderBy: { date: 'desc' },
      }),
      this.prisma.attendance.count({ where }),
    ]);

    return { data, meta: { page, limit, total, totalPages: calculateTotalPages(total, limit) } };
  }

  /**
   * Get attendance by ID.
   */
  async findOne(id: string) {
    const attendance = await this.prisma.attendance.findUnique({
      where: { id },
      include: { user: true, shift: true, logs: true, corrections: true },
    });
    if (!attendance) throw new NotFoundException('Attendance not found');
    return attendance;
  }

  /**
   * Sync offline records (idempotent via offlineId).
   */
  async syncOfflineRecords(userId: string, dto: OfflineSyncDto) {
    const results = { synced: 0, duplicates: 0, errors: [] as string[] };

    for (const record of dto.records) {
      try {
        const existing = await this.prisma.attendance.findUnique({
          where: { offlineId: record.offlineId },
        });
        if (existing) { results.duplicates++; continue; }

        if (record.type === 'CHECK_IN') {
          await this.checkIn(userId, {
            latitude: record.latitude, longitude: record.longitude,
            deviceTimestamp: record.deviceTimestamp, address: record.address,
            notes: record.notes, offlineId: record.offlineId, isOffline: true,
          });
        } else {
          await this.checkOut(userId, {
            latitude: record.latitude, longitude: record.longitude,
            deviceTimestamp: record.deviceTimestamp, address: record.address,
            notes: record.notes, offlineId: record.offlineId, isOffline: true,
          });
        }
        results.synced++;
      } catch (e) {
        results.errors.push(`${record.offlineId}: ${e.message}`);
      }
    }
    return results;
  }

  /**
   * Request manual correction.
   */
  async requestCorrection(userId: string, dto: ManualCorrectionDto) {
    const attendance = await this.prisma.attendance.findUnique({ where: { id: dto.attendanceId } });
    if (!attendance) throw new NotFoundException('Attendance not found');

    return this.prisma.attendanceCorrection.create({
      data: {
        attendanceId: dto.attendanceId, requesterId: userId, reason: dto.reason,
        oldData: { checkInTime: attendance.checkInTime, checkOutTime: attendance.checkOutTime, status: attendance.status },
        newData: { checkInTime: dto.checkInTime, checkOutTime: dto.checkOutTime, status: dto.status, notes: dto.notes },
        status: ApprovalStatus.PENDING,
      },
    });
  }

  /**
   * Process correction approval.
   */
  async processApproval(approverId: string, dto: ApprovalDto) {
    const correction = await this.prisma.attendanceCorrection.findUnique({
      where: { id: dto.correctionId }, include: { attendance: true },
    });
    if (!correction) throw new NotFoundException('Correction not found');
    if (correction.status !== ApprovalStatus.PENDING) throw new BadRequestException('Already processed');

    if (dto.decision === 'APPROVED') {
      const newData = correction.newData as any;
      const updateData: any = {};
      if (newData.checkInTime) updateData.checkInTime = new Date(newData.checkInTime);
      if (newData.checkOutTime) updateData.checkOutTime = new Date(newData.checkOutTime);
      if (newData.status) updateData.status = newData.status;

      await this.prisma.attendance.update({ where: { id: correction.attendanceId }, data: updateData });
      await this.prisma.attendanceCorrection.update({
        where: { id: dto.correctionId },
        data: { status: ApprovalStatus.APPROVED, approverId, approvedAt: new Date() },
      });
    } else {
      await this.prisma.attendanceCorrection.update({
        where: { id: dto.correctionId },
        data: { status: ApprovalStatus.REJECTED, approverId, rejectedAt: new Date(), rejectReason: dto.rejectReason },
      });
    }

    return { message: `Correction ${dto.decision.toLowerCase()}` };
  }

  /**
   * Dashboard statistics.
   */
  async getDashboardStats(departmentId?: string) {
    const today = dayjs().startOf('day').toDate();
    const deptFilter = departmentId ? { departmentId } : {};

    const [present, late, onLeave, totalEmployees] = await Promise.all([
      this.prisma.attendance.count({ where: { date: today, status: AttendanceStatus.PRESENT, ...(departmentId ? { user: deptFilter } : {}) } }),
      this.prisma.attendance.count({ where: { date: today, status: AttendanceStatus.LATE, ...(departmentId ? { user: deptFilter } : {}) } }),
      this.prisma.attendance.count({ where: { date: today, status: AttendanceStatus.ON_LEAVE, ...(departmentId ? { user: deptFilter } : {}) } }),
      this.prisma.user.count({ where: { isActive: true, deletedAt: null, ...deptFilter } }),
    ]);

    const absent = totalEmployees - present - late - onLeave;
    const attendanceRate = totalEmployees > 0 ? Math.round(((present + late) / totalEmployees) * 100) : 0;

    return {
      date: today,
      stats: { totalEmployees, present, late, absent: Math.max(0, absent), onLeave, attendanceRate },
    };
  }
}
