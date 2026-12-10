import type { UserSettings } from './types.js';

export const REPLY_TONES = [
  'Formal',
  'Friendly',
  'Concise',
  'Apologetic',
] as const;

export const REPLY_LENGTHS = [
  'Short',
  'Medium',
  'Detailed',
] as const;

export const EMAIL_INTENTS = [
  'inquiry',
  'complaint',
  'meeting request',
  'follow-up',
  'other',
] as const;

export const EMAIL_PRIORITIES = [
  'low',
  'medium',
  'high',
] as const;

export const SUPPORTED_LANGUAGES: readonly string[] = [
  'English',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Italian',
  'Dutch',
  'Japanese',
] as const;

export const DEFAULT_USER_SETTINGS: UserSettings = {
  defaultTone: 'Friendly',
  defaultLength: 'Medium',
  signature: '',
  language: 'English',
  saveHistory: true,
};

export const INPUT_LIMITS = {
  MAX_EMAIL_BODY_CHARS: 15000,
  MAX_SUBJECT_CHARS: 500,
  MAX_SENDER_CHARS: 256,
  MAX_INSTRUCTIONS_CHARS: 1000,
  MAX_SIGNATURE_CHARS: 1000,
  MAX_LANGUAGE_CHARS: 64,
  MAX_THREAD_MESSAGES: 12,
  MAX_THREAD_MESSAGE_CHARS: 4000,
} as const;

export const API_PATHS = {
  HEALTH: '/api/health',
  AUTH_GOOGLE: '/api/auth/google',
  AUTH_ME: '/api/auth/me',
  REPLIES_GENERATE: '/api/replies/generate',
  REPLIES_HISTORY: '/api/replies/history',
  SETTINGS: '/api/settings',
} as const;

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'mailcraft_auth_token',
  AUTH_EXPIRES_AT: 'mailcraft_auth_expires_at',
  USER_PROFILE: 'mailcraft_user_profile',
  USER_SETTINGS: 'mailcraft_user_settings',
  ACTIVE_EMAIL: 'mailcraft_active_email',
  BACKEND_URL: 'mailcraft_backend_url',
} as const;
