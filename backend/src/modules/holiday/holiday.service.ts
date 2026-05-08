import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';

@Injectable()
export class HolidayService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: { name: string; date: string; description?: string; isRecurring?: boolean }) {
    return this.prisma.holiday.create({
      data: { ...data, date: new Date(data.date) },
    });
  }

  async findAll(year?: number) {
    const where: any = {};
    if (year) {
      where.date = {
        gte: new Date(`${year}-01-01`),
        lte: new Date(`${year}-12-31`),
      };
    }
    return this.prisma.holiday.findMany({ where, orderBy: { date: 'asc' } });
  }

  async update(id: string, data: any) {
    if (data.date) data.date = new Date(data.date);
    return this.prisma.holiday.update({ where: { id }, data });
  }

  async remove(id: string) {
    await this.prisma.holiday.delete({ where: { id } });
    return { message: 'Holiday deleted' };
  }
}
