// src/index.ts
import 'dotenv/config';
import swaggerUI from 'swagger-ui-express';
import { swaggerSpec } from './docs/swagger.js';
import type { Server } from 'node:http';
import { pathToFileURL } from 'node:url';
import express, { type Request, type Response } from 'express';
import cors from 'cors';
import { apiRouter } from './routes/index.js';
import { errorHandler, notFoundHandler } from './middlewares/index.js';
import { disconnectPrisma } from './config/prisma.js';
import { sponsorshipService } from './services/sponsorship.service.js';

const app = express();

// -----------------------------------------------------------------------------
// 1. Core Middlewares
// -----------------------------------------------------------------------------
app.use(cors());
app.use('/api/evidences', express.json({ limit: '10mb' }));
app.use('/api/certificates', express.json({ limit: '5mb' }));
app.use(express.json({ limit: '1mb' }));

// -----------------------------------------------------------------------------
// 2. Health Check Endpoints (R4 & E2E Test Suite)
// -----------------------------------------------------------------------------
app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok' });
});

// Root probe alias for container orchestration / load balancers
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok' });
});

app.get('/api-docs.json', (_req: Request, res: Response) => {
  res.status(200).json(swaggerSpec);
});

app.use('/api-docs', swaggerUI.serve, swaggerUI.setup(swaggerSpec));

// -----------------------------------------------------------------------------
// 3. Mount Modular API Router
// -----------------------------------------------------------------------------
app.use('/api', apiRouter);

// -----------------------------------------------------------------------------
// 4. 404 Catch-All Handler for Undefined Routes
// -----------------------------------------------------------------------------
app.use(notFoundHandler);

// -----------------------------------------------------------------------------
// 5. Global Error Handling Middleware (must be registered last)
// -----------------------------------------------------------------------------
app.use(errorHandler);

// -----------------------------------------------------------------------------
// 6. Server Initialization & Recurring Billing Scheduler
// -----------------------------------------------------------------------------
const PORT = Number(process.env['PORT']) || 3000;
let server: Server | undefined;
let shutdownHooksRegistered = false;
let billingSchedulerInterval: ReturnType<typeof setInterval> | undefined;

async function runAutomaticSponsorshipBillingCycle(triggerSource: string): Promise<void> {
  try {
    const summary = await sponsorshipService.processDueSponsorshipsBilling();
    if (summary.dueCount > 0) {
      console.log(
        `[ms-donations][SponsorshipScheduler:${triggerSource}] Evaluated=${summary.evaluatedCount}, Due=${summary.dueCount}, Charged=${summary.chargedCount}, Notified=${summary.notifiedCount ?? 0}, Failed=${summary.failedCount}`
      );
    }
  } catch (err) {
    console.error(
      `[ms-donations][SponsorshipScheduler:${triggerSource}] Error processing due sponsorships:`,
      err instanceof Error ? err.message : err
    );
  }
}

function startSponsorshipBillingScheduler(): void {
  if (billingSchedulerInterval || process.env['DISABLE_BILLING_SCHEDULER'] === 'true') {
    return;
  }

  // 1. Run an initial check 15 seconds after server startup / Render cold-start wake-up
  const startupTimer = setTimeout(() => {
    void runAutomaticSponsorshipBillingCycle('startup-wakeup');
  }, 15_000);
  startupTimer.unref();

  // 2. Run periodic check every 6 hours while server is awake (idempotent per day/period)
  const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
  billingSchedulerInterval = setInterval(() => {
    void runAutomaticSponsorshipBillingCycle('periodic-interval');
  }, SIX_HOURS_MS);
  billingSchedulerInterval.unref();
}

function registerShutdownHandlers(): void {
  if (!shutdownHooksRegistered) {
    shutdownHooksRegistered = true;
    process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));

    process.on('unhandledRejection', (reason) => {
      console.error('[ms-donations] Unhandled Promise Rejection:', reason);
    });

    process.on('uncaughtException', (error) => {
      console.error('[ms-donations] Uncaught Exception:', error);
      void gracefulShutdown('uncaughtException');
    });
  }
}

function startServer(port: number = PORT): Server {
  if (server) {
    return server;
  }
  server = app.listen(port, () => {
    console.log(`[ms-donations] Server listening on http://localhost:${port}`);
    console.log(`[ms-donations] Healthcheck available at http://localhost:${port}/api/health`);
    startSponsorshipBillingScheduler();
  });
  registerShutdownHandlers();
  return server;
}

// -----------------------------------------------------------------------------
// 7. Resilient Graceful Shutdown Hook (SIGINT / SIGTERM)
// -----------------------------------------------------------------------------
let isShuttingDown = false;

async function gracefulShutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`\n[ms-donations] Received ${signal}. Starting graceful shutdown...`);

  if (billingSchedulerInterval) {
    clearInterval(billingSchedulerInterval);
    billingSchedulerInterval = undefined;
  }

  const onShutdownComplete = async () => {
    try {
      console.log('[ms-donations] Disconnecting Prisma client and draining pg.Pool...');
      await disconnectPrisma();
      console.log('[ms-donations] Database persistence disconnected cleanly.');
    } catch (dbErr) {
      console.error('[ms-donations] Error during persistence disconnect:', dbErr);
    }

    console.log('[ms-donations] Graceful shutdown complete. Exiting process.');
    process.exit(0);
  };

  if (server) {
    // Stop accepting new connections
    server.close(async (err) => {
      if (err) {
        console.error('[ms-donations] Error during HTTP server closure:', err);
      } else {
        console.log('[ms-donations] HTTP server closed successfully.');
      }
      await onShutdownComplete();
    });
  } else {
    await onShutdownComplete();
  }

  // Safety fallback: force exit if sockets hang beyond 10 seconds
  setTimeout(() => {
    console.error('[ms-donations] Graceful shutdown timed out after 10s. Forcing exit.');
    process.exit(1);
  }, 10000).unref();
}

// -----------------------------------------------------------------------------
// 8. Conditional Bootstrap (Guards against test imports & side effects)
// -----------------------------------------------------------------------------
const isTestEnv = process.env['NODE_ENV'] === 'test';
const isDirectExecution = Boolean(
  process.argv[1] && (
    import.meta.url === pathToFileURL(process.argv[1]).href ||
    import.meta.url.toLowerCase() === pathToFileURL(process.argv[1]).href.toLowerCase() ||
    import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'))
  )
);

if (isDirectExecution && !isTestEnv) {
  startServer();
}

export { app, server, startServer, gracefulShutdown };
export default app;
