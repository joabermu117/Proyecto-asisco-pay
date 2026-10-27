// src/config/prisma.ts
import 'dotenv/config';
import { PrismaClient } from '../generated/prisma/client.js';
import pg from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

// Augment NodeJS globalThis to retain singleton across development reloads (tsx watch)
declare global {
  // eslint-disable-next-line no-var
  var __prismaInstance: PrismaClient | undefined;
  // eslint-disable-next-line no-var
  var __pgPoolInstance: pg.Pool | undefined;
}

const isProduction = process.env['NODE_ENV'] === 'production';

function getOrInitializePersistence(): { prisma: PrismaClient; pool: pg.Pool } {
  // Return cached singleton in development if available
  if (!isProduction && globalThis.__prismaInstance && globalThis.__pgPoolInstance) {
    return {
      prisma: globalThis.__prismaInstance,
      pool: globalThis.__pgPoolInstance,
    };
  }

  const connectionString = process.env['DATABASE_URL'];
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is missing.');
  }

  // Initialize resilient pg.Pool
  const pool = new pg.Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });

  // Trap background client errors to prevent uncaught exceptions
  pool.on('error', (err: Error) => {
    console.error('[pg.Pool] Unexpected error on idle database client:', err.message);
  });

  // Initialize Prisma 7 PostgreSQL driver adapter
  const adapter = new PrismaPg(pool);

  // Initialize PrismaClient with adapter and logging configuration
  const prisma = new PrismaClient({
    adapter,
    log: isProduction
      ? ['error']
      : ['query', 'info', 'warn', 'error'],
  });

  // Cache in development
  if (!isProduction) {
    globalThis.__prismaInstance = prisma;
    globalThis.__pgPoolInstance = pool;
  }

  return { prisma, pool };
}

const { prisma, pool } = getOrInitializePersistence();

/**
 * Singleton PrismaClient instance configured with @prisma/adapter-pg
 */
export { prisma, pool };

/**
 * Re-export PrismaClient class for consumer dependency injection and typing
 */
export { PrismaClient } from '../generated/prisma/client.js';

/**
 * Gracefully disconnects PrismaClient and drains the underlying pg.Pool.
 * Used during application shutdown hooks (SIGINT, SIGTERM).
 */
export async function disconnectPrisma(): Promise<void> {
  try {
    await prisma.$disconnect();
  } catch (err) {
    console.error('[Prisma] Error during $disconnect:', err);
  }

  try {
    await pool.end();
  } catch (err) {
    console.error('[pg.Pool] Error during pool.end:', err);
  }
}

export default prisma;
