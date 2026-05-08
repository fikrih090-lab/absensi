import {
  Controller, Get, Post, Body, Param, Query, UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { LeaveService } from './leave.service';
import { CreateLeaveDto, ApproveLeaveDto } from './dto';
import { JwtAuthGuard, RolesGuard } from '../../common/guards';
import { CurrentUser, Roles } from '../../common/decorators';

@ApiTags('Leaves')
@Controller('api/v1/leaves')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class LeaveController {
  constructor(private readonly leaveService: LeaveService) {}

  @Post() @ApiOperation({ summary: 'Request leave' })
  create(@CurrentUser('sub') userId: string, @Body() dto: CreateLeaveDto) {
    return this.leaveService.create(userId, dto);
  }

  @Get() @ApiOperation({ summary: 'List leaves' })
  findAll(
    @Query('page') page?: number, @Query('limit') limit?: number,
    @Query('userId') userId?: string, @Query('status') status?: string,
  ) { return this.leaveService.findAll(+page || 1, +limit || 20, userId, status); }

  @Post(':id/approve')
  @UseGuards(RolesGuard) @Roles('SUPER_ADMIN', 'HR', 'MANAGER')
  @ApiOperation({ summary: 'Approve/reject leave' })
  approve(
    @Param('id') id: string, @CurrentUser('sub') approverId: string,
    @Body() dto: ApproveLeaveDto,
  ) { return this.leaveService.approve(id, approverId, dto); }

  @Post(':id/cancel') @ApiOperation({ summary: 'Cancel leave' })
  cancel(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.leaveService.cancel(id, userId);
  }
}
