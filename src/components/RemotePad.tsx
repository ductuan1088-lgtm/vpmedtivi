import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CornerUpLeft,
  VolumeX,
  X,
} from 'lucide-react';

interface RemotePadProps {
  onKeyPress: (key: string) => void;
  onClose: () => void;
}

export function RemotePad({ onKeyPress, onClose }: RemotePadProps) {
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

  return (
    <div
      className="fixed bottom-5 right-5 z-[60] w-60 rounded-2xl border border-white/12 bg-[#121216]/95 p-4 shadow-2xl backdrop-blur-lg"
      role="region"
      aria-label="Điều khiển Tivi ảo"
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-medium text-zinc-300">Điều khiển VPMED-TIVI</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Ẩn điều khiển"
          className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Circular D-pad */}
      <div className="mx-auto mb-3 grid h-36 w-36 grid-cols-3 grid-rows-3 place-items-center rounded-full bg-[#1C1C22] border border-white/[0.06] p-1">
        <div />
        <button
          type="button"
          onClick={() => onKeyPress('ArrowUp')}
          aria-label="Lên"
          className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-200 hover:bg-white/10 active:bg-[#FF6900]/30"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
        <div />
        <button
          type="button"
          onClick={() => onKeyPress('ArrowLeft')}
          aria-label="Trái"
          className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-200 hover:bg-white/10 active:bg-[#FF6900]/30"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onKeyPress('Enter')}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FF6900] text-xs font-semibold text-white hover:bg-[#E55E00] active:scale-95 transition-transform"
        >
          OK
        </button>
        <button
          type="button"
          onClick={() => onKeyPress('ArrowRight')}
          aria-label="Phải"
          className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-200 hover:bg-white/10 active:bg-[#FF6900]/30"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
        <div />
        <button
          type="button"
          onClick={() => onKeyPress('ArrowDown')}
          aria-label="Xuống"
          className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-200 hover:bg-white/10 active:bg-[#FF6900]/30"
        >
          <ArrowDown className="h-4 w-4" />
        </button>
        <div />
      </div>

      {/* Back / CH / Mute */}
      <div className="mb-3 grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => onKeyPress('Escape')}
          className="flex h-9 items-center justify-center gap-1 rounded-lg bg-white/[0.07] text-xs text-zinc-200 hover:bg-white/15"
        >
          <CornerUpLeft className="h-3.5 w-3.5" />
          <span>Back</span>
        </button>
        <button
          type="button"
          onClick={() => onKeyPress('m')}
          aria-label="Tắt tiếng"
          className="flex h-9 items-center justify-center rounded-lg bg-white/[0.07] text-xs text-zinc-200 hover:bg-white/15"
        >
          <VolumeX className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onKeyPress('l')}
          className="flex h-9 items-center justify-center rounded-lg bg-white/[0.07] text-xs text-zinc-200 hover:bg-white/15"
        >
          Kênh
        </button>
      </div>

      <div className="mb-3 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => onKeyPress('PageUp')}
          className="h-9 rounded-lg bg-white/[0.07] text-xs font-medium text-zinc-200 hover:bg-white/15"
        >
          CH −
        </button>
        <button
          type="button"
          onClick={() => onKeyPress('PageDown')}
          className="h-9 rounded-lg bg-white/[0.07] text-xs font-medium text-zinc-200 hover:bg-white/15"
        >
          CH +
        </button>
      </div>

      {/* Numeric Zap Keypad */}
      <div className="grid grid-cols-5 gap-1">
        {digits.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => onKeyPress(d)}
            className="h-8 rounded-md bg-white/[0.05] text-xs font-mono-tabular text-zinc-300 hover:bg-white/15 hover:text-white"
          >
            {d}
          </button>
        ))}
      </div>
    </div>
  );
}
