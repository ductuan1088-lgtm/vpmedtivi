import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  List,
  Moon,
  Repeat,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { YouTubeVideo } from '../types/tv';

interface YouTubePlayerModalProps {
  video: YouTubeVideo;
  queue: YouTubeVideo[];
  loopPlaylistId?: string | null;
  now: Date;
  sleepRemainingSec: number | null;
  onClose: () => void;
  onSelectVideo: (video: YouTubeVideo) => void;
  onCycleSleepTimer: () => void;
}

interface YTPlayerInstance {
  loadVideoById: (videoId: string) => void;
  playVideo: () => void;
  destroy: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  getVideoData?: () => { video_id?: string };
}

interface YTApiNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      width?: string;
      height?: string;
      videoId: string;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
  };
}

declare global {
  interface Window {
    YT?: YTApiNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTApiNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTApiNamespace> {
  if (typeof window !== 'undefined' && window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTApiNamespace>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    const prevCallback = window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = () => {
      prevCallback?.();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        reject(new Error('YouTube API unavailable'));
      }
    };

    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('Failed to load YouTube IFrame API'));
      };
      document.head.appendChild(script);
    }

    // Fallback poll in case callback already fired before assignment
    const poll = window.setInterval(() => {
      if (window.YT?.Player) {
        window.clearInterval(poll);
        resolve(window.YT);
      }
    }, 200);
    window.setTimeout(() => window.clearInterval(poll), 12000);
  });

  return ytApiPromise;
}

