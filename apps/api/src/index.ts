import { createApp } from './app';
import { closeAutomationQueue } from './automation/queue';
import { env } from './config/env';
import { closePgPool } from './db/pool';
import { log } from './utils/logger';

const app = createApp();

const server = app.listen(env.port, () => {
  log('info', 'api_listening', { port: env.port });
});

async function shutdown() {
  log('info', 'api_shutting_down');
  server.close(async () => {
    await closeAutomationQueue();
    await closePgPool();
    process.exit(0);
  });
}

process.on('SIGTERM', () => {
  void shutdown();
});
process.on('SIGINT', () => {
  void shutdown();
});
