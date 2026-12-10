export type ReplyTone = 'Formal' | 'Friendly' | 'Concise' | 'Apologetic';

export type ReplyLength = 'Short' | 'Medium' | 'Detailed';

export type EmailIntent =
  | 'inquiry'
  | 'complaint'
  | 'meeting request'
  | 'follow-up'
  | 'other';

export type EmailPriority = 'low' | 'medium' | 'high';

export interface ThreadMessage {
  sender: string;
  senderEmail?: string;
  timestamp?: string;
  body: string;
}

export interface ExtractedEmailThread {
  threadId?: string;
  subject: string;
  sender: string;
  senderEmail?: string;
  emailBody: string;
  threadContext: ThreadMessage[];
  extractedAt: string;
}

export interface GenerateReplyRequest {
  emailBody: string;
  subject: string;
  sender: string;
  threadContext?: ThreadMessage[];
  tone: ReplyTone;
  length: ReplyLength;
  instructions?: string;
  language?: string;
}

export interface GenerateReplyResponse {
  draft: string;
  intent: EmailIntent;
  priority: EmailPriority;
  historySaved: boolean;
  historyId?: string;
}

export interface ReplyHistoryItem {
  id: string;
  sender: string;
  subject: string;
  tone: ReplyTone;
  length: ReplyLength;
  intent: EmailIntent;
  priority: EmailPriority;
  draft: string;
  language: string;
  createdAt: string;
}

export interface UserSettings {
  defaultTone: ReplyTone;
  defaultLength: ReplyLength;
  signature: string;
  language: string;
  saveHistory: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  picture?: string;
}

export interface GoogleAuthRequest {
  idToken?: string;
  accessToken?: string;
}

export interface AuthResponse {
  token: string;
  expiresAt: string;
  user: UserProfile;
  settings: UserSettings;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ExtensionRuntimeMessage =
  | { type: 'GET_ACTIVE_EMAIL' }
  | { type: 'ACTIVE_EMAIL_UPDATED'; payload: ExtractedEmailThread | null }
  | { type: 'OPEN_SIDE_PANEL'; payload?: ExtractedEmailThread }
  | { type: 'INSERT_REPLY_DRAFT'; payload: { draft: string } }
  | { type: 'GOOGLE_SIGN_IN' }
  | { type: 'GOOGLE_SIGN_OUT' }
  | { type: 'GET_AUTH_STATE' };

export interface ExtensionMessageResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}