export function YouTubePlayerModal({
  video,
  queue,
  now,
  sleepRemainingSec,
  onClose,
  onSelectVideo,
  onCycleSleepTimer,
}: YouTubePlayerModalProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const loadedVideoIdRef = useRef<string | null>(null);
  const hasPlayedCurrentRef = useRef(false);
  const lastAdvancedFromRef = useRef<string | null>(null);
  const skipTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(true);
  const [skipNotice, setSkipNotice] = useState<string | null>(null);
  const [apiFailed, setApiFailed] = useState(false);
  const [isReady, setIsReady] = useState(false);

  // Keep fresh refs for callbacks inside YouTube Player events
  const videoRef = useRef(video);
  const queueRef = useRef(queue);
  const autoAdvanceRef = useRef(autoAdvance);
  const onSelectVideoRef = useRef(onSelectVideo);

  videoRef.current = video;
  queueRef.current = queue;
  autoAdvanceRef.current = autoAdvance;
  onSelectVideoRef.current = onSelectVideo;

  const currentIdx = queue.findIndex((v) => v.id === video.id);

  const clearSkipTimer = () => {
    if (skipTimerRef.current !== null) {
      window.clearTimeout(skipTimerRef.current);
      skipTimerRef.current = null;
    }
  };

  const showNotice = useCallback((message: string, durationMs = 2600) => {
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    setSkipNotice(message);
    noticeTimerRef.current = window.setTimeout(() => {
      setSkipNotice(null);
      noticeTimerRef.current = null;
    }, durationMs);
  }, []);

  const stepVideo = useCallback(
    (delta: number, reason?: string) => {
      const q = queueRef.current;
      if (q.length === 0) return;
      if (q.length === 1) {
        // Loop single video cleanly
        lastAdvancedFromRef.current = null;
        hasPlayedCurrentRef.current = false;
        loadedVideoIdRef.current = q[0].id;
        playerRef.current?.loadVideoById(q[0].id);
        playerRef.current?.playVideo();
        return;
      }
      const idx = q.findIndex((v) => v.id === videoRef.current.id);
      const base = idx >= 0 ? idx : 0;
      const nextIdx = (base + delta + q.length) % q.length;
      const nextVideo = q[nextIdx];

      if (reason) {
        showNotice(reason);
      }
      lastAdvancedFromRef.current = null;
      hasPlayedCurrentRef.current = false;
      onSelectVideoRef.current(nextVideo);
    },
    [showNotice]
  );

  // Mount YouTube IFrame Player API once
  useEffect(() => {
    let cancelled = false;
    setApiFailed(false);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !hostRef.current) return;

        // Clear any leftover node before mounting player
        hostRef.current.innerHTML = '';
        const mountNode = document.createElement('div');
        mountNode.style.width = '100%';
        mountNode.style.height = '100%';
        hostRef.current.appendChild(mountNode);

        const initialVideoId = videoRef.current.id;
        loadedVideoIdRef.current = initialVideoId;
        hasPlayedCurrentRef.current = false;

        playerRef.current = new YT.Player(mountNode, {
          width: '100%',
          height: '100%',
          videoId: initialVideoId,
          host: 'https://www.youtube.com',
          playerVars: {
            autoplay: 1,
            controls: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            iv_load_policy: 3,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              setIsReady(true);
              event.target.playVideo();
            },
            onStateChange: (event) => {
              if (cancelled) return;
              const curId = videoRef.current.id;
              const loadedId = event.target.getVideoData?.()?.video_id;

              if (event.data === YT.PlayerState.PLAYING) {
                if (!loadedId || loadedId === curId) {
                  hasPlayedCurrentRef.current = true;
                }
                return;
              }

              // ENDED === 0 → immediately switch to next video in hospital queue
              if (event.data === YT.PlayerState.ENDED && autoAdvanceRef.current) {
                if (loadedId && loadedId !== curId) return;
                if (lastAdvancedFromRef.current === curId) return;
                lastAdvancedFromRef.current = curId;
                clearSkipTimer();
                stepVideo(1, 'Hết video — đang tự động chuyển tiếp...');
              }
            },
            onError: () => {
              if (cancelled || !autoAdvanceRef.current) return;
              if (queueRef.current.length <= 1) return;
              const curId = videoRef.current.id;
              if (lastAdvancedFromRef.current === curId) return;
              lastAdvancedFromRef.current = curId;
              clearSkipTimer();
              showNotice('Video không cho phép nhúng — tự động bỏ qua sau 1,5 giây...', 2000);
              skipTimerRef.current = window.setTimeout(() => {
                stepVideo(1);
              }, 1500);
            },
          },
        });
      })
      .catch(() => {
        if (!cancelled) setApiFailed(true);
      });

    return () => {
      cancelled = true;
      clearSkipTimer();
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore teardown errors
      }
      playerRef.current = null;
      loadedVideoIdRef.current = null;
      hasPlayedCurrentRef.current = false;
      setIsReady(false);
    };
  }, [stepVideo, showNotice]);

  // Switch active video cleanly via player API without tearing down or reloading the initial video
  useEffect(() => {
    lastAdvancedFromRef.current = null;
    clearSkipTimer();
    if (!isReady || !playerRef.current) return;
    if (loadedVideoIdRef.current === video.id) return;

    loadedVideoIdRef.current = video.id;
    hasPlayedCurrentRef.current = false;
    try {
      playerRef.current.loadVideoById(video.id);
      playerRef.current.playVideo();
    } catch {
      // Ignore transient API state errors
    }
  }, [video.id, isReady]);

  // Secondary safety watcher: catches Android TV WebViews that stall right at the end
  useEffect(() => {
    if (!isReady || !autoAdvance) return;
    const id = window.setInterval(() => {
      const p = playerRef.current;
      if (!p || !hasPlayedCurrentRef.current) return;
      try {
        const curId = videoRef.current.id;
        const loadedId = p.getVideoData?.()?.video_id;
        if (loadedId && loadedId !== curId) return;

        const state = p.getPlayerState?.();
        const duration = p.getDuration?.() ?? 0;
        const current = p.getCurrentTime?.() ?? 0;

        if (
          (state === 0 || (duration > 5 && current > 0 && duration - current <= 0.6)) &&
          lastAdvancedFromRef.current !== curId
        ) {
          lastAdvancedFromRef.current = curId;
          stepVideo(1, 'Hết video — đang tự động chuyển tiếp...');
        }
      } catch {
        // Ignore if player not yet initialized
      }
    }, 800);

    return () => window.clearInterval(id);
  }, [isReady, autoAdvance, stepVideo]);

  // Keyboard / D-pad shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'Escape':
        case 'Backspace':
          e.preventDefault();
          if (drawerOpen) setDrawerOpen(false);
          else onClose();
          break;
        case 'ArrowLeft':
        case 'PageUp':
          if (!drawerOpen && queue.length > 1) {
            e.preventDefault();
            stepVideo(-1);
          }
          break;
        case 'ArrowRight':
        case 'PageDown':
          if (!drawerOpen && queue.length > 1) {
            e.preventDefault();
            stepVideo(1);
          }
          break;
        case 'l':
        case 'L':
          e.preventDefault();
          setDrawerOpen((o) => !o);
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, queue.length, onClose, stepVideo]);

  const formatSleep = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const fallbackPlaylist = queue.map((item) => encodeURIComponent(item.id)).join(',');
  const fallbackEmbedSrc = `https://www.youtube.com/embed/${encodeURIComponent(
    video.id
  )}?autoplay=1&rel=0&modestbranding=1&playsinline=1&loop=1&playlist=${fallbackPlaylist || encodeURIComponent(video.id)}`;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4 border-b border-white/[0.08] bg-[#0B0B0E] px-5 py-3.5 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="tv-focusable inline-flex h-10 items-center gap-2 rounded-lg bg-white/10 px-3.5 text-sm font-medium text-white hover:bg-white/20 shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="whitespace-nowrap">Quay lại</span>
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span className="font-semibold text-[#FF4E45]">
                {video.sourceId === 'yt-search' ? 'YouTube Tìm kiếm' : 'YouTube Viện'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{video.author}</span>
              {queue.length > 0 && currentIdx >= 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-zinc-300">
                    {currentIdx + 1}/{queue.length}
                  </span>
                </>
              )}
            </div>
            <h1 className="truncate text-base font-semibold text-white">
              {video.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAutoAdvance((v) => !v)}
            className={`tv-focusable inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors ${
              autoAdvance
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-white/10 text-zinc-300 hover:bg-white/20'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {autoAdvance ? 'Tự chuyển: Bật' : 'Tự chuyển: Tắt'}
            </span>
          </button>

          {queue.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => stepVideo(-1)}
                aria-label="Video trước"
                className="tv-focusable inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-zinc-200 hover:bg-white/20"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => stepVideo(1)}
                aria-label="Video tiếp theo"
                className="tv-focusable inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-zinc-200 hover:bg-white/20"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setDrawerOpen((o) => !o)}
            className="tv-focusable inline-flex h-10 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap"
          >
            <List className="h-4 w-4" />
            <span className="hidden md:inline">Danh sách ({queue.length})</span>
          </button>

          <button
            type="button"
            onClick={onCycleSleepTimer}
            className={`tv-focusable inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap ${
              sleepRemainingSec !== null
                ? 'bg-[#FF6900]/20 text-[#FF9B54]'
                : 'bg-white/10 text-zinc-200 hover:bg-white/20'
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
            <span className="hidden lg:inline font-mono-tabular">
              {sleepRemainingSec !== null ? formatSleep(sleepRemainingSec) : 'Hẹn giờ'}
            </span>
          </button>

          <a
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
            title="Mở trên YouTube"
            className="tv-focusable hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-zinc-300 hover:bg-white/20 hover:text-white"
          >
            <ExternalLink className="h-4 w-4" />
          </a>

          <span className="hidden xl:inline pl-2 text-sm font-mono-tabular text-zinc-300">
            {now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      </div>

      {/* Main Player Canvas + Queue Drawer */}
      <div className="relative flex flex-1 min-h-0 bg-black">
        {apiFailed ? (
          <iframe
            key={fallbackEmbedSrc}
            src={fallbackEmbedSrc}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
            allowFullScreen
            className="h-full w-full border-0"
          />
        ) : (
          <div ref={hostRef} className="h-full w-full" />
        )}

        {/* Auto-advance transition toast */}
        {skipNotice && (
          <div className="pointer-events-none absolute bottom-16 left-1/2 z-30 -translate-x-1/2 rounded-xl border border-white/15 bg-black/90 px-5 py-2.5 text-sm font-medium text-white shadow-xl backdrop-blur-md">
            {skipNotice}
          </div>
        )}

        {drawerOpen && (
          <aside className="absolute inset-y-0 right-0 z-20 flex w-80 max-w-[85vw] flex-col border-l border-white/10 bg-[#0E0E12]/95 backdrop-blur-lg">
            <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  {video.sourceId === 'yt-search' ? 'Kết quả tìm kiếm' : 'Video của Bệnh viện'}
                </h2>
                <p className="text-xs text-zinc-400 font-mono-tabular">
                  {queue.length} video · {autoAdvance ? 'Tự chuyển liên tục' : 'Phát từng video'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Đóng danh sách"
                className="tv-focusable flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto no-scrollbar p-2.5 space-y-2">
              {queue.map((item, idx) => {
                const active = item.id === video.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      lastAdvancedFromRef.current = null;
                      onSelectVideo(item);
                    }}
                    className={`tv-focusable flex w-full gap-3 rounded-lg p-2 text-left transition-colors ${
                      active ? 'bg-white/14 text-white border border-[#FF4E45]/50' : 'text-zinc-300 hover:bg-white/[0.07]'
                    }`}
                  >
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-14 w-24 shrink-0 rounded-md object-cover bg-[#1B1B22]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 text-xs font-medium leading-snug">
                        <span className="font-mono-tabular text-zinc-500 mr-1">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        {item.title}
                      </div>
                      <div className="mt-1 text-[11px] text-zinc-500 truncate">
                        {active ? 'Đang phát' : item.author}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
