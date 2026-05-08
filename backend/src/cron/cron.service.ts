// ============================================================================
// Cron Service — Scheduled background jobs
// ============================================================================

import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import dayjs from 'dayjs';
import { PrismaService } from '../infrastructure/database/prisma.service';
import { AttendanceStatus } from '@prisma/client';

@Injectable()
export class CronService {
  private readonly logger = new Logger(CronService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Check for absent employees every day at 11:00 AM.
   * Creates ABSENT records for employees who haven't checked in.
   */
  @Cron('0 11 * * 1-5') // Monday-Friday at 11:00
  async checkAbsentEmployees() {
    this.logger.log('Running absent employee check...');
    const today = dayjs().startOf('day').toDate();

    // Check if today is a holiday
    const holiday = await this.prisma.holiday.findUnique({ where: { date: today } });
    if (holiday) {
      this.logger.log('Today is a holiday — skipping absent check');
      return;
    }

    // Find employees without attendance today
    const absentEmployees = await this.prisma.user.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        attendances: { none: { date: today } },
      },
      select: { id: true, employeeId: true, firstName: true, shiftId: true },
    });

    for (const emp of absentEmployees) {
      await this.prisma.attendance.create({
        data: {
          userId: emp.id,
          shiftId: emp.shiftId,
          date: today,
          status: AttendanceStatus.ABSENT,
        },
      });
    }

    this.logger.log(`Marked ${absentEmployees.length} employees as ABSENT`);
  }

  /**
   * Generate daily recap at end of business day (6 PM).
   */
  @Cron('0 18 * * 1-5')
  async generateDailyRecap() {
    this.logger.log('Generating daily attendance recap...');
    const today = dayjs().startOf('day').toDate();

    const stats = await this.prisma.attendance.groupBy({
      by: ['status'],
      where: { date: today },
      _count: true,
    });

    this.logger.log(`Daily recap: ${JSON.stringify(stats)}`);
  }

  /**
   * Cleanup temporary export files older than 7 days.
   * Runs daily at midnight.
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async cleanupTempFiles() {
    this.logger.log('Cleaning up expired exports...');

    const expired = await this.prisma.exportHistory.findMany({
      where: { expiresAt: { lt: new Date() } },
    });

    const fs = await import('fs');
    for (const record of expired) {
      if (record.filePath && fs.existsSync(record.filePath)) {
        fs.unlinkSync(record.filePath);
      }
    }

    await this.prisma.exportHistory.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });

    this.logger.log(`Cleaned up ${expired.length} expired exports`);
  }

  /**
   * Retry failed notification jobs every 15 minutes.
   */
  @Cron('*/15 * * * *')
  async retryFailedNotifications() {
    const failed = await this.prisma.notification.findMany({
      where: { status: 'FAILED', retryCount: { lt: 3 } },
      take: 50,
    });

    if (failed.length > 0) {
      this.logger.log(`Retrying ${failed.length} failed notifications`);
      // Re-queue for processing
    }
  }

  /**
   * Google Sheets sync every 5 minutes.
   */
  @Cron('*/5 * * * *')
  async scheduledGoogleSheetSync() {
    this.logger.debug('Scheduled Google Sheet sync triggered');
    // This would call GoogleSheetService.syncAttendance()
    // Injected via module when fully wired
  }
}
