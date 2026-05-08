import {
  Controller, Get, Post, Put, Delete, Body, Param, UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { DepartmentService } from './department.service';
import { JwtAuthGuard, RolesGuard } from '../../common/guards';
import { Roles } from '../../common/decorators';

@ApiTags('Departments')
@Controller('api/v1/departments')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class DepartmentController {
  constructor(private readonly departmentService: DepartmentService) {}

  @Post() @Roles('SUPER_ADMIN', 'HR') @ApiOperation({ summary: 'Create department' })
  create(@Body() body: { name: string; code: string; description?: string; managerId?: string }) {
    return this.departmentService.create(body);
  }

  @Get() @ApiOperation({ summary: 'List departments' })
  findAll() { return this.departmentService.findAll(); }

  @Get(':id') @ApiOperation({ summary: 'Get department' })
  findOne(@Param('id') id: string) { return this.departmentService.findOne(id); }

  @Put(':id') @Roles('SUPER_ADMIN', 'HR') @ApiOperation({ summary: 'Update department' })
  update(@Param('id') id: string, @Body() body: any) {
    return this.departmentService.update(id, body);
  }

  @Delete(':id') @Roles('SUPER_ADMIN') @ApiOperation({ summary: 'Delete department' })
  remove(@Param('id') id: string) { return this.departmentService.remove(id); }
}
