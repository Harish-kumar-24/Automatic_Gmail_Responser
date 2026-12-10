import {
  API_PATHS,
  type ApiErrorResponse,
  type AuthResponse,
  type GenerateReplyRequest,
  type GenerateReplyResponse,
  type GoogleAuthRequest,
  type ReplyHistoryItem,
  type UserProfile,
  type UserSettings,
} from '@mailcraft/shared';
import { clearAuthState, getAuthState, getBackendUrl } from './storage';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

async function apiFetch<T>(
  path: string,
  options: RequestInit & { requireAuth?: boolean } = {},
): Promise<T> {
  const { requireAuth = true, headers: extraHeaders, ...fetchOptions } = options;
  const baseUrl = await getBackendUrl();
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json');

  if (requireAuth) {
    const auth = await getAuthState();
    if (!auth.token) {
      throw new ApiClientError(401, 'NOT_AUTHENTICATED', 'Please sign in with Google first.');
    }
    headers.set('Authorization', `Bearer ${auth.token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...fetchOptions,
      headers,
    });
  } catch {
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      `Cannot reach backend server at ${baseUrl}. Ensure the API server is running.`,
    );
  }

  if (response.status === 401 && requireAuth) {
    await clearAuthState();
  }

  const contentType = response.headers.get('content-type') ?? '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : null;

  if (!response.ok) {
    const errPayload = data as ApiErrorResponse | null;
    throw new ApiClientError(
      response.status,
      errPayload?.error?.code ?? 'API_ERROR',
      errPayload?.error?.message ?? `Request failed with status ${response.status}.`,
    );
  }

  return data as T;
}

export const apiClient = {
  authenticateWithGoogle(payload: GoogleAuthRequest): Promise<AuthResponse> {
    return apiFetch<AuthResponse>(API_PATHS.AUTH_GOOGLE, {
      method: 'POST',
      body: JSON.stringify(payload),
      requireAuth: false,
    });
  },

  getMe(): Promise<{ user: UserProfile; settings: UserSettings }> {
    return apiFetch<{ user: UserProfile; settings: UserSettings }>(API_PATHS.AUTH_ME, {
      method: 'GET',
    });
  },

  generateReply(payload: GenerateReplyRequest): Promise<GenerateReplyResponse> {
    return apiFetch<GenerateReplyResponse>(API_PATHS.REPLIES_GENERATE, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getReplyHistory(limit = 25): Promise<{ items: ReplyHistoryItem[]; saveHistory: boolean }> {
    return apiFetch<{ items: ReplyHistoryItem[]; saveHistory: boolean }>(
      `${API_PATHS.REPLIES_HISTORY}?limit=${encodeURIComponent(String(limit))}`,
      { method: 'GET' },
    );
  },

  clearReplyHistory(): Promise<{ deletedCount: number }> {
    return apiFetch<{ deletedCount: number }>(API_PATHS.REPLIES_HISTORY, {
      method: 'DELETE',
    });
  },

  getSettings(): Promise<UserSettings> {
    return apiFetch<UserSettings>(API_PATHS.SETTINGS, { method: 'GET' });
  },

  updateSettings(settings: UserSettings): Promise<UserSettings> {
    return apiFetch<UserSettings>(API_PATHS.SETTINGS, {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
  },
};
