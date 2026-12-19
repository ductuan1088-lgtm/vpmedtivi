import { CornerDownLeft, Delete, Keyboard, Space, X } from 'lucide-react';
import { useState } from 'react';
import { applyTelexKey, applyToneToLastWord, ToneKey } from '../utils/vietnameseInput';

interface VietnameseKeyboardProps {
  value: string;
  onChange: (nextValue: string) => void;
  onSubmit: () => void;
  onClose: () => void;
}

const VIET_VOWEL_ROW = ['ă', 'â', 'đ', 'ê', 'ô', 'ơ', 'ư'] as const;

const TONE_BUTTONS: Array<{ key: ToneKey; label: string; hint: string }> = [
  { key: 's', label: '´', hint: 'Sắc' },
  { key: 'f', label: '`', hint: 'Huyền' },
  { key: 'r', label: 'ˀ', hint: 'Hỏi' },
  { key: 'x', label: '~', hint: 'Ngã' },
  { key: 'j', label: '.', hint: 'Nặng' },
  { key: 'z', label: '×', hint: 'Bỏ dấu' },
];

const QWERTY_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
] as const;

export function VietnameseKeyboard({
  value,
  onChange,
  onSubmit,
  onClose,
}: VietnameseKeyboardProps) {
  const [telexEnabled, setTelexEnabled] = useState(true);

  const handleKeyPress = (ch: string) => {
    const next = telexEnabled ? applyTelexKey(value, ch) : value + ch;
    onChange(next);
  };

  const handleDirectChar = (ch: string) => {
    onChange(value + ch);
  };

  const handleTonePress = (toneKey: ToneKey) => {
    onChange(applyToneToLastWord(value, toneKey));
  };

  const handleBackspace = () => {
    const chars = Array.from(value);
    chars.pop();
    onChange(chars.join(''));
  };

  return (
    <div
      role="region"
      aria-label="Bàn phím tiếng Việt trên màn hình"
      className="mt-4 rounded-2xl border border-white/[0.12] bg-[#0E0E12] p-3.5 sm:p-4 shadow-2xl"
    >
      {/* Header row */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2.5">
        <div className="flex items-center gap-2 text-xs text-zinc-300">
          <Keyboard className="h-4 w-4 text-[#FF4E45]" />
          <span className="font-semibold text-white">Bàn phím tiếng Việt</span>
          <span className="hidden sm:inline text-zinc-500">
            · Hỗ trợ gõ Telex (aa→â, aw→ă, ee→ê, oo→ô, ow→ơ, uw→ư, dd→đ; s/f/r/x/j dấu)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTelexEnabled((v) => !v)}
            className={`tv-focusable rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              telexEnabled
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-white/[0.08] text-zinc-300 hover:bg-white/[0.14]'
            }`}
          >
            Telex: {telexEnabled ? 'Bật' : 'Tắt'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="tv-focusable inline-flex items-center gap-1 rounded-lg bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.16] whitespace-nowrap"
          >
            <X className="h-3.5 w-3.5" />
            <span>Ẩn bàn phím</span>
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {/* Direct Vietnamese diacritic & tone row */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {VIET_VOWEL_ROW.map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => handleDirectChar(ch)}
              className="tv-focusable flex h-10 min-w-[2.6rem] items-center justify-center rounded-lg border border-white/[0.1] bg-[#1D1D25] px-2.5 text-base font-semibold text-amber-200 hover:bg-[#2A2A36] active:scale-95 transition"
            >
              {ch}
            </button>
          ))}

          <span className="mx-1 hidden sm:inline h-6 w-px bg-white/10" aria-hidden="true" />

          {TONE_BUTTONS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => handleTonePress(t.key)}
              title={`Dấu ${t.hint}`}
              className="tv-focusable flex h-10 items-center justify-center gap-1 rounded-lg border border-white/[0.1] bg-[#1A202C] px-2.5 text-xs font-medium text-sky-200 hover:bg-[#243044] active:scale-95 transition whitespace-nowrap"
            >
              <span className="text-sm font-bold leading-none">{t.label}</span>
              <span className="hidden md:inline">{t.hint}</span>
            </button>
          ))}
        </div>

        {/* Main QWERTY + numbers rows */}
        {QWERTY_ROWS.map((row, rowIdx) => (
          <div key={rowIdx} className="flex items-center justify-center gap-1.5">
            {row.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => handleKeyPress(ch)}
                className="tv-focusable flex h-11 min-w-[2.2rem] flex-1 max-w-[3.4rem] items-center justify-center rounded-lg bg-[#1C1C23] text-base font-medium text-zinc-100 hover:bg-[#2A2A34] active:scale-95 transition uppercase"
              >
                {ch}
              </button>
            ))}
          </div>
        ))}

        {/* Action row */}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => onChange('')}
            className="tv-focusable flex h-11 items-center justify-center rounded-lg bg-white/[0.08] px-4 text-xs font-medium text-zinc-200 hover:bg-white/[0.16] whitespace-nowrap"
          >
            Xóa hết
          </button>

          <button
            type="button"
            onClick={() => onChange(value + ' ')}
            className="tv-focusable flex h-11 min-w-[10rem] flex-1 max-w-md items-center justify-center gap-2 rounded-lg bg-[#23232C] px-4 text-sm font-medium text-zinc-100 hover:bg-[#2E2E3A]"
          >
            <Space className="h-4 w-4 text-zinc-400" />
            <span>Dấu cách</span>
          </button>

          <button
            type="button"
            onClick={handleBackspace}
            className="tv-focusable flex h-11 items-center justify-center gap-1.5 rounded-lg bg-white/[0.08] px-4 text-sm font-medium text-zinc-100 hover:bg-white/[0.16] whitespace-nowrap"
          >
            <Delete className="h-4 w-4" />
            <span>Xóa</span>
          </button>

          <button
            type="button"
            onClick={onSubmit}
            className="tv-focusable flex h-11 items-center justify-center gap-1.5 rounded-lg bg-[#E61E2A] px-5 text-sm font-semibold text-white hover:bg-[#CC1823] whitespace-nowrap"
          >
            <CornerDownLeft className="h-4 w-4" />
            <span>Tìm kiếm</span>
          </button>
        </div>
      </div>
    </div>
  );
}
