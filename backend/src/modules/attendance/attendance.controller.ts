// ============================================================================
// Attendance Controller — REST API endpoints for attendance
// ============================================================================

import {
  Controller, Post, Get, Body, Req, Param, Query,
  UseGuards, UseInterceptors, UploadedFile,
  HttpCode, HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import type { Request } from 'express';
import { AttendanceService } from './attendance.service';
import {
  CheckInDto, CheckOutDto, AttendanceQueryDto,
  ManualCorrectionDto, ApprovalDto, OfflineSyncDto,
} from './dto';
import { CurrentUser, Roles, Permissions } from '../../common/decorators';
import { JwtAuthGuard, RolesGuard, PermissionsGuard } from '../../common/guards';
import { PERMISSIONS } from '../../common/constants';

@ApiTags('Attendance')
@Controller('api/v1/attendance')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Post('check-in')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('photo'))
  @ApiOperation({ summary: 'Check in' })
  @ApiConsumes('multipart/form-data')
  async checkIn(
    @CurrentUser('sub') userId: string,
    @Body() dto: CheckInDto,
    @UploadedFile() photo: Express.Multer.File,
    @Req() req: Request,
  ) {
    const photoPath = photo ? `uploads/${photo.filename}` : undefined;
    return this.attendanceService.checkIn(
      userId, dto, photoPath,
      req.ip, req.headers['user-agent'],
    );
  }

  @Post('check-out')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(FileInterceptor('photo'))
  @ApiOperation({ summary: 'Check out' })
  @ApiConsumes('multipart/form-data')
  async checkOut(
    @CurrentUser('sub') userId: string,
    @Body() dto: CheckOutDto,
    @UploadedFile() photo: Express.Multer.File,
    @Req() req: Request,
  ) {
    const photoPath = photo ? `uploads/${photo.filename}` : undefined;
    return this.attendanceService.checkOut(
      userId, dto, photoPath,
      req.ip, req.headers['user-agent'],
    );
  }

  @Get('today')
  @ApiOperation({ summary: 'Get today attendance' })
  async getToday(@CurrentUser('sub') userId: string) {
    return this.attendanceService.getTodayAttendance(userId);
  }

  @Get('dashboard')
  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'HR', 'MANAGER')
  @ApiOperation({ summary: 'Dashboard stats' })
  async getDashboard(@Query('departmentId') departmentId?: string) {
    return this.attendanceService.getDashboardStats(departmentId);
  }

  @Get()
  @UseGuards(PermissionsGuard)
  @Permissions(PERMISSIONS.ATTENDANCE_VIEW_ALL)
  @ApiOperation({ summary: 'List attendances' })
  async findAll(@Query() query: AttendanceQueryDto) {
    return this.attendanceService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get attendance by ID' })
  async findOne(@Param('id') id: string) {
    return this.attendanceService.findOne(id);
  }

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sync offline records' })
  async syncOffline(
    @CurrentUser('sub') userId: string,
    @Body() dto: OfflineSyncDto,
  ) {
    return this.attendanceService.syncOfflineRecords(userId, dto);
  }

  @Post('correction')
  @ApiOperation({ summary: 'Request correction' })
  async requestCorrection(
    @CurrentUser('sub') userId: string,
    @Body() dto: ManualCorrectionDto,
  ) {
    return this.attendanceService.requestCorrection(userId, dto);
  }

  @Post('approval')
  @UseGuards(RolesGuard)
  @Roles('SUPER_ADMIN', 'HR', 'MANAGER')
  @ApiOperation({ summary: 'Approve/reject correction' })
  async processApproval(
    @CurrentUser('sub') approverId: string,
    @Body() dto: ApprovalDto,
  ) {
    return this.attendanceService.processApproval(approverId, dto);
  }
}
