// ============================================================================
// Prisma Service — Database connection lifecycle management
// ============================================================================

import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * PrismaService extends PrismaClient to integrate with NestJS lifecycle hooks.
 * Handles database connection establishment and graceful shutdown.
 *
 * Usage: Inject PrismaService into any service/repository that needs DB access.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'stdout', level: 'info' },
        { emit: 'stdout', level: 'warn' },
        { emit: 'stdout', level: 'error' },
      ],
    });
  }

  /**
   * Connect to the database when the module initializes.
   */
  async onModuleInit(): Promise<void> {
    this.logger.log('Connecting to PostgreSQL database...');
    await this.$connect();
    this.logger.log('Successfully connected to PostgreSQL database');
  }

  /**
   * Disconnect from the database when the module is destroyed.
   */
  async onModuleDestroy(): Promise<void> {
    this.logger.log('Disconnecting from PostgreSQL database...');
    await this.$disconnect();
    this.logger.log('Disconnected from PostgreSQL database');
  }

  /**
   * Utility: Perform soft delete by setting deletedAt timestamp.
   * @param model - Prisma model delegate
   * @param id - Record ID
   */
  async softDelete(model: string, id: string): Promise<void> {
    await this[model].update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  /**
   * Utility: Restore a soft-deleted record.
   * @param model - Prisma model delegate
   * @param id - Record ID
   */
  async restore(model: string, id: string): Promise<void> {
    await this[model].update({
      where: { id },
      data: { deletedAt: null },
    });
  }

  /**
   * Clean the database (useful for testing).
   * WARNING: This will delete all data!
   */
  async cleanDatabase(): Promise<void> {
    if (process.env.APP_ENV === 'production') {
      throw new Error('Cannot clean database in production environment');
    }

    const models = Reflect.ownKeys(this).filter(
      (key) => typeof key === 'string' && !key.startsWith('_') && !key.startsWith('$'),
    );

    for (const model of models) {
      try {
        await this[model as string].deleteMany();
      } catch {
        // Skip non-model properties
      }
    }
  }
}
