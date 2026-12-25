export interface PromptTemplate {
  id: string;
  version: string;
  maxTokens: number;
  allowedTools: readonly string[];
  systemPrompt: string;
}

export const ALLOWED_CRM_TOOLS = [
  'search_opportunities',
  'summarize_lead',
  'draft_followup',
  'propose_stage_update',
] as const;

export const COPILOT_PROMPT_V1: PromptTemplate = {
  id: 'copilot-sales-assistant',
  version: 'v1.0.0',
  maxTokens: 600,
  allowedTools: ALLOWED_CRM_TOOLS,
  systemPrompt:
    'You are ClientSphere Sales Copilot. Answer strictly using the provided CRM records. ' +
    'Cite record titles and IDs. Never fabricate deal amounts, emails, or bypass role permissions.',
};
