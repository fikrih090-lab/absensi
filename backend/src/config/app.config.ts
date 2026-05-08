// ============================================================================
// Application Configuration — Centralized config using @nestjs/config
// ============================================================================

import { registerAs } from '@nestjs/config';

/**
 * Core application configuration.
 * Loaded from environment variables with sensible defaults.
 */
export const appConfig = registerAs('app', () => ({
  name: process.env.APP_NAME || 'AttendanceSystem',
  port: parseInt(process.env.APP_PORT, 10) || 3001,
  env: process.env.APP_ENV || 'development',
  url: process.env.APP_URL || 'http://localhost:3001',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  secret: process.env.APP_SECRET || 'change-me',
}));

/**
 * Database (PostgreSQL) configuration.
 */
export const databaseConfig = registerAs('database', () => ({
  url: process.env.DATABASE_URL,
}));

/**
 * Redis configuration for caching, queues, and pub/sub.
 */
export const redisConfig = registerAs('redis', () => ({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT, 10) || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
}));

/**
 * JWT authentication configuration.
 */
export const jwtConfig = registerAs('jwt', () => ({
  accessSecret: process.env.JWT_ACCESS_SECRET || 'jwt-access-secret',
  refreshSecret: process.env.JWT_REFRESH_SECRET || 'jwt-refresh-secret',
  accessExpiration: process.env.JWT_ACCESS_EXPIRATION || '15m',
  refreshExpiration: process.env.JWT_REFRESH_EXPIRATION || '7d',
}));

/**
 * File storage configuration (local, S3, MinIO).
 */
export const storageConfig = registerAs('storage', () => ({
  provider: process.env.STORAGE_PROVIDER || 'local',
  localPath: process.env.STORAGE_LOCAL_PATH || './storage',
  s3: {
    endpoint: process.env.S3_ENDPOINT,
    bucket: process.env.S3_BUCKET || 'attendance-photos',
    accessKey: process.env.S3_ACCESS_KEY,
    secretKey: process.env.S3_SECRET_KEY,
    region: process.env.S3_REGION || 'us-east-1',
  },
}));

/**
 * Google Sheets API configuration.
 */
export const googleSheetsConfig = registerAs('googleSheets', () => ({
  serviceAccountEmail: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
  privateKey: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
  spreadsheetId: process.env.GOOGLE_SPREADSHEET_ID,
  syncInterval: parseInt(process.env.GOOGLE_SHEET_SYNC_INTERVAL, 10) || 300000,
}));

/**
 * Notification services configuration.
 */
export const notificationConfig = registerAs('notification', () => ({
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN,
    enabled: process.env.TELEGRAM_ENABLED === 'true',
  },
  whatsapp: {
    apiUrl: process.env.WHATSAPP_API_URL,
    apiKey: process.env.WHATSAPP_API_KEY,
    enabled: process.env.WHATSAPP_ENABLED === 'true',
  },
  email: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT, 10) || 587,
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASSWORD,
    from: process.env.SMTP_FROM || 'noreply@attendance.com',
    enabled: process.env.EMAIL_ENABLED === 'true',
  },
}));

/**
 * Office geofence configuration.
 */
export const officeConfig = registerAs('office', () => ({
  latitude: parseFloat(process.env.OFFICE_LATITUDE) || -6.2088,
  longitude: parseFloat(process.env.OFFICE_LONGITUDE) || 106.8456,
  radius: parseInt(process.env.OFFICE_RADIUS, 10) || 100,
}));

/**
 * Rate limiting configuration.
 */
export const throttleConfig = registerAs('throttle', () => ({
  ttl: parseInt(process.env.THROTTLE_TTL, 10) || 60,
  limit: parseInt(process.env.THROTTLE_LIMIT, 10) || 100,
}));
