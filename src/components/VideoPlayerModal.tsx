import Hls from 'hls.js';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Heart,
  List,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getProgramInfo } from '../data/channels';
import { AspectRatioMode, QualityPreference, TvChannel } from '../types/tv';

interface VideoPlayerModalProps {
  channel: TvChannel;
  channels: TvChannel[];
  now: Date;
  isFavorite: boolean;
  aspectRatio: AspectRatioMode;
  qualityPref: QualityPreference;
  volume: number;
  muted: boolean;
  overscanSafe: boolean;
  sleepRemainingSec: number | null;
  onClose: () => void;
  onSelectChannel: (channel: TvChannel) => void;
  onToggleFavorite: (channelId: string) => void;
  onAspectRatioChange: (mode: AspectRatioMode) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onCycleSleepTimer: () => void;
  onUpdateStreamUrl: (channelId: string, newUrl: string) => void;
}

interface QualityLevel {
  index: number;
  label: string;
}

export function VideoPlayerModal({
  channel,
  channels,
  now,
  isFavorite,
  aspectRatio,
  qualityPref,
  volume,
  muted,
  overscanSafe,
  sleepRemainingSec,
  onClose,
  onSelectChannel,
  onToggleFavorite,
  onAspectRatioChange,
  onVolumeChange,
  onToggleMute,
  onCycleSleepTimer,
  onUpdateStreamUrl,
}: VideoPlayerModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const zapTimerRef = useRef<number | null>(null);
  const stallTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const failedUrlsRef = useRef<Set<string>>(new Set());
  const mediaRecoverCountRef = useRef(0);
  const hasPlayedCurrentRef = useRef(false);
  const discoveredAttemptedRef = useRef(false);

  const baseUrls = useMemo(() => {
    const list = [channel.streamUrl, ...(channel.backupUrls ?? [])];
    return Array.from(new Set(list.filter(Boolean)));
  }, [channel.streamUrl, channel.backupUrls]);

  const [extraUrls, setExtraUrls] = useState<string[]>([]);
  const [streamIndex, setStreamIndex] = useState(0);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [isProbing, setIsProbing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [switchNotice, setSwitchNotice] = useState<string | null>(null);
  const [showOsd, setShowOsd] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [levels, setLevels] = useState<QualityLevel[]>([]);
  const [activeLevel, setActiveLevel] = useState<number>(-1);
  const [zapDigits, setZapDigits] = useState('');
  const [editingUrl, setEditingUrl] = useState(false);
  const [urlDraft, setUrlDraft] = useState(channel.streamUrl);

  const allUrls = useMemo(() => {
    return Array.from(new Set([...baseUrls, ...extraUrls].filter(Boolean)));
  }, [baseUrls, extraUrls]);

  const allUrlsRef = useRef(allUrls);
  allUrlsRef.current = allUrls;
  const streamIndexRef = useRef(streamIndex);
  streamIndexRef.current = streamIndex;

  const activeUrl = allUrls[streamIndex] ?? channel.streamUrl;
  const program = useMemo(() => getProgramInfo(channel, now), [channel, now]);

  const showSwitchNotice = useCallback((msg: string, durationMs = 3000) => {
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    setSwitchNotice(msg);
    noticeTimerRef.current = window.setTimeout(() => {
      setSwitchNotice(null);
      noticeTimerRef.current = null;
    }, durationMs);
  }, []);

  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current) {
      window.clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  const formatSourceHost = useCallback((url: string) => {
    const low = url.toLowerCase();
    if (low.includes('vtvdigital.vn')) return 'VTVDigital Live';
    if (low.includes('truyenhinhso.vn')) return 'Truyền hình số';
    if (low.includes('freem3u.xyz')) return 'TV360 Live';
    if (low.includes('dethich.pw')) return 'VieON Proxy';
    if (low.includes('fptplay')) return 'FPT Play CDN';
    if (low.includes('sctvonline')) return 'SCTV Online';
    if (low.includes('akamaized')) return 'Akamai Live';
    if (low.includes('france24')) return 'France 24';
    if (low.includes('mux.dev')) return 'Mux Demo';
    return 'Nguồn HLS';
  }, []);

  const probeBestStream = useCallback(
    async (
      urlsToCheck: string[],
      channelName: string,
      signal: AbortSignal
    ): Promise<{ bestUrl: string; index: number; discovered: boolean } | null> => {
      try {
        const res = await fetch('/api/hls/select', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ urls: urlsToCheck, channelName }),
          signal,
        });
        if (!res.ok) return null;
        return (await res.json()) as {
          bestUrl: string;
          index: number;
          discovered: boolean;
        };
      } catch {
        return null;
      }
    },
    []
  );

  // When switching channels or editing URL, reset failure state and auto-pick a live stream
  useEffect(() => {
    failedUrlsRef.current = new Set();
    discoveredAttemptedRef.current = false;
    mediaRecoverCountRef.current = 0;
    hasPlayedCurrentRef.current = false;
    setExtraUrls([]);
    setErrorMsg(null);
    setSwitchNotice(null);
    setUrlDraft(channel.streamUrl);
    setEditingUrl(false);

    const shouldPreProbe =
      baseUrls.length > 1 || channel.category === 'vtv' || /\bvtv\s*\d/i.test(channel.name);

    if (!shouldPreProbe) {
      setStreamIndex(0);
      setIsProbing(false);
      return;
    }

    const controller = new AbortController();
    setIsProbing(true);
    setIsLoading(true);

    probeBestStream(baseUrls, channel.name, controller.signal).then((picked) => {
      if (controller.signal.aborted) return;
      if (picked) {
        if (picked.discovered && picked.bestUrl) {
          setExtraUrls([picked.bestUrl]);
          setStreamIndex(baseUrls.length);
          discoveredAttemptedRef.current = true;
          showSwitchNotice(
            `Tự động chuyển sang luồng dự phòng có dữ liệu: ${formatSourceHost(picked.bestUrl)}`
          );
        } else if (picked.index >= 0) {
          setStreamIndex(picked.index);
          if (picked.index > 0) {
            showSwitchNotice(
              `Luồng chính tạm gián đoạn — tự động chọn ${formatSourceHost(picked.bestUrl)} (${picked.index + 1}/${baseUrls.length})`
            );
          }
        } else {
          setStreamIndex(0);
        }
      } else {
        setStreamIndex(0);
      }
      setIsProbing(false);
    });

    return () => {
      controller.abort();
    };
  }, [
    channel.id,
    channel.name,
    channel.category,
    channel.streamUrl,
    baseUrls,
    probeBestStream,
    showSwitchNotice,
    formatSourceHost,
  ]);

  const failoverToNextWorkingStream = useCallback(
    async (failedUrl: string, reason: string) => {
      clearStallTimer();
      failedUrlsRef.current.add(failedUrl);
      const list = allUrlsRef.current;

      // 1. Try next untried URL already in this channel's list
      const nextIdx = list.findIndex((u) => !failedUrlsRef.current.has(u));
      if (nextIdx >= 0) {
        const nextUrl = list[nextIdx];
        showSwitchNotice(
          `${reason} — tự động chuyển sang ${formatSourceHost(nextUrl)} (${nextIdx + 1}/${list.length})`
        );
        setErrorMsg(null);
        setIsLoading(true);
        setStreamIndex(nextIdx);
        setReloadNonce((n) => n + 1);
        return;
      }

      // 2. For VTV channels, query server-side community discovery before giving up
      if (
        !discoveredAttemptedRef.current &&
        (channel.category === 'vtv' || /\bvtv\s*\d/i.test(channel.name))
      ) {
        discoveredAttemptedRef.current = true;
        setIsProbing(true);
        setIsLoading(true);
        showSwitchNotice('Đang dò nguồn VTV khác có dữ liệu...');
        const controller = new AbortController();
        const picked = await probeBestStream(list, channel.name, controller.signal);
        setIsProbing(false);
        if (picked && picked.bestUrl && !failedUrlsRef.current.has(picked.bestUrl)) {
          setExtraUrls((prev) =>
            prev.includes(picked.bestUrl) ? prev : [...prev, picked.bestUrl]
          );
          const targetIdx = list.indexOf(picked.bestUrl);
          setStreamIndex(targetIdx >= 0 ? targetIdx : list.length);
          setErrorMsg(null);
          setReloadNonce((n) => n + 1);
          showSwitchNotice(
            `Đã tìm thấy luồng hoạt động: ${formatSourceHost(picked.bestUrl)}`
          );
          return;
        }
      }

      setIsLoading(false);
      setErrorMsg(
        'Đã tự động thử tất cả luồng dự phòng nhưng hiện chưa có dữ liệu video hoạt động.'
      );
    },
    [
      clearStallTimer,
      channel.category,
      channel.name,
      formatSourceHost,
      probeBestStream,
      showSwitchNotice,
    ]
  );

  useEffect(() => {
    return () => {
      clearStallTimer();
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, [clearStallTimer]);

  const resetOsdTimer = useCallback(() => {
    setShowOsd(true);
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    if (!drawerOpen && !errorMsg && !editingUrl) {
      hideTimerRef.current = window.setTimeout(() => {
        setShowOsd(false);
      }, 4500);
    }
  }, [drawerOpen, errorMsg, editingUrl]);

  useEffect(() => {
    resetOsdTimer();
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, [resetOsdTimer]);

  const switchRelativeChannel = useCallback(
    (delta: number) => {
      if (channels.length === 0) return;
      const idx = channels.findIndex((c) => c.id === channel.id);
      const nextIdx = (idx + delta + channels.length) % channels.length;
      onSelectChannel(channels[nextIdx]);
      resetOsdTimer();
    },
    [channel.id, channels, onSelectChannel, resetOsdTimer]
  );

  // Initialize HLS / native playback (waits briefly if pre-probing best live stream)
  useEffect(() => {
    if (isProbing) return;
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    hasPlayedCurrentRef.current = false;
    mediaRecoverCountRef.current = 0;
    clearStallTimer();
    setIsLoading(true);
    setErrorMsg(null);
    setLevels([]);
    setActiveLevel(-1);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const isRemoteHttp = /^https?:\/\//i.test(activeUrl);
    const playbackUrl = isRemoteHttp
      ? `/api/hls?url=${encodeURIComponent(activeUrl)}`
      : activeUrl;
    const isHls =
      activeUrl.toLowerCase().includes('.m3u8') ||
      activeUrl.toLowerCase().includes('play.m3u8');

    // Watchdog: if no video frame plays within 10s, automatically switch to next stream with data
    stallTimerRef.current = window.setTimeout(() => {
      if (cancelled || hasPlayedCurrentRef.current) return;
      if (video.readyState < 2) {
        void failoverToNextWorkingStream(activeUrl, 'Luồng phản hồi chậm/không có dữ liệu');
      }
    }, 10000);

    const startPlay = () => {
      const p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (!cancelled) setIsLoading(false);
        });
      }
    };

    if (isHls && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        backBufferLength: 60,
        manifestLoadingTimeOut: 10000,
        manifestLoadingMaxRetry: 1,
        levelLoadingTimeOut: 10000,
        levelLoadingMaxRetry: 1,
        fragLoadingTimeOut: 12000,
        fragLoadingMaxRetry: 2,
      });
      hlsRef.current = hls;

      hls.loadSource(playbackUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        if (cancelled) return;
        const parsedLevels: QualityLevel[] = data.levels
          .map((lvl, idx) => ({
            index: idx,
            label: lvl.height ? `${lvl.height}p` : `Mức ${idx + 1}`,
          }))
          .filter((lvl, idx, arr) => arr.findIndex((x) => x.label === lvl.label) === idx)
          .sort((a, b) => parseInt(b.label, 10) - parseInt(a.label, 10));

        setLevels(parsedLevels);

        if (qualityPref !== 'auto') {
          const target = Number(qualityPref);
          const matchIdx = data.levels.findIndex((lvl) => lvl.height <= target && lvl.height > 0);
          if (matchIdx >= 0) {
            hls.currentLevel = matchIdx;
            setActiveLevel(matchIdx);
          }
        }
        startPlay();
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (cancelled || !data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          void failoverToNextWorkingStream(activeUrl, 'Mất kết nối luồng');
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          if (mediaRecoverCountRef.current < 1) {
            mediaRecoverCountRef.current += 1;
            hls.recoverMediaError();
          } else {
            void failoverToNextWorkingStream(activeUrl, 'Lỗi giải mã video');
          }
        } else {
          void failoverToNextWorkingStream(activeUrl, 'Luồng video gián đoạn');
        }
      });
    } else {
      video.src = playbackUrl;
      video.load();
      startPlay();
    }

    return () => {
      cancelled = true;
      clearStallTimer();
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [
    isProbing,
    activeUrl,
    reloadNonce,
    qualityPref,
    clearStallTimer,
    failoverToNextWorkingStream,
  ]);

  // Sync volume & mute
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume;
    video.muted = muted;
  }, [volume, muted]);

  // Fullscreen listener
  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked by iframe policy
    }
  }, []);

  const togglePlayPause = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
    resetOsdTimer();
  }, [resetOsdTimer]);

  const handleSelectQuality = (lvlIndex: number) => {
    if (hlsRef.current) {
      hlsRef.current.currentLevel = lvlIndex;
    }
    setActiveLevel(lvlIndex);
    resetOsdTimer();
  };

  const cycleAspectRatio = () => {
    const order: AspectRatioMode[] = ['auto', '16:9', '4:3', 'cover'];
    const idx = order.indexOf(aspectRatio);
    onAspectRatioChange(order[(idx + 1) % order.length]);
    resetOsdTimer();
  };

  // Android TV Remote / D-Pad Keyboard Mapping inside Player
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editingUrl) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setEditingUrl(false);
        }
        return;
      }

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        const nextDigits = (zapDigits + e.key).slice(-3);
        setZapDigits(nextDigits);
        if (zapTimerRef.current) window.clearTimeout(zapTimerRef.current);
        zapTimerRef.current = window.setTimeout(() => {
          const targetNum = parseInt(nextDigits, 10);
          const matched = channels.find((c) => c.number === targetNum);
          if (matched) onSelectChannel(matched);
          setZapDigits('');
        }, 1100);
        resetOsdTimer();
        return;
      }

      switch (e.key) {
        case 'Escape':
        case 'Backspace':
          e.preventDefault();
          if (drawerOpen) {
            setDrawerOpen(false);
          } else {
            onClose();
          }
          break;
        case 'ArrowUp':
        case 'PageUp':
        case ']':
          e.preventDefault();
          if (!drawerOpen) switchRelativeChannel(-1);
          break;
        case 'ArrowDown':
        case 'PageDown':
        case '[':
          e.preventDefault();
          if (!drawerOpen) switchRelativeChannel(1);
          break;
        case 'ArrowLeft':
        case 'l':
        case 'L':
          e.preventDefault();
          setDrawerOpen(true);
          setShowOsd(true);
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (drawerOpen) {
            setDrawerOpen(false);
          } else {
            resetOsdTimer();
          }
          break;
        case 'Enter':
        case ' ':
          if (!showOsd && !drawerOpen) {
            e.preventDefault();
            resetOsdTimer();
          }
          break;
        case 'i':
        case 'I':
          e.preventDefault();
          setShowOsd((prev) => !prev);
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          onToggleMute();
          resetOsdTimer();
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          toggleFullscreen();
          break;
        case 'h':
        case 'H':
          e.preventDefault();
          onToggleFavorite(channel.id);
          resetOsdTimer();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [
    editingUrl,
    drawerOpen,
    showOsd,
    zapDigits,
    channels,
    channel.id,
    onClose,
    onSelectChannel,
    onToggleMute,
    onToggleFavorite,
    resetOsdTimer,
    switchRelativeChannel,
    toggleFullscreen,
  ]);

  const videoClass =
    aspectRatio === '16:9'
      ? 'w-full h-full object-fill aspect-video'
      : aspectRatio === '4:3'
      ? 'h-full aspect-[4/3] object-fill'
      : aspectRatio === 'cover'
      ? 'w-full h-full object-cover'
      : 'w-full h-full object-contain';

  const aspectLabel =
    aspectRatio === 'auto'
      ? 'Tự động'
      : aspectRatio === '16:9'
      ? '16:9'
      : aspectRatio === '4:3'
      ? '4:3'
      : 'Phóng đầy';

  const formatSleep = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={resetOsdTimer}
      onClick={() => {
        if (!drawerOpen && !errorMsg && !editingUrl) resetOsdTimer();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black text-white overflow-hidden"
    >
      {/* Video Element */}
      <video
        ref={videoRef}
        playsInline
        autoPlay
        onWaiting={() => setIsLoading(true)}
        onPlaying={() => {
          hasPlayedCurrentRef.current = true;
          clearStallTimer();
          setIsLoading(false);
          setIsPlaying(true);
          setErrorMsg(null);
        }}
        onPause={() => setIsPlaying(false)}
        onCanPlay={() => {
          hasPlayedCurrentRef.current = true;
          clearStallTimer();
          setIsLoading(false);
        }}
        onError={() => {
          if (!hlsRef.current && !isProbing) {
            void failoverToNextWorkingStream(activeUrl, 'Không phát được địa chỉ này');
          }
        }}
        className={videoClass}
      />

      {/* Loading Indicator */}
      {(isLoading || isProbing) && !errorMsg && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/50 backdrop-blur-[2px]">
          <div
            className="h-10 w-10 rounded-full border-2 border-white/20 animate-spin"
            style={{ borderTopColor: channel.accentColor }}
          />
          <p className="mt-4 text-sm font-medium text-zinc-200">
            {isProbing
              ? `Đang dò luồng có dữ liệu cho ${channel.name}...`
              : `Đang kết nối ${channel.name}`}
          </p>
          <p className="mt-1 text-xs font-mono-tabular text-zinc-400">
            Kênh {String(channel.number).padStart(2, '0')} · {formatSourceHost(activeUrl)} ({streamIndex + 1}/{allUrls.length})
          </p>
        </div>
      )}

      {/* Auto-failover Notice Toast */}
      {switchNotice && !errorMsg && (
        <div className="pointer-events-none absolute bottom-24 left-1/2 z-30 -translate-x-1/2 rounded-xl border border-white/15 bg-black/90 px-5 py-2.5 text-sm font-medium text-white shadow-xl backdrop-blur-md">
          {switchNotice}
        </div>
      )}

      {/* Numeric Direct Channel Zap OSD */}
      {zapDigits && (
        <div className="pointer-events-none absolute top-10 right-10 rounded-xl bg-black/85 border border-[#FF6900]/70 px-6 py-4 backdrop-blur-md">
          <div className="text-xs text-zinc-400">Chuyển kênh</div>
          <div className="mt-0.5 text-4xl font-mono-tabular font-semibold tracking-wider text-[#FF6900]">
            {zapDigits}
          </div>
        </div>
      )}

      {/* Smart Diagnostic Error Screen */}
      {errorMsg && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#09090B]/92 p-6 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-2xl border border-white/10 bg-[#141418] p-7">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FF6900]/15 text-[#FF8533]">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg font-semibold text-white">
                  Chưa tải được tín hiệu {channel.name}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                  {errorMsg}
                </p>
              </div>
            </div>

            {editingUrl ? (
              <form
                className="mt-5 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (urlDraft.trim()) {
                    onUpdateStreamUrl(channel.id, urlDraft.trim());
                    setEditingUrl(false);
                    setReloadNonce((n) => n + 1);
                  }
                }}
              >
                <label className="block text-xs text-zinc-400">
                  Địa chỉ luồng phát mới (.m3u8 hoặc .mp4)
                </label>
                <input
                  type="url"
                  required
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  placeholder="https://example.com/live/channel.m3u8"
                  className="w-full rounded-lg border border-white/15 bg-[#0C0C0F] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6900] focus:outline-none"
                />
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="submit"
                    className="tv-focusable rounded-lg bg-[#FF6900] px-4 py-2 text-sm font-medium text-white hover:bg-[#E55E00]"
                  >
                    Lưu và phát lại
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingUrl(false)}
                    className="tv-focusable rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-white/15"
                  >
                    Hủy
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    failedUrlsRef.current = new Set();
                    discoveredAttemptedRef.current = false;
                    setErrorMsg(null);
                    setIsProbing(true);
                    setIsLoading(true);
                    const controller = new AbortController();
                    void probeBestStream(allUrlsRef.current, channel.name, controller.signal).then(
                      (picked) => {
                        if (picked) {
                          if (picked.discovered && picked.bestUrl) {
                            setExtraUrls((prev) =>
                              prev.includes(picked.bestUrl) ? prev : [...prev, picked.bestUrl]
                            );
                            const existingIdx = allUrlsRef.current.indexOf(picked.bestUrl);
                            setStreamIndex(
                              existingIdx >= 0 ? existingIdx : allUrlsRef.current.length
                            );
                          } else if (picked.index >= 0) {
                            setStreamIndex(picked.index);
                          }
                        } else {
                          setStreamIndex(0);
                        }
                        setIsProbing(false);
                        setReloadNonce((n) => n + 1);
                      }
                    );
                  }}
                  className="tv-focusable inline-flex items-center gap-2 rounded-lg bg-[#FF6900] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#E55E00]"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Dò lại luồng có dữ liệu</span>
                </button>

                {allUrls.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = (streamIndex + 1) % allUrls.length;
                      setStreamIndex(next);
                      setErrorMsg(null);
                      setReloadNonce((n) => n + 1);
                    }}
                    className="tv-focusable inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/15"
                  >
                    <Repeat className="h-4 w-4" />
                    <span>
                      Đổi sang {formatSourceHost(allUrls[(streamIndex + 1) % allUrls.length])} ({((streamIndex + 1) % allUrls.length) + 1}/{allUrls.length})
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => switchRelativeChannel(1)}
                  className="tv-focusable inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2.5 text-sm font-medium text-zinc-100 hover:bg-white/15"
                >
                  <SkipForward className="h-4 w-4" />
                  <span>Kênh tiếp theo</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditingUrl(true)}
                  className="tv-focusable rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:text-white hover:border-white/30"
                >
                  Sửa link luồng
                </button>
              </div>
            )}

            <p className="mt-5 border-t border-white/[0.08] pt-4 text-xs text-zinc-500">
              Mẹo cho Tivi Xiaomi nội địa: Luồng HTTP/HLS bị chặn CORS trên trình duyệt máy tính thường sẽ chạy bình thường trên Android TV WebView hoặc qua danh sách M3U cùng nhà mạng.
            </p>
          </div>
        </div>
      )}

      {/* Top OSD Bar */}
      <div
        className={`pointer-events-auto absolute inset-x-0 top-0 transition-opacity duration-200 ${
          showOsd || drawerOpen || errorMsg ? 'opacity-100' : 'opacity-0 pointer-events-none'
        } ${overscanSafe ? 'p-8' : 'px-6 py-5'} bg-gradient-to-b from-black/85 via-black/45 to-transparent`}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="tv-focusable inline-flex h-11 items-center gap-2 rounded-lg bg-black/50 px-3.5 text-sm font-medium text-white hover:bg-white/15 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="whitespace-nowrap">Quay lại</span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <span
                  className="font-mono-tabular font-semibold"
                  style={{ color: channel.accentColor }}
                >
                  {String(channel.number).padStart(2, '0')}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{channel.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{formatSourceHost(activeUrl)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{channel.quality}</span>
              </div>
              <h1 className="truncate text-xl font-semibold tracking-tight text-white">
                {channel.category === 'vtv' ? (
                  <span className="inline-flex items-baseline gap-1.5">
                    <span className="font-extrabold tracking-tighter">
                      <span style={{ color: '#E61E2A' }}>V</span>
                      <span style={{ color: '#00A651' }}>T</span>
                      <span style={{ color: '#0072CE' }}>V</span>
                    </span>
                    <span style={{ color: channel.accentColor }}>
                      {channel.name.replace(/^VTV\s*/i, '')}
                    </span>
                  </span>
                ) : (
                  channel.name
                )}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {sleepRemainingSec !== null && (
              <div className="flex items-center gap-1.5 text-xs font-mono-tabular text-[#FF8533]">
                <Moon className="h-3.5 w-3.5" />
                <span>Tắt sau {formatSleep(sleepRemainingSec)}</span>
              </div>
            )}
            <div className="text-sm font-mono-tabular text-zinc-200">
              {now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom OSD Controls */}
      <div
        className={`pointer-events-auto absolute inset-x-0 bottom-0 transition-opacity duration-200 ${
          showOsd && !errorMsg ? 'opacity-100' : 'opacity-0 pointer-events-none'
        } ${overscanSafe ? 'p-8' : 'px-6 pb-6 pt-16'} bg-gradient-to-t from-black/95 via-black/70 to-transparent`}
      >
        {/* Program Info & Progress */}
        <div className="mb-4 flex flex-col gap-1.5 md:flex-row md:items-end md:justify-between">
          <div className="min-w-0">
            <p className="text-base font-medium text-white truncate">
              {program.current.title}
            </p>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-400">
              <span className="font-mono-tabular">{program.timeRange}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">Tiếp theo: {program.next.title}</span>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-3 text-xs text-zinc-400 shrink-0">
            <span>↑↓ Đổi kênh</span>
            <span aria-hidden="true">·</span>
            <span>← Danh sách</span>
            <span aria-hidden="true">·</span>
            <span>0–9 Chọn số</span>
          </div>
        </div>

        <div className="mb-4 h-1 w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full"
            style={{
              width: `${program.progressPercent}%`,
              backgroundColor: channel.accentColor,
            }}
          />
        </div>

        {/* Interactive Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={togglePlayPause}
              aria-label={isPlaying ? 'Tạm dừng' : 'Phát tiếp'}
              className="tv-focusable inline-flex h-11 w-11 items-center justify-center rounded-lg bg-[#FF6900] text-white hover:bg-[#E55E00]"
            >
              {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            </button>

            <button
              type="button"
              onClick={() => switchRelativeChannel(-1)}
              aria-label="Kênh trước"
              className="tv-focusable inline-flex h-11 items-center gap-1 rounded-lg bg-white/10 px-3 text-sm text-white hover:bg-white/20"
            >
              <ChevronUp className="h-4 w-4" />
              <span className="hidden sm:inline whitespace-nowrap">CH-</span>
            </button>

            <button
              type="button"
              onClick={() => switchRelativeChannel(1)}
              aria-label="Kênh sau"
              className="tv-focusable inline-flex h-11 items-center gap-1 rounded-lg bg-white/10 px-3 text-sm text-white hover:bg-white/20"
            >
              <ChevronDown className="h-4 w-4" />
              <span className="hidden sm:inline whitespace-nowrap">CH+</span>
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              className="tv-focusable inline-flex h-11 items-center gap-2 rounded-lg bg-white/10 px-3.5 text-sm font-medium text-white hover:bg-white/20"
            >
              <List className="h-4 w-4" />
              <span className="whitespace-nowrap">Danh sách kênh</span>
            </button>

            <div className="hidden md:flex items-center gap-2 ml-2">
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Bật tiếng' : 'Tắt tiếng'}
                className="tv-focusable flex h-10 w-10 items-center justify-center rounded-lg text-zinc-200 hover:bg-white/10"
              >
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                aria-label="Âm lượng"
                className="h-1 w-24 accent-[#FF6900] cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {levels.length > 0 && (
              <select
                value={activeLevel}
                onChange={(e) => handleSelectQuality(Number(e.target.value))}
                aria-label="Chất lượng hình ảnh"
                className="tv-focusable h-11 rounded-lg bg-white/10 px-3 text-sm text-white focus:outline-none cursor-pointer"
              >
                <option value={-1} className="bg-[#141418]">
                  Tự động
                </option>
                {levels.map((lvl) => (
                  <option key={lvl.index} value={lvl.index} className="bg-[#141418]">
                    {lvl.label}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={cycleAspectRatio}
              className="tv-focusable inline-flex h-11 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-sm font-medium text-white hover:bg-white/20 whitespace-nowrap"
            >
              {aspectLabel}
            </button>

            <button
              type="button"
              onClick={onCycleSleepTimer}
              title="Hẹn giờ tắt tivi"
              className={`tv-focusable inline-flex h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                sleepRemainingSec !== null
                  ? 'bg-[#FF6900]/25 text-[#FF9B54]'
                  : 'bg-white/10 text-zinc-200 hover:bg-white/20'
              }`}
            >
              <Moon className="h-4 w-4" />
              <span className="hidden lg:inline">
                {sleepRemainingSec !== null ? formatSleep(sleepRemainingSec) : 'Hẹn giờ'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(channel.id)}
              aria-label="Yêu thích"
              className={`tv-focusable inline-flex h-11 w-11 items-center justify-center rounded-lg ${
                isFavorite
                  ? 'bg-[#FF6900]/20 text-[#FF6900]'
                  : 'bg-white/10 text-zinc-200 hover:bg-white/20'
              }`}
            >
              <Heart className="h-4 w-4" fill={isFavorite ? 'currentColor' : 'none'} />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
              className="tv-focusable inline-flex h-11 w-11 items-center justify-center rounded-lg bg-white/10 text-zinc-200 hover:bg-white/20"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Quick Channel Switcher Drawer (Left Side) */}
      {drawerOpen && (
        <aside className="absolute inset-y-0 left-0 z-30 flex w-80 max-w-[85vw] flex-col border-r border-white/10 bg-[#0E0E12]/95 backdrop-blur-lg">
          <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-white">Danh sách kênh</h2>
              <p className="text-xs text-zinc-400 font-mono-tabular">
                {channels.length} kênh đang sẵn sàng
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Đóng danh sách"
              className="tv-focusable flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto no-scrollbar p-2.5 space-y-1">
            {channels.map((ch) => {
              const selected = ch.id === channel.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    onSelectChannel(ch);
                    setDrawerOpen(false);
                  }}
                  className={`tv-focusable flex w-full items-center gap-3 rounded-lg px-3.5 py-3 text-left transition-colors ${
                    selected
                      ? 'bg-[#FF6900]/20 text-white'
                      : 'text-zinc-300 hover:bg-white/[0.07] hover:text-white'
                  }`}
                >
                  <span
                    className={`w-7 font-mono-tabular text-sm font-semibold shrink-0 ${
                      selected ? 'text-[#FF8533]' : 'text-zinc-500'
                    }`}
                  >
                    {String(ch.number).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{ch.name}</div>
                    <div className="truncate text-xs text-zinc-500">
                      {ch.categoryLabel} · {ch.quality}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>
      )}
    </div>
  );
}
