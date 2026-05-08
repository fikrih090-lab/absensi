import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../infrastructure/database/prisma.service';
import { NotificationChannel, NotificationStatus } from '@prisma/client';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Send notification via specified channel.
   */
  async send(userId: string, channel: NotificationChannel, title: string, message: string, metadata?: any) {
    const notification = await this.prisma.notification.create({
      data: { userId, channel, title, message, metadata, status: NotificationStatus.PENDING },
    });

    try {
      switch (channel) {
        case NotificationChannel.TELEGRAM:
          await this.sendTelegram(userId, title, message);
          break;
        case NotificationChannel.WHATSAPP:
          await this.sendWhatsApp(userId, title, message);
          break;
        case NotificationChannel.EMAIL:
          await this.sendEmail(userId, title, message);
          break;
        case NotificationChannel.PUSH:
          // Push notification handled via WebSocket
          break;
      }

      await this.prisma.notification.update({
        where: { id: notification.id },
        data: { status: NotificationStatus.SENT, sentAt: new Date() },
      });
    } catch (error) {
      await this.prisma.notification.update({
        where: { id: notification.id },
        data: {
          status: NotificationStatus.FAILED,
          failedAt: new Date(),
          failReason: error.message,
          retryCount: { increment: 1 },
        },
      });
      this.logger.error(`Notification failed: ${error.message}`);
    }

    return notification;
  }

  private async sendTelegram(userId: string, title: string, message: string) {
    const enabled = this.configService.get<boolean>('notification.telegram.enabled');
    if (!enabled) { this.logger.warn('Telegram not enabled'); return; }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.telegramChatId) return;

    const botToken = this.configService.get<string>('notification.telegram.botToken');
    const text = `*${title}*\n${message}`;

    await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: user.telegramChatId, text, parse_mode: 'Markdown' }),
    });
  }

  private async sendWhatsApp(userId: string, title: string, message: string) {
    const enabled = this.configService.get<boolean>('notification.whatsapp.enabled');
    if (!enabled) { this.logger.warn('WhatsApp not enabled'); return; }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.whatsappNumber) return;

    const apiUrl = this.configService.get<string>('notification.whatsapp.apiUrl');
    const apiKey = this.configService.get<string>('notification.whatsapp.apiKey');

    await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({ phone: user.whatsappNumber, message: `${title}\n${message}` }),
    });
  }

  private async sendEmail(userId: string, title: string, message: string) {
    const enabled = this.configService.get<boolean>('notification.email.enabled');
    if (!enabled) { this.logger.warn('Email not enabled'); return; }
    // TODO: Implement nodemailer integration
    this.logger.log(`Email would be sent to user ${userId}: ${title}`);
  }

  async getUserNotifications(userId: string, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId }, skip, take: limit, orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notification.count({ where: { userId } }),
    ]);
    return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async markAsRead(notificationId: string, userId: string) {
    await this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { readAt: new Date(), status: NotificationStatus.READ },
    });
    return { message: 'Marked as read' };
  }
}
