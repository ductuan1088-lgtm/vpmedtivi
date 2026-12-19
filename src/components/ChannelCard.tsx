import { Heart, Play } from 'lucide-react';
import { useState } from 'react';
import { getProgramInfo } from '../data/channels';
import { TvChannel } from '../types/tv';

interface ChannelCardProps {
  channel: TvChannel;
  now: Date;
  isFavorite: boolean;
  isActive: boolean;
  isFocused: boolean;
  onSelect: (channel: TvChannel) => void;
  onToggleFavorite: (channelId: string) => void;
  onFocusIndex?: () => void;
}

export function ChannelCard({
  channel,
  now,
  isFavorite,
  isActive,
  isFocused,
  onSelect,
  onToggleFavorite,
  onFocusIndex,
}: ChannelCardProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const program = getProgramInfo(channel, now);

  const isVtv = channel.category === 'vtv';
  const vtvDigit = channel.shortCode.replace(/^VTV/i, '');

  return (
    <div
      role="button"
      tabIndex={0}
      data-tv-focused={isFocused ? 'true' : undefined}
      onFocus={onFocusIndex}
      onClick={() => onSelect(channel)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(channel);
        }
      }}
      style={
        isActive
          ? { borderColor: channel.accentColor }
          : undefined
      }
      className={`tv-focusable group relative flex flex-col overflow-hidden rounded-xl bg-[#141418] text-left cursor-pointer border transition-colors ${
        isActive
          ? 'border-2'
          : 'border-white/[0.07] hover:border-white/[0.22]'
      }`}
    >
      {/* 16:9 Broadcast Thumbnail Frame */}
      <div className="relative aspect-video w-full overflow-hidden bg-[#1D1D23]">
        {!imgFailed ? (
          <img
            src={channel.backdropUrl}
            alt={channel.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover opacity-75 transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div
            className="h-full w-full"
            style={{
              background: `linear-gradient(135deg, ${channel.accentColor}55 0%, #141418 75%)`,
            }}
          />
        )}

        {/* Channel-color broadcast tint + measured dark contrast scrim */}
        <div
          className="absolute inset-0 opacity-45"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${channel.accentColor}66 0%, transparent 68%)`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0C0C0F] via-[#0C0C0F]/40 to-black/30" />

        {/* Channel Emblem / Authentic VTV Tricolor Logo */}
        <div className="absolute inset-0 flex items-center justify-center p-4">
          {channel.logoUrl && !logoFailed ? (
            <img
              src={channel.logoUrl}
              alt={channel.shortCode}
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="max-h-12 max-w-[120px] object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)]"
            />
          ) : isVtv ? (
            <div className="flex items-center gap-2 select-none drop-shadow-[0_3px_14px_rgba(0,0,0,0.9)]">
              <div
                className="flex items-center rounded-md bg-black/45 px-2.5 py-1 backdrop-blur-[2px]"
                style={{ boxShadow: `0 0 0 1px ${channel.accentColor}55` }}
              >
                <span className="text-[28px] font-extrabold leading-none tracking-tighter">
                  <span style={{ color: '#E61E2A' }}>V</span>
                  <span style={{ color: '#00A651' }}>T</span>
                  <span style={{ color: '#0072CE' }}>V</span>
                </span>
                <span
                  className="ml-1.5 text-[28px] font-extrabold leading-none tracking-tight font-mono-tabular"
                  style={{ color: channel.accentColor }}
                >
                  {vtvDigit}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <span
                className="text-2xl font-bold tracking-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]"
                style={{ color: '#FFFFFF', textShadow: `0 0 24px ${channel.accentColor}99` }}
              >
                {channel.shortCode}
              </span>
              <span
                className="mt-1 h-0.5 w-10 rounded-full"
                style={{ backgroundColor: channel.accentColor }}
              />
            </div>
          )}
        </div>

        {/* Top-left channel number (clean unboxed monospace) */}
        <div className="absolute top-2.5 left-3 flex items-center gap-1.5 text-xs font-mono-tabular font-medium text-white/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
          <span>{String(channel.number).padStart(2, '0')}</span>
          {isActive && (
            <>
              <span aria-hidden="true" className="text-white/45">
                ·
              </span>
              <span className="font-sans font-semibold" style={{ color: channel.accentColor }}>
                Đang phát
              </span>
            </>
          )}
        </div>

        {/* Top-right favorite action */}
        <button
          type="button"
          aria-label={isFavorite ? `Bỏ thích ${channel.name}` : `Thêm ${channel.name} vào yêu thích`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(channel.id);
          }}
          className={`absolute top-2 right-2 flex h-9 w-9 items-center justify-center rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#FF6900] ${
            isFavorite
              ? 'text-[#FF6900] bg-black/55'
              : 'text-white/70 bg-black/40 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-white'
          }`}
        >
          <Heart className="h-4 w-4" fill={isFavorite ? 'currentColor' : 'none'} />
        </button>

        {/* Bottom play hover hint + channel-colored live progress bar */}
        <div className="absolute inset-x-0 bottom-0">
          <div className="flex items-center justify-between px-3 pb-2 text-[12px] text-zinc-200/90">
            <span className="font-mono-tabular text-zinc-200">{channel.quality}</span>
            <Play className="h-3.5 w-3.5 text-white/85 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
          </div>
          <div className="h-[3px] w-full bg-white/15">
            <div
              className="h-full transition-[width] duration-300"
              style={{
                width: `${program.progressPercent}%`,
                backgroundColor: channel.accentColor,
              }}
            />
          </div>
        </div>
      </div>

      {/* Card Footer — Clean unboxed metadata */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h3 className="text-[15px] font-semibold leading-snug text-zinc-100 truncate">
            {channel.name}
          </h3>
          <p className="mt-1 text-[13px] text-zinc-400 truncate">
            {program.current.title}
          </p>
        </div>

        <div className="mt-3 flex items-center gap-2 text-[12px] text-zinc-500">
          <span className="truncate">{channel.categoryLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular shrink-0">{program.timeRange}</span>
        </div>
      </div>
    </div>
  );
}
