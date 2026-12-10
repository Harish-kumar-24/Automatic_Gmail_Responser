import { AlertCircle, Loader2, LogIn, Mail, Settings } from 'lucide-react';

interface AuthGateProps {
  loading: boolean;
  error: string | null;
  onSignIn: () => void;
  onOpenOptions: () => void;
}

export function AuthGate({
  loading,
  error,
  onSignIn,
  onOpenOptions,
}: AuthGateProps) {
  return (
    <div className="flex min-h-[520px] flex-col justify-between p-5">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-white">
            <Mail className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-900">
            MailCraft
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenOptions}
          aria-label="Open settings"
          className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>

      <div className="my-auto space-y-5 py-6">
        <div className="space-y-2">
          <h1 className="text-lg font-semibold tracking-tight text-slate-900">
            Sign in to draft Gmail replies
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Connect your Google account to generate editable response drafts tailored to your
            tone, signature, and language preferences. Nothing is ever sent automatically.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={onSignIn}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Signing in with Google...</span>
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4" />
              <span>Continue with Google</span>
            </>
          )}
        </button>
      </div>

      <p className="border-t border-slate-200 pt-3 text-xs text-slate-500">
        Uses minimal read-only profile scopes (openid, email, profile). Your email body is never logged.
      </p>
    </div>
  );
}
