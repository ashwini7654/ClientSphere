import { Worker } from 'bullmq';
import { dispatchAutomationEvent, type AutomationEvent } from './automation/engine';
import { AUTOMATION_QUEUE_NAME, closeAutomationQueue, getRedisConnection } from './automation/queue';
import { closePgPool } from './db/pool';
import { log } from './utils/logger';

const connection = getRedisConnection();

if (!connection) {
  log('error', 'worker_missing_redis_url');
  process.exit(1);
}

const worker = new Worker<AutomationEvent>(
  AUTOMATION_QUEUE_NAME,
  async (job) => {
    log('info', 'automation_job_started', {
      jobId: job.id,
      trigger: job.data.trigger,
      entityId: job.data.entityId,
    });
    const runs = await dispatchAutomationEvent(job.data);
    return { runsCount: runs.length };
  },
  {
    connection,
    concurrency: 5,
  },
);

worker.on('completed', (job) => {
  log('info', 'automation_job_completed', { jobId: job.id });
});

worker.on('failed', (job, err) => {
  log('error', 'automation_job_failed', {
    jobId: job?.id,
    error: err.message,
    attemptsMade: job?.attemptsMade,
  });
});

async function shutdown() {
  log('info', 'worker_shutting_down');
  await worker.close();
  await closeAutomationQueue();
  await closePgPool();
  process.exit(0);
}

process.on('SIGTERM', () => {
  void shutdown();
});
process.on('SIGINT', () => {
  void shutdown();
});

log('info', 'automation_worker_listening', { queue: AUTOMATION_QUEUE_NAME });
