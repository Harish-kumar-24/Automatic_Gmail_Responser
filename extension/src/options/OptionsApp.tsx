import {
  DEFAULT_USER_SETTINGS,
  SUPPORTED_LANGUAGES,
  type UserSettings,
} from '@mailcraft/shared';
import { AlertCircle, Check, Loader2, Mail, Save, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LengthSelector } from '../components/LengthSelector';
import { ToneSelector } from '../components/ToneSelector';
import { apiClient } from '../shared/api';
import {
  DEFAULT_BACKEND_URL,
  getAuthState,
  getBackendUrl,
  getStoredSettings,
  setBackendUrl,
  setStoredSettings,
} from '../shared/storage';

export function OptionsApp() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);

  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);
  const [backendApiUrl, setBackendApiUrl] = useState(DEFAULT_BACKEND_URL);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const [auth, localSettings, url] = await Promise.all([
          getAuthState(),
          getStoredSettings(),
          getBackendUrl(),
        ]);
        setBackendApiUrl(url);
        setSettings(localSettings);

        if (auth.token) {
          setIsSignedIn(true);
          try {
            const remote = await apiClient.getSettings();
            setSettings(remote);
            await setStoredSettings(remote);
          } catch {
            // Keep local settings if backend is temporarily unreachable
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const normalizedUrl = await setBackendUrl(backendApiUrl);
      setBackendApiUrl(normalizedUrl);
      await setStoredSettings(settings);

      if (isSignedIn) {
        const updated = await apiClient.updateSettings(settings);
        setSettings(updated);
        await setStoredSettings(updated);
      }

      setStatusMessage('Preferences saved.');
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to save settings.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleClearHistory = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await apiClient.clearReplyHistory();
      setStatusMessage(`Cleared ${res.deletedCount} saved reply records.`);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to clear reply history.',
      );
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        <span>Loading settings...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                MailCraft Preferences
              </h1>
              <p className="text-xs text-slate-500">
                Configure your default reply tone, signature, language, and privacy controls.
              </p>
            </div>
          </div>
        </header>

        <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">Default Reply Style</h2>

            <ToneSelector
              value={settings.defaultTone}
              onChange={(defaultTone) => setSettings((prev) => ({ ...prev, defaultTone }))}
            />

            <LengthSelector
              value={settings.defaultLength}
              onChange={(defaultLength) =>
                setSettings((prev) => ({ ...prev, defaultLength }))
              }
            />

            <div className="space-y-1.5">
              <label
                htmlFor="language-select"
                className="block text-xs font-medium text-slate-600"
              >
                Default Reply Language
              </label>
              <select
                id="language-select"
                value={settings.language}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, language: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="signature-input"
                className="block text-xs font-medium text-slate-600"
              >
                Email Signature
              </label>
              <textarea
                id="signature-input"
                rows={4}
                value={settings.signature}
                maxLength={1000}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, signature: e.target.value }))
                }
                placeholder={'Best regards,\nYour Name\nTitle · Company'}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
          </section>

          <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">Privacy & Connection</h2>

            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <label
                  htmlFor="save-history-toggle"
                  className="block text-sm font-medium text-slate-900"
                >
                  Save generated reply history
                </label>
                <p className="text-xs text-slate-500">
                  Turn this off to prevent storing generated reply drafts and metadata in the backend database.
                </p>
              </div>
              <input
                id="save-history-toggle"
                type="checkbox"
                checked={settings.saveHistory}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, saveHistory: e.target.checked }))
                }
                className="mt-1 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
              />
            </div>

            {isSignedIn && (
              <div className="border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => void handleClearHistory()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete stored reply history</span>
                </button>
              </div>
            )}

            <div className="space-y-1.5 border-t border-slate-100 pt-3">
              <label
                htmlFor="backend-url"
                className="block text-xs font-medium text-slate-600"
              >
                Backend API Base URL
              </label>
              <input
                id="backend-url"
                type="url"
                required
                value={backendApiUrl}
                onChange={(e) => setBackendApiUrl(e.target.value)}
                placeholder="http://localhost:4000"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
              />
            </div>
          </section>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {statusMessage && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700"
            >
              <Check className="h-4 w-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>Save Preferences</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
