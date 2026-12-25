import { Router } from 'express';
import { z } from 'zod';
import { MCP_TOOLS, invokeMcpTool } from './adapter';
import { authenticate } from '../middleware/auth';
import { sendOk } from '../utils/http';

export const mcpRouter = Router();
mcpRouter.use(authenticate);

const invokeSchema = z.object({
  toolName: z.string().min(1),
  arguments: z.record(z.unknown()).default({}),
  approved: z.boolean().optional(),
  idempotencyKey: z.string().optional(),
});

mcpRouter.get('/tools', (req, res) => {
  sendOk(req, res, { tools: MCP_TOOLS });
});

mcpRouter.post('/invoke', (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = invokeSchema.parse(req.body);
    const result = invokeMcpTool(auth, {
      toolName: body.toolName,
      arguments: body.arguments,
      approved: body.approved,
      idempotencyKey: body.idempotencyKey,
      correlationId: req.correlationId,
    });
    sendOk(req, res, { toolName: body.toolName, result });
  } catch (err) {
    next(err);
  }
});
