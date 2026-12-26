import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../config/env';
import type { AutomationEvent } from './engine';

export const AUTOMATION_QUEUE_NAME = 'clientsphere-automations';

let redisConnection: IORedis | null = null;
let automationQueue: Queue<AutomationEvent> | null = null;

export function getRedisConnection(): IORedis | null {
  if (!env.redisUrl) return null;
  if (!redisConnection) {
    redisConnection = new IORedis(env.redisUrl, {
      maxRetriesPerRequest: null,
      enableReadyCheck: true,
    });
  }
  return redisConnection;
}

export function getAutomationQueue(): Queue<AutomationEvent> | null {
  const conn = getRedisConnection();
  if (!conn) return null;
  if (!automationQueue) {
    automationQueue = new Queue<AutomationEvent>(AUTOMATION_QUEUE_NAME, {
      connection: conn,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: 500,
        removeOnFail: 1000,
      },
    });
  }
  return automationQueue;
}

export async function enqueueAutomationEvent(
  event: AutomationEvent,
  delayMs = 0,
): Promise<{ queued: boolean; jobId?: string }> {
  const queue = getAutomationQueue();
  if (!queue) {
    return { queued: false };
  }
  const jobId = `${event.organizationId}:${event.trigger}:${event.entityId}:${event.idempotencyKey}`;
  const job = await queue.add(event.trigger, event, {
    jobId,
    delay: delayMs > 0 ? delayMs : undefined,
  });
  return { queued: true, jobId: job.id };
}

export async function closeAutomationQueue(): Promise<void> {
  if (automationQueue) {
    await automationQueue.close();
    automationQueue = null;
  }
  if (redisConnection) {
    await redisConnection.quit();
    redisConnection = null;
  }
}
