import {
  Controller, Get, Post, Put, Delete, Body, Param, UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ShiftService } from './shift.service';
import { CreateShiftDto, UpdateShiftDto } from './dto';
import { JwtAuthGuard, RolesGuard } from '../../common/guards';
import { Roles } from '../../common/decorators';

@ApiTags('Shifts')
@Controller('api/v1/shifts')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class ShiftController {
  constructor(private readonly shiftService: ShiftService) {}

  @Post() @Roles('SUPER_ADMIN', 'HR') @ApiOperation({ summary: 'Create shift' })
  create(@Body() dto: CreateShiftDto) { return this.shiftService.create(dto); }

  @Get() @ApiOperation({ summary: 'List shifts' })
  findAll() { return this.shiftService.findAll(); }

  @Get(':id') @ApiOperation({ summary: 'Get shift' })
  findOne(@Param('id') id: string) { return this.shiftService.findOne(id); }

  @Put(':id') @Roles('SUPER_ADMIN', 'HR') @ApiOperation({ summary: 'Update shift' })
  update(@Param('id') id: string, @Body() dto: UpdateShiftDto) {
    return this.shiftService.update(id, dto);
  }

  @Delete(':id') @Roles('SUPER_ADMIN') @ApiOperation({ summary: 'Delete shift' })
  remove(@Param('id') id: string) { return this.shiftService.remove(id); }
}
