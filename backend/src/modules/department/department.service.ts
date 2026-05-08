import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../infrastructure/database/prisma.service';

@Injectable()
export class DepartmentService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: { name: string; code: string; description?: string; managerId?: string }) {
    return this.prisma.department.create({ data });
  }

  async findAll() {
    return this.prisma.department.findMany({
      where: { deletedAt: null },
      include: {
        manager: { select: { id: true, firstName: true, lastName: true } },
        _count: { select: { users: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findOne(id: string) {
    const dept = await this.prisma.department.findUnique({
      where: { id },
      include: { manager: true, users: { where: { isActive: true } } },
    });
    if (!dept) throw new NotFoundException('Department not found');
    return dept;
  }

  async update(id: string, data: any) {
    return this.prisma.department.update({ where: { id }, data });
  }

  async remove(id: string) {
    await this.prisma.department.update({
      where: { id }, data: { deletedAt: new Date(), isActive: false },
    });
    return { message: 'Department deleted' };
  }
}
