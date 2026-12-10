import Anthropic from '@anthropic-ai/sdk';
import type {
  GenerateReplyRequest,
  GenerateReplyResponse,
  ReplyHistoryItem,
  UserSettings,
} from '../../../shared/src/index.js';
import { getEnv } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../middleware/errorHandler.js';
import { claudeStructuredOutputSchema } from '../validators/schemas.js';
import {
  fromPrismaIntent,
  fromPrismaLength,
  fromPrismaPriority,
  fromPrismaTone,
  toPrismaIntent,
  toPrismaLength,
  toPrismaPriority,
  toPrismaTone,
} from './mappers.js';
import {
  appendSignatureIfMissing,
  buildReplySystemPrompt,
  buildReplyUserPrompt,
} from './promptBuilder.js';
import { getUserSettings } from './settingsService.js';

export interface AnthropicMessagesClient {
  messages: {
    create(params: {
      model: string;
      max_tokens: number;
      temperature?: number;
      system: string;
      messages: Array<{ role: 'user'; content: string }>;
    }): Promise<{
      content: Array<{ type: string; text?: string }>;
    }>;
  };
}

export interface ReplyRepository {
  getSettings(userId: string): Promise<UserSettings>;
  saveHistory(entry: {
    userId: string;
    sender: string;
    subject: string;
    tone: GenerateReplyRequest['tone'];
    length: GenerateReplyRequest['length'];
    intent: GenerateReplyResponse['intent'];
    priority: GenerateReplyResponse['priority'];
    draft: string;
    language: string;
  }): Promise<{ id: string }>;
}

const defaultRepository: ReplyRepository = {
  getSettings: (userId: string) => getUserSettings(userId),
  async saveHistory(entry) {
    const created = await prisma.replyHistory.create({
      data: {
        userId: entry.userId,
        sender: entry.sender,
        subject: entry.subject,
        tone: toPrismaTone[entry.tone],
        length: toPrismaLength[entry.length],
        intent: toPrismaIntent[entry.intent],
        priority: toPrismaPriority[entry.priority],
        draft: entry.draft,
        language: entry.language,
      },
      select: { id: true },
    });
    return created;
  },
};

export function extractJsonString(rawText: string): string {
  const trimmed = rawText.trim();

  // Strip optional markdown code fences if the model included them
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch && fenceMatch[1]) {
    return fenceMatch[1].trim();
  }

  // Fallback: locate outermost JSON object braces
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }

  return trimmed;
}

export function parseClaudeReplyResponse(rawText: string) {
  const jsonCandidate = extractJsonString(rawText);

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(jsonCandidate);
  } catch {
    throw new AppError(
      502,
      'AI_INVALID_JSON',
      'The AI service returned an unreadable response format. Please regenerate.',
    );
  }

  const validated = claudeStructuredOutputSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new AppError(
      502,
      'AI_SCHEMA_MISMATCH',
      'The AI response did not match the expected reply structure. Please regenerate.',
    );
  }

  return validated.data;
}

export function createAnthropicClient(apiKey: string): AnthropicMessagesClient {
  return new Anthropic({ apiKey }) as unknown as AnthropicMessagesClient;
}

export async function generateEmailReply(
  params: {
    userId: string;
    userName: string;
    userEmail: string;
    request: GenerateReplyRequest;
  },
  deps?: {
    anthropicClient?: AnthropicMessagesClient;
    repository?: ReplyRepository;
    model?: string;
  },
): Promise<GenerateReplyResponse> {
  const repository = deps?.repository ?? defaultRepository;
  const settings = await repository.getSettings(params.userId);

  const language = params.request.language?.trim() || settings.language || 'English';
  const signature = settings.signature ?? '';
  const instructions = params.request.instructions?.trim() ?? '';
  const threadContext = params.request.threadContext ?? [];

  const systemPrompt = buildReplySystemPrompt({
    userName: params.userName,
    userEmail: params.userEmail,
    tone: params.request.tone,
    length: params.request.length,
    language,
    signature,
  });

  const userPrompt = buildReplyUserPrompt({
    userName: params.userName,
    userEmail: params.userEmail,
    sender: params.request.sender,
    subject: params.request.subject,
    emailBody: params.request.emailBody,
    threadContext,
    tone: params.request.tone,
    length: params.request.length,
    instructions,
    language,
    signature,
  });

  const env = deps?.anthropicClient ? null : getEnv();
  const client =
    deps?.anthropicClient ?? createAnthropicClient(env!.ANTHROPIC_API_KEY);
  const model = deps?.model ?? env?.ANTHROPIC_MODEL ?? 'claude-3-7-sonnet-latest';

  let aiResponse;
  try {
    aiResponse = await client.messages.create({
      model,
      max_tokens: 1200,
      temperature: 0.4,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      502,
      'AI_PROVIDER_ERROR',
      'Failed to reach the Claude AI service. Please try again in a moment.',
    );
  }

  const textBlock = aiResponse.content.find(
    (block): block is { type: 'text'; text: string } =>
      block.type === 'text' && typeof block.text === 'string',
  );

  if (!textBlock) {
    throw new AppError(
      502,
      'AI_EMPTY_RESPONSE',
      'The AI service returned an empty response. Please try again.',
    );
  }

  const structured = parseClaudeReplyResponse(textBlock.text);
  const finalDraft = appendSignatureIfMissing(structured.draft, signature);

  let historySaved = false;
  let historyId: string | undefined;

  if (settings.saveHistory) {
    const saved = await repository.saveHistory({
      userId: params.userId,
      sender: params.request.sender,
      subject: params.request.subject,
      tone: params.request.tone,
      length: params.request.length,
      intent: structured.intent,
      priority: structured.priority,
      draft: finalDraft,
      language,
    });
    historySaved = true;
    historyId = saved.id;
  }

  return {
    draft: finalDraft,
    intent: structured.intent,
    priority: structured.priority,
    historySaved,
    historyId,
  };
}

export async function getReplyHistory(
  userId: string,
  limit: number,
): Promise<{ items: ReplyHistoryItem[]; saveHistory: boolean }> {
  const [settings, rows] = await Promise.all([
    getUserSettings(userId),
    prisma.replyHistory.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    }),
  ]);

  const items: ReplyHistoryItem[] = rows.map((row) => ({
    id: row.id,
    sender: row.sender,
    subject: row.subject,
    tone: fromPrismaTone[row.tone],
    length: fromPrismaLength[row.length],
    intent: fromPrismaIntent[row.intent],
    priority: fromPrismaPriority[row.priority],
    draft: row.draft,
    language: row.language,
    createdAt: row.createdAt.toISOString(),
  }));

  return {
    items,
    saveHistory: settings.saveHistory,
  };
}

export async function clearReplyHistory(userId: string): Promise<{ deletedCount: number }> {
  const result = await prisma.replyHistory.deleteMany({
    where: { userId },
  });
  return { deletedCount: result.count };
}
