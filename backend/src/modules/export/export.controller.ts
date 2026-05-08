import {
  Controller, Get, Post, Body, Param, Query, Res, UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import type { Response } from 'express';
import { ExportService } from './export.service';
import { JwtAuthGuard } from '../../common/guards';
import { CurrentUser } from '../../common/decorators';

@ApiTags('Exports')
@Controller('api/v1/exports')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class ExportController {
  constructor(private readonly exportService: ExportService) {}

  @Post()
  @ApiOperation({ summary: 'Create export job' })
  create(
    @CurrentUser('sub') userId: string,
    @Body() body: { type: string; filters: Record<string, any> },
  ) {
    return this.exportService.createExportJob(userId, body.type, body.filters);
  }

  @Get('history')
  @ApiOperation({ summary: 'Export history' })
  history(
    @CurrentUser('sub') userId: string,
    @Query('page') page?: number, @Query('limit') limit?: number,
  ) {
    return this.exportService.getExportHistory(userId, +page || 1, +limit || 20);
  }

  @Get('download/:id')
  @ApiOperation({ summary: 'Download export file' })
  async download(@Param('id') id: string, @Res() res: Response) {
    const { filePath, fileName } = await this.exportService.getDownloadFile(id);
    res.download(filePath, fileName);
  }
}
