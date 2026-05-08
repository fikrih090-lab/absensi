import {
  Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { HolidayService } from './holiday.service';
import { JwtAuthGuard, RolesGuard } from '../../common/guards';
import { Roles } from '../../common/decorators';

@ApiTags('Holidays')
@Controller('api/v1/holidays')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class HolidayController {
  constructor(private readonly holidayService: HolidayService) {}

  @Post() @Roles('SUPER_ADMIN', 'HR') @ApiOperation({ summary: 'Create holiday' })
  create(@Body() body: { name: string; date: string; description?: string; isRecurring?: boolean }) {
    return this.holidayService.create(body);
  }

  @Get() @ApiOperation({ summary: 'List holidays' })
  findAll(@Query('year') year?: number) { return this.holidayService.findAll(+year); }

  @Put(':id') @Roles('SUPER_ADMIN', 'HR') @ApiOperation({ summary: 'Update holiday' })
  update(@Param('id') id: string, @Body() body: any) { return this.holidayService.update(id, body); }

  @Delete(':id') @Roles('SUPER_ADMIN') @ApiOperation({ summary: 'Delete holiday' })
  remove(@Param('id') id: string) { return this.holidayService.remove(id); }
}
