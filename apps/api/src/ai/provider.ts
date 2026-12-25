import { env } from '../config/env';
import type { AiDocument } from '../db/types';

export interface LlmCompletionInput {
  systemPrompt: string;
  userPrompt: string;
  contextDocs: AiDocument[];
  maxTokens: number;
}

export interface LlmCompletionResult {
  answer: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  provider: string;
}

export interface LlmProvider {
  complete(input: LlmCompletionInput): Promise<LlmCompletionResult>;
}

export class MockLlmProvider implements LlmProvider {
  async complete(input: LlmCompletionInput): Promise<LlmCompletionResult> {
    const contextSummary =
      input.contextDocs.length > 0
        ? input.contextDocs.map((d) => `• ${d.title}: ${d.content}`).join('\n')
        : 'No matching authorized CRM records were found for your query.';

    return {
      answer: `Grounded CRM Summary:\n${contextSummary}`,
      model: 'mock-deterministic-v1',
      promptTokens: Math.ceil((input.systemPrompt.length + input.userPrompt.length) / 4),
      completionTokens: Math.ceil(contextSummary.length / 4),
      provider: 'mock',
    };
  }
}

export class OpenAiCompatibleProvider implements LlmProvider {
  async complete(input: LlmCompletionInput): Promise<LlmCompletionResult> {
    if (!env.llmApiKey) {
      throw new Error('LLM provider API key is not configured.');
    }

    const contextBlock = input.contextDocs
      .map((d) => `[${d.sourceType}:${d.sourceId}] ${d.title} — ${d.content}`)
      .join('\n');

    let lastErr: unknown;
    for (let attempt = 0; attempt <= env.llmMaxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), env.llmTimeoutMs);
      try {
        const res = await fetch(`${env.llmBaseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${env.llmApiKey}`,
          },
          body: JSON.stringify({
            model: env.llmModel,
            max_tokens: input.maxTokens,
            messages: [
              { role: 'system', content: input.systemPrompt },
              {
                role: 'user',
                content: `Authorized CRM Context:\n${contextBlock}\n\nUser Question: ${input.userPrompt}`,
              },
            ],
          }),
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (!res.ok) {
          throw new Error(`LLM upstream returned HTTP ${res.status}`);
        }

        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
          model?: string;
        };

        return {
          answer: data.choices?.[0]?.message?.content?.trim() || 'No response generated.',
          model: data.model || env.llmModel,
          promptTokens: data.usage?.prompt_tokens ?? 0,
          completionTokens: data.usage?.completion_tokens ?? 0,
          provider: 'openai_compatible',
        };
      } catch (err) {
        clearTimeout(timer);
        lastErr = err;
        if (attempt < env.llmMaxRetries) {
          await new Promise((r) => setTimeout(r, 150 * 2 ** attempt));
        }
      }
    }

    throw lastErr instanceof Error ? lastErr : new Error('LLM request failed');
  }
}

export function getLlmProvider(): LlmProvider {
  if (env.llmProvider === 'openai_compatible' && env.llmApiKey) {
    return new OpenAiCompatibleProvider();
  }
  return new MockLlmProvider();
}
