import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google, sheets_v4 } from 'googleapis';
import dayjs from 'dayjs';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { SyncStatus } from '@prisma/client';

@Injectable()
export class GoogleSheetService {
  private readonly logger = new Logger(GoogleSheetService.name);
  private sheets: sheets_v4.Sheets;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.initializeClient();
  }

  private initializeClient() {
    const email = this.configService.get<string>('googleSheets.serviceAccountEmail');
    const key = this.configService.get<string>('googleSheets.privateKey');

    if (!email || !key) {
      this.logger.warn('Google Sheets not configured — skipping initialization');
      return;
    }

    const auth = new google.auth.JWT({
      email,
      key,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });

    this.sheets = google.sheets({ version: 'v4', auth });
    this.logger.log('Google Sheets API client initialized');
  }

  /**
   * Incremental sync — only sync records created after the last sync.
   */
  async syncAttendance() {
    if (!this.sheets) {
      this.logger.warn('Google Sheets not configured');
      return;
    }

    const spreadsheetId = this.configService.get<string>('googleSheets.spreadsheetId');
    const sheetName = 'Attendance';

    // Create sync log
    const syncLog = await this.prisma.syncLog.create({
      data: {
        type: 'google-sheet',
        status: SyncStatus.SYNCING,
        spreadsheetId,
        sheetName,
        startedAt: new Date(),
      },
    });

    try {
      // Get last synced ID for incremental sync
      const lastSync = await this.prisma.syncLog.findFirst({
        where: { type: 'google-sheet', status: SyncStatus.COMPLETED },
        orderBy: { completedAt: 'desc' },
      });

      const where: any = {};
      if (lastSync?.lastSyncedId) {
        where.createdAt = { gt: lastSync.completedAt };
      }

      // Fetch new records
      const records = await this.prisma.attendance.findMany({
        where,
        include: {
          user: { select: { employeeId: true, firstName: true, lastName: true } },
          shift: { select: { name: true } },
        },
        orderBy: { createdAt: 'asc' },
        take: 500, // Batch limit
      });

      if (records.length === 0) {
        await this.prisma.syncLog.update({
          where: { id: syncLog.id },
          data: { status: SyncStatus.COMPLETED, completedAt: new Date(), recordCount: 0 },
        });
        return { synced: 0 };
      }

      // Transform to rows
      const rows = records.map((r) => [
        r.user.employeeId,
        `${r.user.firstName} ${r.user.lastName || ''}`.trim(),
        dayjs(r.date).format('YYYY-MM-DD'),
        r.shift?.name || '-',
        r.checkInTime ? dayjs(r.checkInTime).format('HH:mm:ss') : '-',
        r.checkOutTime ? dayjs(r.checkOutTime).format('HH:mm:ss') : '-',
        r.status,
        r.lateMinutes.toString(),
        r.overtimeMinutes.toString(),
        r.workMinutes.toString(),
      ]);

      // Batch append to Google Sheets
      await this.sheets.spreadsheets.values.append({
        spreadsheetId,
        range: `${sheetName}!A:J`,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: rows },
      });

      // Update sync log
      await this.prisma.syncLog.update({
        where: { id: syncLog.id },
        data: {
          status: SyncStatus.COMPLETED,
          completedAt: new Date(),
          recordCount: records.length,
          lastSyncedId: records[records.length - 1].id,
        },
      });

      this.logger.log(`Google Sheets sync: ${records.length} records synced`);
      return { synced: records.length };
    } catch (error) {
      await this.prisma.syncLog.update({
        where: { id: syncLog.id },
        data: {
          status: SyncStatus.FAILED,
          failedAt: new Date(),
          failReason: error.message,
          retryCount: { increment: 1 },
        },
      });
      this.logger.error(`Google Sheets sync failed: ${error.message}`);
      throw error;
    }
  }

  async getSyncLogs(page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.syncLog.findMany({
        where: { type: 'google-sheet' },
        skip, take: limit, orderBy: { createdAt: 'desc' },
      }),
      this.prisma.syncLog.count({ where: { type: 'google-sheet' } }),
    ]);
    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }
}
