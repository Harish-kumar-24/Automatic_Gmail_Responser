import { describe, expect, it, vi } from 'vitest';
import {
  appendSignatureIfMissing,
  buildReplySystemPrompt,
  buildReplyUserPrompt,
} from '../src/services/promptBuilder.js';
import {
  generateEmailReply,
  parseClaudeReplyResponse,
  type AnthropicMessagesClient,
  type ReplyRepository,
} from '../src/services/replyService.js';

describe('promptBuilder', () => {
  it('builds a system prompt enforcing tone, length, no-fabrication placeholders, and signature', () => {
    const prompt = buildReplySystemPrompt({
      userName: 'Alex Mercer',
      userEmail: 'alex@acme.io',
      tone: 'Formal',
      length: 'Short',
      language: 'English',
      signature: 'Best regards,\nAlex Mercer\nVP Operations',
    });

    expect(prompt).toContain('Alex Mercer');
    expect(prompt).toContain('Tone (Formal)');
    expect(prompt).toContain('Length (Short)');
    expect(prompt).toContain('NEVER invent facts, dates, times');
    expect(prompt).toContain('[date]');
    expect(prompt).toContain('VP Operations');
  });

  it('includes thread context in chronological order inside user prompt', () => {
    const userPrompt = buildReplyUserPrompt({
      userName: 'Alex Mercer',
      userEmail: 'alex@acme.io',
      sender: 'Jordan Lee <jordan@client.com>',
      subject: 'Q2 Kickoff',
      emailBody: 'Can we meet next Tuesday at 2pm?',
      threadContext: [
        {
          sender: 'Jordan Lee',
          timestamp: 'Yesterday 10:00 AM',
          body: 'Sharing the initial kickoff agenda.',
        },
      ],
      tone: 'Friendly',
      length: 'Medium',
      instructions: 'Confirm interest and ask for a Zoom link.',
      language: 'English',
      signature: '',
    });

    expect(userPrompt).toContain('Confirm interest and ask for a Zoom link.');
    expect(userPrompt).toContain('Sharing the initial kickoff agenda.');
    expect(userPrompt).toContain('Can we meet next Tuesday at 2pm?');
  });

  it('appends signature only if it is not already present at the end of the draft', () => {
    const signature = 'Best,\nAlex';
    expect(appendSignatureIfMissing('Thanks for reaching out!', signature)).toBe(
      'Thanks for reaching out!\n\nBest,\nAlex',
    );
    expect(appendSignatureIfMissing('Thanks for reaching out!\n\nBest,\nAlex', signature)).toBe(
      'Thanks for reaching out!\n\nBest,\nAlex',
    );
  });
});

describe('parseClaudeReplyResponse', () => {
  it('parses valid raw JSON output', () => {
    const parsed = parseClaudeReplyResponse(
      JSON.stringify({
        draft: 'Hi Jordan,\n\nI would be glad to meet on [date].',
        intent: 'meeting request',
        priority: 'medium',
      }),
    );

    expect(parsed).toEqual({
      draft: 'Hi Jordan,\n\nI would be glad to meet on [date].',
      intent: 'meeting request',
      priority: 'medium',
    });
  });

  it('strips markdown JSON code fences before parsing', () => {
    const parsed = parseClaudeReplyResponse(
      '```json\n{"draft":"Hello!","intent":"inquiry","priority":"low"}\n```',
    );

    expect(parsed.intent).toBe('inquiry');
    expect(parsed.priority).toBe('low');
  });

  it('throws AI_SCHEMA_MISMATCH when intent or priority enum is invalid', () => {
    expect(() =>
      parseClaudeReplyResponse(
        JSON.stringify({
          draft: 'Hello',
          intent: 'spam',
          priority: 'urgent',
        }),
      ),
    ).toThrowError(/expected reply structure/i);
  });
});

describe('generateEmailReply', () => {
  it('generates structured reply via Claude and stores history when saveHistory is true', async () => {
    const mockCreate = vi.fn().mockResolvedValue({
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            draft: 'Hi Sam,\n\nThanks for following up. Could you share the report by [date]?',
            intent: 'follow-up',
            priority: 'high',
          }),
        },
      ],
    });

    const mockClient: AnthropicMessagesClient = {
      messages: { create: mockCreate },
    };

    const saveHistorySpy = vi.fn().mockResolvedValue({ id: 'hist_123' });
    const mockRepo: ReplyRepository = {
      getSettings: vi.fn().mockResolvedValue({
        defaultTone: 'Formal',
        defaultLength: 'Medium',
        signature: 'Best,\nAlex',
        language: 'English',
        saveHistory: true,
      }),
      saveHistory: saveHistorySpy,
    };

    const result = await generateEmailReply(
      {
        userId: 'user_1',
        userName: 'Alex',
        userEmail: 'alex@acme.io',
        request: {
          sender: 'Sam <sam@partner.org>',
          subject: 'Audit Follow-Up',
          emailBody: 'Following up on the compliance audit deadline.',
          tone: 'Concise',
          length: 'Short',
          instructions: 'Ask for the report deadline.',
        },
      },
      {
        anthropicClient: mockClient,
        repository: mockRepo,
        model: 'claude-3-7-sonnet-latest',
      },
    );

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(result.intent).toBe('follow-up');
    expect(result.priority).toBe('high');
    expect(result.historySaved).toBe(true);
    expect(result.historyId).toBe('hist_123');
    expect(result.draft).toContain('Best,\nAlex');
    expect(saveHistorySpy).toHaveBeenCalledTimes(1);
  });

  it('respects privacy setting and skips history storage when saveHistory is false', async () => {
    const mockClient: AnthropicMessagesClient = {
      messages: {
        create: vi.fn().mockResolvedValue({
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                draft: 'I sincerely apologize for the delay. We are reviewing [ticket number] now.',
                intent: 'complaint',
                priority: 'high',
              }),
            },
          ],
        }),
      },
    };

    const saveHistorySpy = vi.fn();
    const mockRepo: ReplyRepository = {
      getSettings: vi.fn().mockResolvedValue({
        defaultTone: 'Apologetic',
        defaultLength: 'Medium',
        signature: '',
        language: 'English',
        saveHistory: false,
      }),
      saveHistory: saveHistorySpy,
    };

    const result = await generateEmailReply(
      {
        userId: 'user_2',
        userName: 'Alex',
        userEmail: 'alex@acme.io',
        request: {
          sender: 'Customer <cust@example.com>',
          subject: 'Delayed shipment',
          emailBody: 'My order still has not arrived.',
          tone: 'Apologetic',
          length: 'Medium',
        },
      },
      {
        anthropicClient: mockClient,
        repository: mockRepo,
        model: 'claude-3-7-sonnet-latest',
      },
    );

    expect(result.historySaved).toBe(false);
    expect(result.historyId).toBeUndefined();
    expect(saveHistorySpy).not.toHaveBeenCalled();
  });
});
