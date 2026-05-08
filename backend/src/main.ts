// ============================================================================
// Main Bootstrap — Application entry point
// ============================================================================

import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { GlobalExceptionFilter } from './common/filters';
import { TransformInterceptor } from './common/interceptors';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log', 'debug'],
  });

  const configService = app.get(ConfigService);
  const port = configService.get<number>('app.port', 3001);
  const frontendUrl = configService.get<string>('app.frontendUrl', 'http://localhost:3000');

  // ==========================================================================
  // Security Middleware
  // ==========================================================================

  // Helmet — HTTP security headers
  app.use(helmet());

  // Cookie parser — for JWT in cookies
  app.use(cookieParser());

  // CORS — allow frontend origin
  app.enableCors({
    origin: frontendUrl.split(',').map((s) => s.trim()),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Device-Id',
      'X-Requested-With',
    ],
  });

  // ==========================================================================
  // Global Pipes, Filters, Interceptors
  // ==========================================================================

  // Validation pipe — auto-validates DTOs
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,          // Strip unknown properties
      forbidNonWhitelisted: true, // Throw on unknown properties
      transform: true,          // Auto-transform types
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Global exception filter
  app.useGlobalFilters(new GlobalExceptionFilter());

  // Global response transform interceptor
  app.useGlobalInterceptors(new TransformInterceptor());

  // ==========================================================================
  // Swagger OpenAPI Documentation
  // ==========================================================================

  const swaggerConfig = new DocumentBuilder()
    .setTitle('PWA Office Attendance System API')
    .setDescription(
      'Enterprise-grade attendance management system with GPS validation, ' +
      'offline sync, real-time dashboard, and multi-channel notifications.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .addTag('Authentication', 'User authentication and session management')
    .addTag('Users', 'User account management')
    .addTag('Departments', 'Department management')
    .addTag('Shifts', 'Work shift configuration')
    .addTag('Attendance', 'Attendance check-in/out and management')
    .addTag('Leaves', 'Leave request management')
    .addTag('Holidays', 'Holiday configuration')
    .addTag('Exports', 'XLSX report export')
    .addTag('Notifications', 'Notification management')
    .addTag('Google Sheets', 'Google Sheets sync')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'none',
      filter: true,
      showRequestDuration: true,
    },
  });

  // ==========================================================================
  // Start Server
  // ==========================================================================

  await app.listen(port);
  logger.log(`🚀 Application running on: http://localhost:${port}`);
  logger.log(`📚 Swagger docs available at: http://localhost:${port}/api/docs`);
  logger.log(`🔌 WebSocket endpoint: ws://localhost:${port}/ws`);
}

bootstrap();
