import type {
  EmailIntent as PrismaIntent,
  EmailPriority as PrismaPriority,
  ReplyLength as PrismaLength,
  ReplyTone as PrismaTone,
  UserSettings as PrismaUserSettings,
} from '@prisma/client';
import type {
  EmailIntent,
  EmailPriority,
  ReplyLength,
  ReplyTone,
  UserSettings,
} from '../../../shared/src/index.js';

export const toPrismaTone: Record<ReplyTone, PrismaTone> = {
  Formal: 'FORMAL',
  Friendly: 'FRIENDLY',
  Concise: 'CONCISE',
  Apologetic: 'APOLOGETIC',
};

export const fromPrismaTone: Record<PrismaTone, ReplyTone> = {
  FORMAL: 'Formal',
  FRIENDLY: 'Friendly',
  CONCISE: 'Concise',
  APOLOGETIC: 'Apologetic',
};

export const toPrismaLength: Record<ReplyLength, PrismaLength> = {
  Short: 'SHORT',
  Medium: 'MEDIUM',
  Detailed: 'DETAILED',
};

export const fromPrismaLength: Record<PrismaLength, ReplyLength> = {
  SHORT: 'Short',
  MEDIUM: 'Medium',
  DETAILED: 'Detailed',
};

export const toPrismaIntent: Record<EmailIntent, PrismaIntent> = {
  inquiry: 'INQUIRY',
  complaint: 'COMPLAINT',
  'meeting request': 'MEETING_REQUEST',
  'follow-up': 'FOLLOW_UP',
  other: 'OTHER',
};

export const fromPrismaIntent: Record<PrismaIntent, EmailIntent> = {
  INQUIRY: 'inquiry',
  COMPLAINT: 'complaint',
  MEETING_REQUEST: 'meeting request',
  FOLLOW_UP: 'follow-up',
  OTHER: 'other',
};

export const toPrismaPriority: Record<EmailPriority, PrismaPriority> = {
  low: 'LOW',
  medium: 'MEDIUM',
  high: 'HIGH',
};

export const fromPrismaPriority: Record<PrismaPriority, EmailPriority> = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
};

export function mapUserSettings(row: PrismaUserSettings): UserSettings {
  return {
    defaultTone: fromPrismaTone[row.defaultTone],
    defaultLength: fromPrismaLength[row.defaultLength],
    signature: row.signature,
    language: row.language,
    saveHistory: row.saveHistory,
  };
}
