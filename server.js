import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';
import { startScheduler, stopScheduler } from './src/lib/scheduler/index.js';
import { getDatabase, closeDatabase } from './src/lib/database/index.js';

const dev = process.env.NODE_ENV !== 'production';
const hostname = '0.0.0.0';
const port = parseInt(process.env.PORT || '3000', 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

async function main() {
  try {
    // Initialize database first
    console.log('\n══════════════════════════════════════════════');
    console.log('  BTC Intelligence Agent Network');
    console.log('══════════════════════════════════════════════\n');

    console.log('[Server] Initializing database...');
    getDatabase();

    // Prepare Next.js
    console.log('[Server] Preparing Next.js...');
    await app.prepare();

    // Create HTTP server
    const server = createServer(async (req, res) => {
      try {
        const parsedUrl = parse(req.url, true);
        await handle(req, res, parsedUrl);
      } catch (err) {
        console.error('[Server] Request error:', err);
        res.statusCode = 500;
        res.end('Internal Server Error');
      }
    });

    server.listen(port, hostname, () => {
      console.log(`[Server] Ready at http://localhost:${port}`);
      console.log(`[Server] Mode: ${dev ? 'development' : 'production'}\n`);

      // Start autonomous scheduler
      console.log('[Scheduler] Starting autonomous agent scheduler...');
      startScheduler();

      console.log('\n══════════════════════════════════════════════');
      console.log('  System is running. Press Ctrl+C to stop.');
      console.log('══════════════════════════════════════════════\n');
    });

    // Graceful shutdown
    const shutdown = async (signal) => {
      console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
      
      stopScheduler();
      console.log('[Scheduler] Stopped');

      server.close(() => {
        console.log('[Server] HTTP server closed');
        closeDatabase();
        console.log('[Database] Connection closed');
        console.log('[Server] Goodbye!\n');
        process.exit(0);
      });

      // Force close after 10s
      setTimeout(() => {
        console.error('[Server] Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));

  } catch (err) {
    console.error('[Server] Fatal error:', err);
    process.exit(1);
  }
}

main();
