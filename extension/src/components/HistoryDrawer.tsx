import type { ReplyHistoryItem } from '@mailcraft/shared';
import { AlertCircle, Copy, History, Loader2, ShieldOff, Trash2 } from 'lucide-react';

interface HistoryDrawerProps {
  items: ReplyHistoryItem[];
  saveHistory: boolean;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onSelectDraft: (item: ReplyHistoryItem) => void;
  onClearHistory: () => void;
  onOpenOptions: () => void;
}

export function HistoryDrawer({
  items,
  saveHistory,
  loading,
  error,
  onRefresh,
  onSelectDraft,
  onClearHistory,
  onOpenOptions,
}: HistoryDrawerProps) {
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-12 text-xs text-slate-500">
        <Loader2 className="h-5 w-5 animate-spin text-slate-700" />
        <span>Loading reply history...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-3 p-4">
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!saveHistory) {
    return (
      <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-center">
        <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
          <ShieldOff className="h-4 w-4" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium text-slate-900">History storage is disabled</p>
          <p className="text-xs leading-relaxed text-slate-600">
            Privacy mode is active. Generated replies are returned to you without being saved on the server.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenOptions}
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          Manage privacy settings
        </button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-6 text-center">
        <History className="mx-auto h-5 w-5 text-slate-400" />
        <p className="text-sm font-medium text-slate-900">No saved drafts yet</p>
        <p className="text-xs text-slate-500">
          Drafts you generate will appear here for quick reuse.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-600 tabular-nums">
          {items.length} recent {items.length === 1 ? 'draft' : 'drafts'}
        </span>
        <button
          type="button"
          onClick={onClearHistory}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Clear all</span>
        </button>
      </div>

      <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {items.map((item) => (
          <div key={item.id} className="space-y-1.5 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900">
                  {item.subject}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {item.sender} · {item.tone} · {item.priority} priority
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectDraft(item)}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
              >
                <Copy className="h-3 w-3" />
                <span>Load</span>
              </button>
            </div>
            <p className="line-clamp-2 text-xs text-slate-600">{item.draft}</p>
            <p className="text-[11px] text-slate-400 tabular-nums">
              {new Date(item.createdAt).toLocaleString()}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
