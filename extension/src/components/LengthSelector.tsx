import { REPLY_LENGTHS, type ReplyLength } from '@mailcraft/shared';

interface LengthSelectorProps {
  value: ReplyLength;
  onChange: (length: ReplyLength) => void;
  disabled?: boolean;
}

export function LengthSelector({ value, onChange, disabled }: LengthSelectorProps) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-slate-600">Length</label>
      <div
        role="radiogroup"
        aria-label="Reply length"
        className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1"
      >
        {REPLY_LENGTHS.map((length) => {
          const active = value === length;
          return (
            <button
              key={length}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(length)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900 disabled:opacity-50 ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {length}
            </button>
          );
        })}
      </div>
    </div>
  );
}
