import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import * as ExcelJS from 'exceljs';
import dayjs from 'dayjs';
import * as path from 'path';
import * as fs from 'fs';
import { ExportStatus } from '@prisma/client';
import { calculateSkip, calculateTotalPages } from '../../common/utils';

@Injectable()
export class ExportService {
  private readonly logger = new Logger(ExportService.name);
  private readonly exportDir = path.join(process.cwd(), 'storage', 'exports');

  constructor(private readonly prisma: PrismaService) {
    // Ensure export directory exists
    if (!fs.existsSync(this.exportDir)) {
      fs.mkdirSync(this.exportDir, { recursive: true });
    }
  }

  /**
   * Create an export job and queue it for processing.
   */
  async createExportJob(userId: string, type: string, filters: Record<string, any>) {
    const fileName = `${type}_${dayjs().format('YYYYMMDD_HHmmss')}.xlsx`;

    const exportHistory = await this.prisma.exportHistory.create({
      data: {
        userId,
        type,
        fileName,
        filters,
        status: ExportStatus.QUEUED,
      },
    });

    // Process immediately (in production, this would be queued via BullMQ)
    this.processExport(exportHistory.id, type, filters).catch((err) => {
      this.logger.error(`Export failed: ${err.message}`);
    });

    return exportHistory;
  }

  /**
   * Process an export job — generates the XLSX file.
   */
  async processExport(exportId: string, type: string, filters: Record<string, any>) {
    await this.prisma.exportHistory.update({
      where: { id: exportId },
      data: { status: ExportStatus.PROCESSING, startedAt: new Date() },
    });

    try {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Attendance System';
      workbook.created = new Date();

      let filePath: string;

      switch (type) {
        case 'attendance':
          filePath = await this.generateAttendanceReport(workbook, filters);
          break;
        case 'late':
          filePath = await this.generateLateReport(workbook, filters);
          break;
        case 'overtime':
          filePath = await this.generateOvertimeReport(workbook, filters);
          break;
        case 'leave':
          filePath = await this.generateLeaveReport(workbook, filters);
          break;
        default:
          filePath = await this.generateAttendanceReport(workbook, filters);
      }

      const stats = fs.statSync(filePath);

      await this.prisma.exportHistory.update({
        where: { id: exportId },
        data: {
          status: ExportStatus.COMPLETED,
          completedAt: new Date(),
          filePath,
          fileSize: stats.size,
          downloadUrl: `/api/v1/exports/download/${exportId}`,
          expiresAt: dayjs().add(7, 'day').toDate(),
        },
      });

      this.logger.log(`Export completed: ${exportId}`);
    } catch (error) {
      await this.prisma.exportHistory.update({
        where: { id: exportId },
        data: {
          status: ExportStatus.FAILED,
          failedAt: new Date(),
          failReason: error.message,
        },
      });
      throw error;
    }
  }

  /**
   * Generate attendance XLSX report with chunked processing.
   */
  private async generateAttendanceReport(
    workbook: ExcelJS.Workbook,
    filters: Record<string, any>,
  ): Promise<string> {
    const sheet = workbook.addWorksheet('Attendance Report');

    // Header styling
    sheet.columns = [
      { header: 'Employee ID', key: 'employeeId', width: 15 },
      { header: 'Name', key: 'name', width: 25 },
      { header: 'Department', key: 'department', width: 20 },
      { header: 'Date', key: 'date', width: 12 },
      { header: 'Shift', key: 'shift', width: 15 },
      { header: 'Check In', key: 'checkIn', width: 12 },
      { header: 'Check Out', key: 'checkOut', width: 12 },
      { header: 'Status', key: 'status', width: 12 },
      { header: 'Late (min)', key: 'lateMinutes', width: 12 },
      { header: 'OT (min)', key: 'overtimeMinutes', width: 12 },
      { header: 'Work (min)', key: 'workMinutes', width: 12 },
    ];

    // Style header row
    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern', pattern: 'solid',
      fgColor: { argb: 'FF2563EB' },
    };

    // Build query
    const where: any = { deletedAt: null };
    if (filters.startDate) where.date = { ...where.date, gte: new Date(filters.startDate) };
    if (filters.endDate) where.date = { ...where.date, lte: new Date(filters.endDate) };
    if (filters.departmentId) where.user = { departmentId: filters.departmentId };
    if (filters.userId) where.userId = filters.userId;
    if (filters.status) where.status = filters.status;

    // Chunk processing (100 records at a time)
    const CHUNK_SIZE = 100;
    let skip = 0;
    let hasMore = true;

    while (hasMore) {
      const records = await this.prisma.attendance.findMany({
        where, skip, take: CHUNK_SIZE,
        include: {
          user: { select: { employeeId: true, firstName: true, lastName: true, department: { select: { name: true } } } },
          shift: { select: { name: true } },
        },
        orderBy: { date: 'asc' },
      });

      for (const record of records) {
        sheet.addRow({
          employeeId: record.user.employeeId,
          name: `${record.user.firstName} ${record.user.lastName || ''}`.trim(),
          department: record.user.department?.name || '-',
          date: dayjs(record.date).format('YYYY-MM-DD'),
          shift: record.shift?.name || '-',
          checkIn: record.checkInTime ? dayjs(record.checkInTime).format('HH:mm') : '-',
          checkOut: record.checkOutTime ? dayjs(record.checkOutTime).format('HH:mm') : '-',
          status: record.status,
          lateMinutes: record.lateMinutes,
          overtimeMinutes: record.overtimeMinutes,
          workMinutes: record.workMinutes,
        });
      }

      hasMore = records.length === CHUNK_SIZE;
      skip += CHUNK_SIZE;
    }

