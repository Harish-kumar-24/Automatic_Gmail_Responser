import type { UserSettings } from '../../../shared/src/index.js';
import { prisma } from '../lib/prisma.js';
import { mapUserSettings, toPrismaLength, toPrismaTone } from './mappers.js';

export async function getUserSettings(userId: string): Promise<UserSettings> {
  const existing = await prisma.userSettings.findUnique({
    where: { userId },
  });

  if (existing) {
    return mapUserSettings(existing);
  }

  const created = await prisma.userSettings.create({
    data: { userId },
  });

  return mapUserSettings(created);
}

export async function updateUserSettings(
  userId: string,
  input: UserSettings,
): Promise<UserSettings> {
  const updated = await prisma.userSettings.upsert({
    where: { userId },
    update: {
      defaultTone: toPrismaTone[input.defaultTone],
      defaultLength: toPrismaLength[input.defaultLength],
      signature: input.signature,
      language: input.language,
      saveHistory: input.saveHistory,
    },
    create: {
      userId,
      defaultTone: toPrismaTone[input.defaultTone],
      defaultLength: toPrismaLength[input.defaultLength],
      signature: input.signature,
      language: input.language,
      saveHistory: input.saveHistory,
    },
  });

  return mapUserSettings(updated);
}
