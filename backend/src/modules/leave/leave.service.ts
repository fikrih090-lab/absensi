import {
  Injectable, NotFoundException, BadRequestException, Logger,
} from '@nestjs/common';
import dayjs from 'dayjs';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { CreateLeaveDto, ApproveLeaveDto } from './dto';
import { LeaveStatus, AttendanceStatus } from '@prisma/client';
import { calculateSkip, calculateTotalPages } from '../../common/utils';

@Injectable()
export class LeaveService {
  private readonly logger = new Logger(LeaveService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateLeaveDto) {
    const start = dayjs(dto.startDate);
    const end = dayjs(dto.endDate);
    if (end.isBefore(start)) throw new BadRequestException('End date must be after start date');

    const totalDays = end.diff(start, 'day') + 1;

    // Check overlapping leaves
    const overlap = await this.prisma.leave.findFirst({
      where: {
        userId,
        status: { in: [LeaveStatus.PENDING, LeaveStatus.APPROVED] },
        OR: [
          { startDate: { lte: new Date(dto.endDate) }, endDate: { gte: new Date(dto.startDate) } },
        ],
      },
    });
    if (overlap) throw new BadRequestException('You have an overlapping leave request');

    return this.prisma.leave.create({
      data: {
        userId,
        type: dto.type,
        startDate: new Date(dto.startDate),
        endDate: new Date(dto.endDate),
        totalDays,
        reason: dto.reason,
        attachment: dto.attachment,
      },
    });
  }

  async findAll(page = 1, limit = 20, userId?: string, status?: string) {
    const skip = calculateSkip(page, limit);
    const where: any = { deletedAt: null };
    if (userId) where.userId = userId;
    if (status) where.status = status as LeaveStatus;

    const [data, total] = await Promise.all([
      this.prisma.leave.findMany({
        where, skip, take: limit,
        include: {
          user: { select: { id: true, firstName: true, lastName: true, employeeId: true } },
          approver: { select: { id: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.leave.count({ where }),
    ]);

    return { data, meta: { page, limit, total, totalPages: calculateTotalPages(total, limit) } };
  }

  async approve(leaveId: string, approverId: string, dto: ApproveLeaveDto) {
    const leave = await this.prisma.leave.findUnique({ where: { id: leaveId } });
    if (!leave) throw new NotFoundException('Leave not found');
    if (leave.status !== LeaveStatus.PENDING) throw new BadRequestException('Already processed');

    if (dto.decision === 'APPROVED') {
      // Mark attendance as ON_LEAVE for each day
      const start = dayjs(leave.startDate);
      const end = dayjs(leave.endDate);
      for (let d = start; d.isBefore(end) || d.isSame(end); d = d.add(1, 'day')) {
        await this.prisma.attendance.upsert({
          where: { userId_date: { userId: leave.userId, date: d.toDate() } },
          create: {
            userId: leave.userId,
            date: d.toDate(),
            status: AttendanceStatus.ON_LEAVE,
          },
          update: { status: AttendanceStatus.ON_LEAVE },
        });
      }

      await this.prisma.leave.update({
        where: { id: leaveId },
        data: { status: LeaveStatus.APPROVED, approverId, approvedAt: new Date() },
      });
    } else {
      await this.prisma.leave.update({
        where: { id: leaveId },
        data: {
          status: LeaveStatus.REJECTED, approverId,
          rejectedAt: new Date(), rejectReason: dto.rejectReason,
        },
      });
    }

    return { message: `Leave ${dto.decision.toLowerCase()}` };
  }

  async cancel(leaveId: string, userId: string) {
    const leave = await this.prisma.leave.findFirst({
      where: { id: leaveId, userId, status: LeaveStatus.PENDING },
    });
    if (!leave) throw new NotFoundException('Cannot cancel this leave');

    await this.prisma.leave.update({
      where: { id: leaveId },
      data: { status: LeaveStatus.CANCELLED },
    });
    return { message: 'Leave cancelled' };
  }
}
