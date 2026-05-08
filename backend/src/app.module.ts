// ============================================================================
// App Module — Root application module
// ============================================================================

import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';

// Config
import {
  appConfig, databaseConfig, redisConfig, jwtConfig,
  storageConfig, googleSheetsConfig, notificationConfig,
  officeConfig, throttleConfig,
} from './config';

// Infrastructure
import { PrismaModule } from './infrastructure/database';
import { WebSocketModule } from './infrastructure/websocket/websocket.module';

// Feature modules
import { AuthModule } from './modules/auth/auth.module';
import { UserModule } from './modules/user/user.module';
import { DepartmentModule } from './modules/department/department.module';
import { ShiftModule } from './modules/shift/shift.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { LeaveModule } from './modules/leave/leave.module';
import { HolidayModule } from './modules/holiday/holiday.module';
import { ExportModule } from './modules/export/export.module';
import { NotificationModule } from './modules/notification/notification.module';
import { GoogleSheetModule } from './modules/google-sheet/google-sheet.module';
import { CronModule } from './cron/cron.module';

@Module({
  imports: [
    // Global configuration
    ConfigModule.forRoot({
      isGlobal: true,
      load: [
        appConfig, databaseConfig, redisConfig, jwtConfig,
        storageConfig, googleSheetsConfig, notificationConfig,
        officeConfig, throttleConfig,
      ],
    }),

    // Rate limiting
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 100,
    }]),

    // Scheduled tasks
    ScheduleModule.forRoot(),

    // Database
    PrismaModule,

    // WebSocket
    WebSocketModule,

    // Feature modules
    AuthModule,
    UserModule,
    DepartmentModule,
    ShiftModule,
    AttendanceModule,
    LeaveModule,
    HolidayModule,
    ExportModule,
    NotificationModule,
    GoogleSheetModule,
    CronModule,
  ],
})
export class AppModule {}
