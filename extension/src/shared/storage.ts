import {
  DEFAULT_USER_SETTINGS,
  STORAGE_KEYS,
  type ExtractedEmailThread,
  type UserProfile,
  type UserSettings,
} from '@mailcraft/shared';

export const DEFAULT_BACKEND_URL = 'http://localhost:4000';

export interface StoredAuthState {
  token: string | null;
  expiresAt: string | null;
  user: UserProfile | null;
}

export async function getBackendUrl(): Promise<string> {
  const result = await chrome.storage.sync.get(STORAGE_KEYS.BACKEND_URL);
  const raw = result[STORAGE_KEYS.BACKEND_URL];
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw.trim().replace(/\/+$/, '');
  }
  return DEFAULT_BACKEND_URL;
}

export async function setBackendUrl(url: string): Promise<string> {
  const normalized = url.trim().replace(/\/+$/, '') || DEFAULT_BACKEND_URL;
  await chrome.storage.sync.set({ [STORAGE_KEYS.BACKEND_URL]: normalized });
  return normalized;
}

export async function getAuthState(): Promise<StoredAuthState> {
  const result = await chrome.storage.local.get([
    STORAGE_KEYS.AUTH_TOKEN,
    STORAGE_KEYS.AUTH_EXPIRES_AT,
    STORAGE_KEYS.USER_PROFILE,
  ]);

  const token =
    typeof result[STORAGE_KEYS.AUTH_TOKEN] === 'string'
      ? result[STORAGE_KEYS.AUTH_TOKEN]
      : null;
  const expiresAt =
    typeof result[STORAGE_KEYS.AUTH_EXPIRES_AT] === 'string'
      ? result[STORAGE_KEYS.AUTH_EXPIRES_AT]
      : null;
  const user = (result[STORAGE_KEYS.USER_PROFILE] as UserProfile | undefined) ?? null;

  if (token && expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
    await clearAuthState();
    return { token: null, expiresAt: null, user: null };
  }

  return { token, expiresAt, user };
}

export async function setAuthState(state: {
  token: string;
  expiresAt: string;
  user: UserProfile;
}): Promise<void> {
  await chrome.storage.local.set({
    [STORAGE_KEYS.AUTH_TOKEN]: state.token,
    [STORAGE_KEYS.AUTH_EXPIRES_AT]: state.expiresAt,
    [STORAGE_KEYS.USER_PROFILE]: state.user,
  });
}

export async function clearAuthState(): Promise<void> {
  await chrome.storage.local.remove([
    STORAGE_KEYS.AUTH_TOKEN,
    STORAGE_KEYS.AUTH_EXPIRES_AT,
    STORAGE_KEYS.USER_PROFILE,
  ]);
}

export async function getStoredSettings(): Promise<UserSettings> {
  const result = await chrome.storage.sync.get(STORAGE_KEYS.USER_SETTINGS);
  const saved = result[STORAGE_KEYS.USER_SETTINGS] as Partial<UserSettings> | undefined;
  return {
    ...DEFAULT_USER_SETTINGS,
    ...(saved ?? {}),
  };
}

export async function setStoredSettings(settings: UserSettings): Promise<void> {
  await chrome.storage.sync.set({
    [STORAGE_KEYS.USER_SETTINGS]: settings,
  });
}

export async function getActiveEmailSnapshot(): Promise<ExtractedEmailThread | null> {
  const result = await chrome.storage.local.get(STORAGE_KEYS.ACTIVE_EMAIL);
  return (result[STORAGE_KEYS.ACTIVE_EMAIL] as ExtractedEmailThread | undefined) ?? null;
}

export async function setActiveEmailSnapshot(
  email: ExtractedEmailThread | null,
): Promise<void> {
  if (!email) {
    await chrome.storage.local.remove(STORAGE_KEYS.ACTIVE_EMAIL);
    return;
  }
  await chrome.storage.local.set({
    [STORAGE_KEYS.ACTIVE_EMAIL]: email,
  });
}
