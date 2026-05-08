import { Controller, Get, Post, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationService } from './notification.service';
import { JwtAuthGuard } from '../../common/guards';
import { CurrentUser } from '../../common/decorators';

@ApiTags('Notifications')
@Controller('api/v1/notifications')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get() @ApiOperation({ summary: 'Get notifications' })
  findAll(
    @CurrentUser('sub') userId: string,
    @Query('page') page?: number, @Query('limit') limit?: number,
  ) { return this.notificationService.getUserNotifications(userId, +page || 1, +limit || 20); }

  @Post(':id/read') @ApiOperation({ summary: 'Mark as read' })
  markAsRead(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.notificationService.markAsRead(id, userId);
  }
}