    const filePath = path.join(this.exportDir, `attendance_${Date.now()}.xlsx`);
    await workbook.xlsx.writeFile(filePath);
    return filePath;
  }

  private async generateLateReport(workbook: ExcelJS.Workbook, filters: Record<string, any>): Promise<string> {
    const sheet = workbook.addWorksheet('Late Report');
    sheet.columns = [
      { header: 'Employee ID', key: 'employeeId', width: 15 },
      { header: 'Name', key: 'name', width: 25 },
      { header: 'Date', key: 'date', width: 12 },
      { header: 'Check In', key: 'checkIn', width: 12 },
      { header: 'Late Minutes', key: 'lateMinutes', width: 15 },
    ];

    const where: any = { isLate: true, deletedAt: null };
    if (filters.startDate) where.date = { gte: new Date(filters.startDate) };
    if (filters.endDate) where.date = { ...where.date, lte: new Date(filters.endDate) };

    const records = await this.prisma.attendance.findMany({
      where,
      include: { user: { select: { employeeId: true, firstName: true, lastName: true } } },
      orderBy: { date: 'asc' },
    });

    for (const r of records) {
      sheet.addRow({
        employeeId: r.user.employeeId,
        name: `${r.user.firstName} ${r.user.lastName || ''}`.trim(),
        date: dayjs(r.date).format('YYYY-MM-DD'),
        checkIn: r.checkInTime ? dayjs(r.checkInTime).format('HH:mm') : '-',
        lateMinutes: r.lateMinutes,
      });
    }

    const filePath = path.join(this.exportDir, `late_${Date.now()}.xlsx`);
    await workbook.xlsx.writeFile(filePath);
    return filePath;
  }

  private async generateOvertimeReport(workbook: ExcelJS.Workbook, filters: Record<string, any>): Promise<string> {
    const sheet = workbook.addWorksheet('Overtime Report');
    sheet.columns = [
      { header: 'Employee ID', key: 'employeeId', width: 15 },
      { header: 'Name', key: 'name', width: 25 },
      { header: 'Date', key: 'date', width: 12 },
      { header: 'Check Out', key: 'checkOut', width: 12 },
      { header: 'OT Minutes', key: 'otMinutes', width: 15 },
    ];

    const where: any = { isOvertime: true, deletedAt: null };
    if (filters.startDate) where.date = { gte: new Date(filters.startDate) };
    if (filters.endDate) where.date = { ...where.date, lte: new Date(filters.endDate) };

    const records = await this.prisma.attendance.findMany({
      where,
      include: { user: { select: { employeeId: true, firstName: true, lastName: true } } },
      orderBy: { date: 'asc' },
    });

    for (const r of records) {
      sheet.addRow({
        employeeId: r.user.employeeId,
        name: `${r.user.firstName} ${r.user.lastName || ''}`.trim(),
        date: dayjs(r.date).format('YYYY-MM-DD'),
        checkOut: r.checkOutTime ? dayjs(r.checkOutTime).format('HH:mm') : '-',
        otMinutes: r.overtimeMinutes,
      });
    }

    const filePath = path.join(this.exportDir, `overtime_${Date.now()}.xlsx`);
    await workbook.xlsx.writeFile(filePath);
    return filePath;
  }

  private async generateLeaveReport(workbook: ExcelJS.Workbook, filters: Record<string, any>): Promise<string> {
    const sheet = workbook.addWorksheet('Leave Report');
    sheet.columns = [
      { header: 'Employee ID', key: 'employeeId', width: 15 },
      { header: 'Name', key: 'name', width: 25 },
      { header: 'Type', key: 'type', width: 15 },
      { header: 'Start', key: 'start', width: 12 },
      { header: 'End', key: 'end', width: 12 },
      { header: 'Days', key: 'days', width: 8 },
      { header: 'Status', key: 'status', width: 12 },
    ];

    const where: any = { deletedAt: null };
    if (filters.startDate) where.startDate = { gte: new Date(filters.startDate) };
    if (filters.endDate) where.endDate = { lte: new Date(filters.endDate) };

    const records = await this.prisma.leave.findMany({
      where,
      include: { user: { select: { employeeId: true, firstName: true, lastName: true } } },
      orderBy: { startDate: 'asc' },
    });

    for (const r of records) {
      sheet.addRow({
        employeeId: r.user.employeeId,
        name: `${r.user.firstName} ${r.user.lastName || ''}`.trim(),
        type: r.type,
        start: dayjs(r.startDate).format('YYYY-MM-DD'),
        end: dayjs(r.endDate).format('YYYY-MM-DD'),
        days: r.totalDays,
        status: r.status,
      });
    }

    const filePath = path.join(this.exportDir, `leave_${Date.now()}.xlsx`);
    await workbook.xlsx.writeFile(filePath);
    return filePath;
  }

  async getExportHistory(userId: string, page = 1, limit = 20) {
    const skip = calculateSkip(page, limit);
    const [data, total] = await Promise.all([
      this.prisma.exportHistory.findMany({
        where: { userId }, skip, take: limit, orderBy: { createdAt: 'desc' },
      }),
      this.prisma.exportHistory.count({ where: { userId } }),
    ]);
    return { data, meta: { page, limit, total, totalPages: calculateTotalPages(total, limit) } };
  }

  async getDownloadFile(exportId: string) {
    const record = await this.prisma.exportHistory.findUnique({ where: { id: exportId } });
    if (!record || !record.filePath) throw new NotFoundException('Export not found');
    if (!fs.existsSync(record.filePath)) throw new NotFoundException('File no longer available');
    return { filePath: record.filePath, fileName: record.fileName };
  }
}
