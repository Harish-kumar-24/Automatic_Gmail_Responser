import {
  DEFAULT_USER_SETTINGS,
  type AuthResponse,
  type EmailIntent,
  type EmailPriority,
  type ExtensionMessageResponse,
  type ExtensionRuntimeMessage,
  type ExtractedEmailThread,
  type ReplyHistoryItem,
  type ReplyLength,
  type ReplyTone,
  type UserProfile,
  type UserSettings,
} from '@mailcraft/shared';
import {
  AlertCircle,
  Check,
  Copy,
  History,
  Loader2,
  LogOut,
  Mail,
  RefreshCw,
  Send,
  Settings,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AuthGate } from '../components/AuthGate';
import { HistoryDrawer } from '../components/HistoryDrawer';
import { LengthSelector } from '../components/LengthSelector';
import { ToneSelector } from '../components/ToneSelector';
import { apiClient, ApiClientError } from '../shared/api';
import {
  getAuthState,
  getStoredSettings,
  setStoredSettings,
} from '../shared/storage';

type ActiveTab = 'compose' | 'history';

export function SidePanelApp() {
  const [initializing, setInitializing] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);

  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('compose');
  const [email, setEmail] = useState<ExtractedEmailThread | null>(null);
  const [emailLoading, setEmailLoading] = useState(false);

  const [tone, setTone] = useState<ReplyTone>(DEFAULT_USER_SETTINGS.defaultTone);
  const [length, setLength] = useState<ReplyLength>(DEFAULT_USER_SETTINGS.defaultLength);
  const [instructions, setInstructions] = useState('');

  const [draft, setDraft] = useState('');
  const [intent, setIntent] = useState<EmailIntent | null>(null);
  const [priority, setPriority] = useState<EmailPriority | null>(null);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);

  const [copySuccess, setCopySuccess] = useState(false);
  const [inserting, setInserting] = useState(false);
  const [insertFeedback, setInsertFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [historyItems, setHistoryItems] = useState<ReplyHistoryItem[]>([]);
  const [historySaveEnabled, setHistorySaveEnabled] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const fetchActiveEmail = useCallback(async () => {
    setEmailLoading(true);
    try {
      const response = (await chrome.runtime.sendMessage({
        type: 'GET_ACTIVE_EMAIL',
      } satisfies ExtensionRuntimeMessage)) as ExtensionMessageResponse<ExtractedEmailThread | null>;

      if (response?.ok) {
        setEmail(response.data ?? null);
      }
    } catch {
      // Extension context may be refreshing
    } finally {
      setEmailLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const res = await apiClient.getReplyHistory(25);
      setHistoryItems(res.items);
      setHistorySaveEnabled(res.saveHistory);
    } catch (error) {
      setHistoryError(
        error instanceof Error ? error.message : 'Unable to load reply history.',
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const [auth, storedSettings] = await Promise.all([
          getAuthState(),
          getStoredSettings(),
        ]);

        setSettings(storedSettings);
        setTone(storedSettings.defaultTone);
        setLength(storedSettings.defaultLength);

        if (auth.token && auth.user) {
          setUser(auth.user);
          try {
            const remote = await apiClient.getSettings();
            setSettings(remote);
            setTone(remote.defaultTone);
            setLength(remote.defaultLength);
            await setStoredSettings(remote);
          } catch (error) {
            if (error instanceof ApiClientError && error.status === 401) {
              setUser(null);
            }
          }
        }

        await fetchActiveEmail();
      } finally {
        setInitializing(false);
      }
    })();
  }, [fetchActiveEmail]);

  useEffect(() => {
    const listener = (message: ExtensionRuntimeMessage) => {
      if (message.type === 'ACTIVE_EMAIL_UPDATED') {
        setEmail(message.payload);
      }
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, []);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const response = (await chrome.runtime.sendMessage({
        type: 'GOOGLE_SIGN_IN',
      } satisfies ExtensionRuntimeMessage)) as ExtensionMessageResponse<AuthResponse>;

      if (!response?.ok || !response.data) {
        throw new Error(response?.error ?? 'Google authentication failed.');
      }

      setUser(response.data.user);
      setSettings(response.data.settings);
      setTone(response.data.settings.defaultTone);
      setLength(response.data.settings.defaultLength);
      await fetchActiveEmail();
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Unable to sign in.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await chrome.runtime.sendMessage({
      type: 'GOOGLE_SIGN_OUT',
    } satisfies ExtensionRuntimeMessage);
    setUser(null);
    setDraft('');
    setIntent(null);
    setPriority(null);
  };

  const handleOpenOptions = () => {
    if (chrome.runtime.openOptionsPage) {
      void chrome.runtime.openOptionsPage();
    }
  };

  const handleGenerate = async () => {
    if (!email) {
      setGenerateError('Open an email thread in Gmail first, then click Refresh.');
      return;
    }

    setGenerating(true);
    setGenerateError(null);
    setInsertFeedback(null);

    try {
      const response = await apiClient.generateReply({
        emailBody: email.emailBody,
        subject: email.subject,
        sender: email.sender,
        threadContext: email.threadContext,
        tone,
        length,
        instructions: instructions.trim() || undefined,
        language: settings.language,
      });

      setDraft(response.draft);
      setIntent(response.intent);
      setPriority(response.priority);
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        setUser(null);
      }
      setGenerateError(
        error instanceof Error ? error.message : 'Failed to generate reply.',
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!draft.trim()) return;
    await navigator.clipboard.writeText(draft);
    setCopySuccess(true);
    window.setTimeout(() => setCopySuccess(false), 1800);
  };

  const handleInsertIntoGmail = async () => {
    if (!draft.trim()) return;
    setInserting(true);
    setInsertFeedback(null);
    try {
      const response = (await chrome.runtime.sendMessage({
        type: 'INSERT_REPLY_DRAFT',
        payload: { draft },
      } satisfies ExtensionRuntimeMessage)) as ExtensionMessageResponse;

      if (!response?.ok) {
        throw new Error(response?.error ?? 'Unable to insert draft into Gmail.');
      }

      setInsertFeedback({
        type: 'success',
        message: 'Inserted into Gmail reply box. Review before sending.',
      });
    } catch (error) {
      setInsertFeedback({
        type: 'error',
        message:
          error instanceof Error ? error.message : 'Could not insert reply into Gmail.',
      });
    } finally {
      setInserting(false);
    }
  };

  const handleSwitchTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab === 'history') {
      void loadHistory();
    }
  };

  const handleClearHistory = async () => {
    try {
      await apiClient.clearReplyHistory();
      setHistoryItems([]);
    } catch (error) {
      setHistoryError(
        error instanceof Error ? error.message : 'Failed to clear history.',
      );
    }
  };

  if (initializing) {
    return (
      <div className="flex min-h-[520px] items-center justify-center p-6 text-xs text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        <span>Loading MailCraft...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        loading={authLoading}
        error={authError}
        onSignIn={() => void handleSignIn()}
        onOpenOptions={handleOpenOptions}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white">
            <Mail className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-slate-900">
              MailCraft
            </p>
            <p className="truncate text-[11px] text-slate-500">{user.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => handleSwitchTab(activeTab === 'compose' ? 'history' : 'compose')}
            aria-label="Toggle reply history"
            className={`rounded-md p-1.5 transition-colors ${
              activeTab === 'history'
                ? 'bg-slate-900 text-white'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <History className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleOpenOptions}
            aria-label="Open options"
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <Settings className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            aria-label="Sign out"
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="flex-1 space-y-4 p-4">
        {activeTab === 'history' ? (
          <HistoryDrawer
            items={historyItems}
            saveHistory={historySaveEnabled}
            loading={historyLoading}
            error={historyError}
            onRefresh={() => void loadHistory()}
            onClearHistory={() => void handleClearHistory()}
            onOpenOptions={handleOpenOptions}
            onSelectDraft={(item) => {
              setDraft(item.draft);
              setTone(item.tone);
              setLength(item.length);
              setIntent(item.intent);
              setPriority(item.priority);
              setActiveTab('compose');
            }}
          />
        ) : (
          <>
            <section className="rounded-lg border border-slate-200 bg-white p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[11px] font-medium text-slate-500">
                    Active Gmail Thread
                  </p>
                  {email ? (
                    <>
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {email.subject}
                      </p>
                      <p className="truncate text-[11px] text-slate-600">
                        From {email.sender}
                        {email.threadContext.length > 0 && (
                          <span>
                            {' '}
                            · {email.threadContext.length + 1} messages in thread
                          </span>
                        )}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500">
                      No open email detected. Open a message in Gmail and click Refresh.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  disabled={emailLoading}
                  onClick={() => void fetchActiveEmail()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${emailLoading ? 'animate-spin' : ''}`}
                  />
                  <span>Refresh</span>
                </button>
              </div>
            </section>

            <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-3">
              <ToneSelector value={tone} onChange={setTone} disabled={generating} />
              <LengthSelector value={length} onChange={setLength} disabled={generating} />

              <div className="space-y-1.5">
                <label
                  htmlFor="extra-instructions"
                  className="block text-xs font-medium text-slate-600"
                >
                  Extra instructions (optional)
                </label>
                <input
                  id="extra-instructions"
                  type="text"
                  value={instructions}
                  disabled={generating}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="e.g., decline politely and suggest next week"
                  maxLength={500}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={generating || !email}
                onClick={() => void handleGenerate()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {generating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Generating draft...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{draft ? 'Regenerate Reply' : 'Generate Reply'}</span>
                  </>
                )}
              </button>
            </section>

            {generateError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{generateError}</span>
              </div>
            )}

            <section className="space-y-2.5 rounded-lg border border-slate-200 bg-white p-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="reply-draft"
                  className="text-xs font-medium text-slate-700"
                >
                  Reply Draft
                </label>
                {intent && priority && (
                  <span className="text-[11px] text-slate-500">
                    {intent} · {priority} priority
                  </span>
                )}
              </div>

              <textarea
                id="reply-draft"
                rows={9}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Your generated draft will appear here. You can edit every word before inserting it into Gmail."
                className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
              />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!draft.trim()}
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {copySuccess ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!draft.trim() || inserting}
                  onClick={() => void handleInsertIntoGmail()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {inserting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Inserting...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      <span>Insert into Gmail</span>
                    </>
                  )}
                </button>
              </div>

              {insertFeedback && (
                <p
                  role="status"
                  className={`text-xs ${
                    insertFeedback.type === 'success'
                      ? 'text-emerald-700'
                      : 'text-red-700'
                  }`}
                >
                  {insertFeedback.message}
                </p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
