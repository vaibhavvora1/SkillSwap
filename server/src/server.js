import http from 'node:http';
import mongoose from 'mongoose';
import { app } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { startJobs, stopJobs } from './jobs/index.js';
import { ensureOwnerAccount } from './modules/auth/ownerInit.js';
import { attachSocketServer } from './modules/chat/chat.socket.js';

const server = http.createServer(app);
const io = attachSocketServer(server);
app.set('io', io);

// Show the real reason instead of a silent crash (the browser would only see "502 Bad Gateway").
process.on('unhandledRejection', (reason) => {
  logger.error(
    { err: reason instanceof Error ? reason.stack : String(reason) },
    'Unhandled promise rejection'
  );
  if (env.NODE_ENV === 'production') process.exit(1);
});
process.on('uncaughtException', (err) => {
  logger.fatal({ err: err.stack }, 'Uncaught exception');
  process.exit(1);
});

async function start() {
  try {
    await connectDB(env.MONGODB_URI);
    await ensureOwnerAccount();
    startJobs();
    server.listen(env.PORT, () => {
      logger.info(`Server listening on port ${env.PORT} in ${env.NODE_ENV} mode`);
    });
  } catch (err) {
    logger.fatal(
      {
        errorName: err?.name,
        errorCode: err?.code,
        stack: err?.stack?.split('\n').slice(1).join('\n'),
      },
      'Failed to start server',
    );
    process.exit(1);
  }
}

async function shutdown(signal) {
  logger.info(`Received ${signal}. Shutting down gracefully...`);
  stopJobs();
  server.close(async () => {
    try {
      io.close();
      await mongoose.connection.close();
      logger.info('Closed DB and HTTP connections. Exiting process.');
      process.exit(0);
    } catch (err) {
      logger.error({ err: err.message }, 'Error during graceful shutdown');
      process.exit(1);
    }
  });

  setTimeout(() => {
    logger.error('Graceful shutdown timeout exceeded. Forcefully terminating.');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start();

export { server, io };
