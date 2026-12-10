import { REPLY_TONES, type ReplyTone } from '@mailcraft/shared';

interface ToneSelectorProps {
  value: ReplyTone;
  onChange: (tone: ReplyTone) => void;
  disabled?: boolean;
}

export function ToneSelector({ value, onChange, disabled }: ToneSelectorProps) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-slate-600">Tone</label>
      <div
        role="radiogroup"
        aria-label="Reply tone"
        className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1"
      >
        {REPLY_TONES.map((tone) => {
          const active = value === tone;
          return (
            <button
              key={tone}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(tone)}
              className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-slate-900 disabled:opacity-50 ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tone}
            </button>
          );
        })}
      </div>
    </div>
  );
}
