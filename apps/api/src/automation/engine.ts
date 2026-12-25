import crypto from 'node:crypto';
import { store } from '../db/store';
import type { AutomationRule, AutomationRun } from '../db/types';

export type AutomationTrigger =
  | 'lead.created'
  | 'opportunity.stage_changed'
  | 'task.overdue'
  | 'import.completed';

export interface AutomationEvent {
  organizationId: string;
  trigger: AutomationTrigger;
  entityId: string;
  payload: Record<string, unknown>;
  idempotencyKey: string;
  depth?: number;
}

const MAX_LOOP_DEPTH = 3;
const executedIdempotencyKeys = new Set<string>();

function matchesConditions(
  rule: AutomationRule,
  payload: Record<string, unknown>,
): boolean {
  const cond = rule.conditions;
  if (typeof cond.minAiScore === 'number') {
    const score = Number(payload.aiScore ?? 0);
    if (score < cond.minAiScore) return false;
  }
  if (typeof cond.stageName === 'string' && payload.stageName !== cond.stageName) {
    return false;
  }
  return true;
}

export async function dispatchAutomationEvent(
  event: AutomationEvent,
): Promise<AutomationRun[]> {
  const depth = event.depth ?? 0;
  const matchingRules = store.automationRules.filter(
    (r) =>
      r.organizationId === event.organizationId &&
      r.isActive &&
      r.triggerEvent === event.trigger,
  );

  const runs: AutomationRun[] = [];

  for (const rule of matchingRules) {
    const dedupKey = `${rule.id}:${event.trigger}:${event.entityId}:${event.idempotencyKey}`;
    if (depth >= MAX_LOOP_DEPTH || executedIdempotencyKeys.has(dedupKey)) {
      const skipped: AutomationRun = {
        id: crypto.randomUUID(),
        organizationId: event.organizationId,
        ruleId: rule.id,
        entityId: event.entityId,
        status: 'Skipped_LoopGuard',
        retryCount: 0,
        executedAt: new Date().toISOString(),
      };
      store.automationRuns.unshift(skipped);
      runs.push(skipped);
      continue;
    }

    if (!matchesConditions(rule, event.payload)) {
      continue;
    }

    executedIdempotencyKeys.add(dedupKey);
    let attempts = 0;
    let status: AutomationRun['status'] = 'Success';

    while (attempts <= rule.maxRetries) {
      try {
        for (const action of rule.actions) {
          if (action.type === 'create_task') {
            store.tasks.unshift({
              id: crypto.randomUUID(),
              organizationId: event.organizationId,
              assigneeId: String(event.payload.ownerId ?? ''),
              title: String(action.title ?? 'Automated follow-up task'),
              priority: 'High',
              status: 'Open',
              dueDate: '2026-12-28',
            });
          }
        }
        status = 'Success';
        break;
      } catch {
        attempts += 1;
        status = 'Failed';
      }
    }

    const run: AutomationRun = {
      id: crypto.randomUUID(),
      organizationId: event.organizationId,
      ruleId: rule.id,
      entityId: event.entityId,
      status,
      retryCount: attempts,
      executedAt: new Date().toISOString(),
    };
    store.automationRuns.unshift(run);
    runs.push(run);
  }

  return runs;
}

export function resetAutomationIdempotency(): void {
  executedIdempotencyKeys.clear();
}
