import { Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { GoogleSheetService } from './google-sheet.service';
import { JwtAuthGuard, RolesGuard } from '../../common/guards';
import { Roles } from '../../common/decorators';

@ApiTags('Google Sheets')
@Controller('api/v1/google-sheets')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class GoogleSheetController {
  constructor(private readonly googleSheetService: GoogleSheetService) {}

  @Post('sync')
  @Roles('SUPER_ADMIN', 'HR')
  @ApiOperation({ summary: 'Trigger manual sync' })
  sync() { return this.googleSheetService.syncAttendance(); }

  @Get('logs')
  @Roles('SUPER_ADMIN', 'HR')
  @ApiOperation({ summary: 'Get sync logs' })
  getLogs(@Query('page') page?: number, @Query('limit') limit?: number) {
    return this.googleSheetService.getSyncLogs(+page || 1, +limit || 20);
  }
}
