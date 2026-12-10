import { z } from 'zod';
import {
  EMAIL_INTENTS,
  EMAIL_PRIORITIES,
  INPUT_LIMITS,
  REPLY_LENGTHS,
  REPLY_TONES,
} from '../../../shared/src/index.js';

export function sanitizeText(value: string): string {
  // Strip null bytes and ASCII control characters except tab, LF, CR
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

const cleanString = (maxLength: number) =>
  z.string().transform(sanitizeText).pipe(z.string().max(maxLength));

const nonEmptyCleanString = (maxLength: number, fieldName: string) =>
  z
    .string()
    .transform(sanitizeText)
    .pipe(z.string().min(1, `${fieldName} is required`).max(maxLength));

export const googleAuthSchema = z
  .object({
    idToken: z.string().trim().min(20).max(4096).optional(),
    accessToken: z.string().trim().min(20).max(4096).optional(),
  })
  .refine((data) => Boolean(data.idToken || data.accessToken), {
    message: 'Either idToken or accessToken must be provided.',
  });

export const threadMessageSchema = z.object({
  sender: nonEmptyCleanString(INPUT_LIMITS.MAX_SENDER_CHARS, 'thread sender'),
  senderEmail: cleanString(INPUT_LIMITS.MAX_SENDER_CHARS).optional(),
  timestamp: cleanString(128).optional(),
  body: nonEmptyCleanString(INPUT_LIMITS.MAX_THREAD_MESSAGE_CHARS, 'thread message body'),
});

export const generateReplySchema = z.object({
  emailBody: nonEmptyCleanString(INPUT_LIMITS.MAX_EMAIL_BODY_CHARS, 'emailBody'),
  subject: cleanString(INPUT_LIMITS.MAX_SUBJECT_CHARS).default('(No Subject)'),
  sender: nonEmptyCleanString(INPUT_LIMITS.MAX_SENDER_CHARS, 'sender'),
  threadContext: z
    .array(threadMessageSchema)
    .max(INPUT_LIMITS.MAX_THREAD_MESSAGES)
    .optional()
    .default([]),
  tone: z.enum(REPLY_TONES),
  length: z.enum(REPLY_LENGTHS),
  instructions: cleanString(INPUT_LIMITS.MAX_INSTRUCTIONS_CHARS).optional().default(''),
  language: cleanString(INPUT_LIMITS.MAX_LANGUAGE_CHARS).optional(),
});

export const historyQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const updateSettingsSchema = z.object({
  defaultTone: z.enum(REPLY_TONES),
  defaultLength: z.enum(REPLY_LENGTHS),
  signature: cleanString(INPUT_LIMITS.MAX_SIGNATURE_CHARS).default(''),
  language: nonEmptyCleanString(INPUT_LIMITS.MAX_LANGUAGE_CHARS, 'language'),
  saveHistory: z.boolean(),
});

export const claudeStructuredOutputSchema = z.object({
  draft: z.string().min(1),
  intent: z.enum(EMAIL_INTENTS),
  priority: z.enum(EMAIL_PRIORITIES),
});
