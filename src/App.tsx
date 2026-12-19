import {
  Gamepad2,
  Heart,
  Moon,
  Play,
  Search,
  Tv,
  X,
  Youtube,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChannelCard } from './components/ChannelCard';
import { PlaylistManager } from './components/PlaylistManager';
import { RemotePad } from './components/RemotePad';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { XiaomiGuideView } from './components/XiaomiGuideView';
import { YouTubeHubView } from './components/YouTubeHubView';
import { YouTubePlayerModal } from './components/YouTubePlayerModal';
import {
  CATEGORIES,
  DEFAULT_CHANNELS,
} from './data/channels';
import {
  AppSettings,
  AspectRatioMode,
  ChannelCategory,
  NavTab,
  PlaylistSource,
  TvChannel,
  WatchHistoryItem,
  YouTubeSource,
  YouTubeVideo,
} from './types/tv';
import {
  loadCustomChannels,
  loadFavorites,
  loadHistory,
  loadLastChannelId,
  loadPlaylists,
  loadSettings,
  loadYouTubeSources,
  saveCustomChannels,
  saveFavorites,
  saveHistory,
  saveLastChannelId,
  savePlaylists,
  saveSettings,
  saveYouTubeSources,
} from './utils/storage';

function getGridColumnCount(): number {
  if (typeof window === 'undefined') return 4;
  const w = window.innerWidth;
  if (w >= 1280) return 4;
  if (w >= 1024) return 3;
  if (w >= 640) return 2;
  return 1;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('live');
  const [selectedCategory, setSelectedCategory] = useState<ChannelCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [now, setNow] = useState(() => new Date());

  // Persistent state
  const [customChannels, setCustomChannels] = useState<TvChannel[]>(() => loadCustomChannels());
  const [playlists, setPlaylists] = useState<PlaylistSource[]>(() => loadPlaylists());
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());
  const [history, setHistory] = useState<WatchHistoryItem[]>(() => loadHistory());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [lastChannelId, setLastChannelId] = useState<string | null>(() => loadLastChannelId());
  const [youtubeSources, setYoutubeSources] = useState<YouTubeSource[]>(() =>
    loadYouTubeSources()
  );

  // Active playback & TV focus state
  const [playingChannel, setPlayingChannel] = useState<TvChannel | null>(null);
  const [playingYouTube, setPlayingYouTube] = useState<{
    video: YouTubeVideo;
    queue: YouTubeVideo[];
    loopPlaylistId?: string | null;
  } | null>(null);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [zapDigits, setZapDigits] = useState('');
  const zapTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Sleep timer state
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);

  // Clock ticker (every 15 seconds keeps EPG progress crisp)
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepRemainingSec === null) return;
    if (sleepRemainingSec <= 0) {
      setPlayingChannel(null);
      setPlayingYouTube(null);
      setSleepRemainingSec(null);
      setSleepMinutes(null);
      return;
    }
    const id = window.setInterval(() => {
      setSleepRemainingSec((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }, 1000);
    return () => window.clearInterval(id);
  }, [sleepRemainingSec]);

  // Persist changes to localStorage
  useEffect(() => saveCustomChannels(customChannels), [customChannels]);
  useEffect(() => savePlaylists(playlists), [playlists]);
  useEffect(() => saveFavorites(favorites), [favorites]);
  useEffect(() => saveHistory(history), [history]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveYouTubeSources(youtubeSources), [youtubeSources]);

  // Hidden IT admin mode (unlock via 5 clicks on VPMED-TIVI logo or F9)
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const logoClickRef = useRef<{ count: number; last: number }>({ count: 0, last: 0 });
  const [ytSyncNotice, setYtSyncNotice] = useState<string | null>(null);
  const [ytLastSynced, setYtLastSynced] = useState<string | null>(null);
  const youtubeSourcesRef = useRef<YouTubeSource[]>(youtubeSources);
  youtubeSourcesRef.current = youtubeSources;

  const handleLogoClick = useCallback(() => {
    const nowMs = Date.now();
    const prev = logoClickRef.current;
    const count = nowMs - prev.last < 2500 ? prev.count + 1 : 1;
    logoClickRef.current = { count, last: nowMs };

    if (count >= 5) {
      logoClickRef.current = { count: 0, last: 0 };
      setAdminUnlocked((unlocked) => {
        const next = !unlocked;
        if (!next) {
          setActiveTab((tab) => (tab === 'playlists' || tab === 'guide' ? 'live' : tab));
        }
        setYtSyncNotice(
          next
            ? 'Đã mở chế độ quản trị IT (Nguồn M3U & Cài TV).'
            : 'Đã khóa lại giao diện trình chiếu VPMED-TIVI.'
        );
        window.setTimeout(() => setYtSyncNotice(null), 4000);
        return next;
      });
      return;
    }
    setActiveTab('live');
  }, []);

  // Auto-update all connected YouTube channels on boot, every 10 min, and on reconnect/focus
  const syncAllYouTube = useCallback(async (isInitial = false) => {
    const current = youtubeSourcesRef.current;
    const syncable = current.filter(
      (s) => s.type === 'channel' || s.type === 'playlist'
    );
    if (syncable.length === 0) return;

    let totalNew = 0;
    const updatedMap = new Map<string, YouTubeSource>();

    for (const src of syncable) {
      const target = src.channelId || src.playlistId || src.inputUrl;
      try {
        const res = await fetch(
          `/api/youtube/feed?input=${encodeURIComponent(target)}&_t=${Date.now()}`
        );
        if (!res.ok) continue;
        const data = await res.json();
        if (!data || !Array.isArray(data.videos) || data.videos.length === 0) continue;

        const existingIds = new Set(src.videos.map((v) => v.id));
        const syncedVideos: YouTubeVideo[] = data.videos.map((v: YouTubeVideo) => ({
          ...v,
          sourceId: src.id,
        }));

        const addedCount = isInitial
          ? 0
          : syncedVideos.filter((v) => !existingIds.has(v.id)).length;
        totalNew += addedCount;

        // Preserve pinned featured video FbDVqHCpkW8 on VPMED official channel
        const keepPinned =
          src.channelId === 'UCpplFJQTJDyZTFgo_Zq48DQ' &&
          !syncedVideos.some((v) => v.id === 'FbDVqHCpkW8')
            ? src.videos.filter((v) => v.id === 'FbDVqHCpkW8')
            : [];

        const merged = [...keepPinned, ...syncedVideos];
        const stamp = new Date().toLocaleString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: '2-digit',
        });

        updatedMap.set(src.id, {
          ...src,
          authorName: data.authorName || src.authorName,
          playlistId: data.playlistId || src.playlistId,
          channelId: data.channelId || src.channelId,
          videos: merged,
          updatedAt: stamp,
        });
      } catch {
        // Keep cached videos when offline
      }
    }

    if (updatedMap.size > 0) {
      setYoutubeSources((prev) => prev.map((s) => updatedMap.get(s.id) ?? s));
      setYtLastSynced(
        new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
      );
      if (totalNew > 0) {
        setYtSyncNotice(
          `Đã tự động cập nhật ${totalNew} video mới từ YouTube Bệnh viện.`
        );
        window.setTimeout(() => setYtSyncNotice(null), 6000);
      }
    }
  }, []);

  useEffect(() => {
    syncAllYouTube(true);
    const intervalId = window.setInterval(() => {
      syncAllYouTube(false);
    }, 10 * 60 * 1000);
    const onOnline = () => syncAllYouTube(false);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        syncAllYouTube(false);
      }
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [syncAllYouTube]);

  // Combined channel directory (custom overrides win by id)
  const allChannels = useMemo(() => {
    const customIds = new Set(customChannels.map((c) => c.id));
    const defaults = DEFAULT_CHANNELS.filter((c) => !customIds.has(c.id));
    return [...defaults, ...customChannels].sort((a, b) => a.number - b.number);
  }, [customChannels]);

  // Featured hero channel (last watched or VTV1 HD)
  const heroChannel = useMemo(() => {
    if (lastChannelId) {
      const found = allChannels.find((c) => c.id === lastChannelId);
      if (found) return found;
    }
    return allChannels[0];
  }, [allChannels, lastChannelId]);

  // Filtered channels for Live & Favorites tabs
  const visibleChannels = useMemo(() => {
    let list = allChannels;
    if (activeTab === 'favorites') {
      list = list.filter((c) => favorites.includes(c.id));
    } else if (selectedCategory !== 'all') {
      list = list.filter((c) => c.category === selectedCategory);
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.shortCode.toLowerCase().includes(q) ||
          String(c.number).includes(q) ||
          c.categoryLabel.toLowerCase().includes(q)
      );
    }
    return list;
  }, [allChannels, activeTab, favorites, selectedCategory, searchQuery]);

  // Reset focus index safely when filter shrinks
  useEffect(() => {
    if (focusedIndex >= visibleChannels.length) {
      setFocusedIndex(0);
    }
  }, [visibleChannels.length, focusedIndex]);

  // Recent watched channel objects
  const recentChannels = useMemo(() => {
    const map = new Map(allChannels.map((c) => [c.id, c]));
    return history
      .map((item) => map.get(item.channelId))
      .filter((c): c is TvChannel => Boolean(c))
      .slice(0, 6);
  }, [history, allChannels]);

  const handleOpenChannel = useCallback((channel: TvChannel) => {
    setPlayingChannel(channel);
    setLastChannelId(channel.id);
    saveLastChannelId(channel.id);
    setHistory((prev) => {
      const filtered = prev.filter((item) => item.channelId !== channel.id);
      return [{ channelId: channel.id, watchedAt: Date.now() }, ...filtered].slice(0, 20);
    });
  }, []);

  const handleToggleFavorite = useCallback((channelId: string) => {
    setFavorites((prev) =>
      prev.includes(channelId) ? prev.filter((id) => id !== channelId) : [...prev, channelId]
    );
  }, []);

  const handleUpdateSettings = useCallback((partial: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleSetSleepMinutes = useCallback((minutes: number | null) => {
    setSleepMinutes(minutes);
    setSleepRemainingSec(minutes !== null ? minutes * 60 : null);
  }, []);

  const handleCycleSleepTimer = useCallback(() => {
    const order: (number | null)[] = [null, 15, 30, 60, 90];
    const idx = order.indexOf(sleepMinutes);
    handleSetSleepMinutes(order[(idx + 1) % order.length]);
  }, [sleepMinutes, handleSetSleepMinutes]);

  const handleUpdateStreamUrl = useCallback((channelId: string, newUrl: string) => {
    setCustomChannels((prev) => {
      const exists = prev.some((c) => c.id === channelId);
      if (exists) {
        return prev.map((c) => (c.id === channelId ? { ...c, streamUrl: newUrl } : c));
      }
      const def = DEFAULT_CHANNELS.find((c) => c.id === channelId);
      if (!def) return prev;
      return [...prev, { ...def, streamUrl: newUrl, isCustom: true }];
    });
    setPlayingChannel((prev) =>
      prev && prev.id === channelId ? { ...prev, streamUrl: newUrl } : prev
    );
  }, []);

  const handleImportChannels = useCallback(
    (imported: TvChannel[], source?: PlaylistSource) => {
      setCustomChannels((prev) => [...prev, ...imported]);
      if (source) {
        setPlaylists((prev) => [source, ...prev]);
      }
      setActiveTab('live');
      setSelectedCategory('all');
    },
    []
  );

  const handleAddSingleChannel = useCallback((channel: TvChannel) => {
    setCustomChannels((prev) => [...prev, channel]);
    setActiveTab('live');
    setSelectedCategory('all');
  }, []);

  const handleRemovePlaylist = useCallback((sourceName: string) => {
    setPlaylists((prev) => prev.filter((p) => p.name !== sourceName));
    setCustomChannels((prev) => prev.filter((c) => c.sourceName !== sourceName));
  }, []);

  const handleResetDefaults = useCallback(() => {
    setCustomChannels([]);
    setPlaylists([]);
    setSelectedCategory('all');
    setSearchQuery('');
  }, []);

  // Spatial D-Pad Keyboard Navigation on Home / Favorites Grid
  useEffect(() => {
    if (playingChannel || playingYouTube) return;
    if (activeTab !== 'live' && activeTab !== 'favorites') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (isTyping) {
        if (e.key === 'Escape') {
          target.blur();
        }
        return;
      }

      // Numeric quick channel zap from browse grid
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        const nextDigits = (zapDigits + e.key).slice(-3);
        setZapDigits(nextDigits);
        if (zapTimerRef.current) window.clearTimeout(zapTimerRef.current);
        zapTimerRef.current = window.setTimeout(() => {
          const num = parseInt(nextDigits, 10);
          const match = allChannels.find((c) => c.number === num);
          if (match) handleOpenChannel(match);
          setZapDigits('');
        }, 1000);
        return;
      }

      if (visibleChannels.length === 0) return;
      const cols = getGridColumnCount();

      switch (e.key) {
        case 'ArrowRight':
          e.preventDefault();
          setFocusedIndex((prev) => Math.min(visibleChannels.length - 1, prev + 1));
          break;
        case 'ArrowLeft':
          e.preventDefault();
          setFocusedIndex((prev) => Math.max(0, prev - 1));
          break;
        case 'ArrowDown':
          e.preventDefault();
          setFocusedIndex((prev) => Math.min(visibleChannels.length - 1, prev + cols));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setFocusedIndex((prev) => Math.max(0, prev - cols));
          break;
        case 'Enter': {
          const ch = visibleChannels[focusedIndex];
          if (ch) {
            e.preventDefault();
            handleOpenChannel(ch);
          }
          break;
        }
        case 'PageUp':
          e.preventDefault();
          handleOpenChannel(visibleChannels[0]);
          break;
        case 'PageDown':
          e.preventDefault();
          handleOpenChannel(visibleChannels[visibleChannels.length - 1]);
          break;
        case '/':
          e.preventDefault();
          searchInputRef.current?.focus();
          break;
        case 'h':
        case 'H': {
          const ch = visibleChannels[focusedIndex];
          if (ch) {
            e.preventDefault();
            handleToggleFavorite(ch.id);
          }
          break;
        }
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    playingChannel,
    activeTab,
    visibleChannels,
    focusedIndex,
    zapDigits,
    allChannels,
    handleOpenChannel,
    handleToggleFavorite,
  ]);

  // Dispatch virtual remote button presses as real keyboard events
  const dispatchRemoteKey = useCallback((key: string) => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  }, []);

  const navItems: { id: NavTab; label: string }[] = [
    { id: 'live', label: 'Trực tiếp' },
    { id: 'youtube', label: 'YouTube Viện' },
    { id: 'favorites', label: 'Yêu thích' },
    ...(adminUnlocked
      ? [
          { id: 'playlists' as NavTab, label: 'Nguồn M3U' },
          { id: 'guide' as NavTab, label: 'Cài TV' },
        ]
      : []),
  ];

  const clockStr = now.toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const dateStr = now.toLocaleDateString('vi-VN', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  });

  return (
    <div
      className={`min-h-screen bg-[#09090B] text-[#F4F4F5] flex flex-col ${
        settings.overscanSafe ? 'overscan-safe' : ''
      }`}
    >
      {/* Top Bar Contract: 3 zones — Wordmark | 4 single-line links | 1 primary CTA */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#09090B]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-6 lg:px-10">
          {/* Zone 1: VPMED-TIVI brand mark (tap 5x to toggle IT admin tabs) */}
          <button
            type="button"
            onClick={handleLogoClick}
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF6900] rounded"
          >
            <img
              src="/assets/aistudio/welcome_a1fbb0e6.jpg"
              alt="Logo VPMED"
              className="h-8 w-auto rounded bg-white px-1.5 py-0.5 object-contain"
            />
            <span className="text-lg font-bold tracking-tight text-white">
              VPMED-TIVI
            </span>
          </button>

          {/* Zone 2: 4 clean single-line navigation links */}
          <nav
            aria-label="Điều hướng chính"
            className="flex items-center gap-5 sm:gap-8 overflow-x-auto no-scrollbar"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#FF6900] rounded ${
                    isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#FF6900]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <button
            type="button"
            onClick={() => heroChannel && handleOpenChannel(heroChannel)}
            className="tv-focusable inline-flex h-10 items-center gap-2 rounded-lg bg-[#FF6900] px-4 text-sm font-medium text-white hover:bg-[#E55E00] whitespace-nowrap shrink-0"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Xem ngay</span>
          </button>
        </div>
      </header>

      {/* Non-intrusive YouTube auto-update / IT mode toast */}
      {ytSyncNotice && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-white/15 bg-[#141418]/95 px-5 py-3 text-sm font-medium text-white shadow-2xl backdrop-blur-md">
          {ytSyncNotice}
        </div>
      )}

      {/* Direct numeric zap toast when browsing */}
      {zapDigits && !playingChannel && (
        <div className="pointer-events-none fixed top-20 right-8 z-40 rounded-xl border border-[#FF6900]/70 bg-[#121216]/95 px-5 py-3 shadow-xl">
          <div className="text-[11px] text-zinc-400">Nhảy tới kênh</div>
          <div className="font-mono-tabular text-3xl font-semibold text-[#FF6900]">
            {zapDigits}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-8 lg:px-10 lg:py-10 space-y-10">
        {activeTab === 'live' && (
          <>
            {/* Hospital Advertising Banner with Live Clock */}
            {!searchQuery && (
              <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#DCE8F6] shadow-2xl">
                <img
                  src="/assets/aistudio/image_0f196d2b.png"
                  alt="Bệnh viện VPMED Tân Hưng — Trị bệnh bằng tri thức, chăm sóc bằng trái tim"
                  className="block w-full h-auto max-h-[380px] object-cover object-center"
                />

                {/* High-contrast live clock readout */}
                <div className="pointer-events-none absolute bottom-3 right-3 sm:bottom-5 sm:right-5 rounded-xl border border-white/20 bg-[#0B1E3B]/80 px-4 py-2.5 sm:px-5 sm:py-3 text-right text-white shadow-xl backdrop-blur-md">
                  <div className="font-mono-tabular text-2xl sm:text-4xl font-semibold leading-none tracking-tight text-white">
                    {clockStr}
                  </div>
                  <div className="mt-1 text-[11px] sm:text-xs text-sky-100/85 capitalize whitespace-nowrap">
                    {dateStr} · {allChannels.length} kênh sẵn sàng
                  </div>
                  {sleepRemainingSec !== null && (
                    <div className="mt-1.5 flex items-center justify-end gap-1.5 text-xs font-mono-tabular text-[#FFB076]">
                      <Moon className="h-3.5 w-3.5" />
                      <span>
                        Tắt sau {Math.floor(sleepRemainingSec / 60)}:
                        {String(sleepRemainingSec % 60).padStart(2, '0')}
                      </span>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Quick Hospital YouTube Stream + Recently Watched Strip */}
            {!searchQuery && selectedCategory === 'all' && (
              <section className="space-y-3">
                <h2 className="text-sm font-medium text-zinc-400">
                  Luồng bệnh viện & Xem gần đây
                </h2>
                <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('youtube')}
                    className="tv-focusable flex items-center gap-2.5 rounded-xl border border-[#E61E2A]/40 bg-[#E61E2A]/12 px-4 py-2.5 text-left hover:bg-[#E61E2A]/20 shrink-0"
                  >
                    <Youtube className="h-4 w-4 text-[#FF4E45]" />
                    <span className="text-sm font-semibold text-white whitespace-nowrap">
                      YouTube VPMED
                    </span>
                    <span className="font-mono-tabular text-xs text-zinc-300">
                      {youtubeSources.reduce((acc, s) => acc + s.videos.length, 0)} video
                    </span>
                  </button>

                  {recentChannels.map((ch) => (
                    <button
                      key={`recent-${ch.id}`}
                      type="button"
                      onClick={() => handleOpenChannel(ch)}
                      className="tv-focusable flex items-center gap-3 rounded-xl border border-white/[0.08] bg-[#141418] px-4 py-2.5 text-left hover:border-white/20 shrink-0"
                    >
                      <span
                        className="font-mono-tabular text-xs font-semibold"
                        style={{ color: ch.accentColor }}
                      >
                        {String(ch.number).padStart(2, '0')}
                      </span>
                      <span className="text-sm font-medium text-zinc-100 whitespace-nowrap">
                        {ch.name}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Workspace Toolbar: Category filters + Search + Virtual Remote */}
            <section className="space-y-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar rounded-xl bg-[#141418] p-1 border border-white/[0.06]">
                  {CATEGORIES.map((cat) => {
                    const active = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setSelectedCategory(cat.id);
                          setFocusedIndex(0);
                        }}
                        className={`tv-focusable rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'bg-white text-[#09090B]'
                            : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="relative flex-1 sm:w-64 sm:flex-initial">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setFocusedIndex(0);
                      }}
                      placeholder="Tìm tên hoặc số kênh..."
                      className="h-10 w-full rounded-lg border border-white/[0.09] bg-[#141418] pl-9 pr-8 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF6900] focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        aria-label="Xóa từ khóa"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateSettings({ showRemotePad: !settings.showRemotePad })
                    }
                    className={`tv-focusable inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      settings.showRemotePad
                        ? 'border-[#FF6900]/60 bg-[#FF6900]/15 text-[#FF9B54]'
                        : 'border-white/[0.09] bg-[#141418] text-zinc-300 hover:text-white hover:border-white/20'
                    }`}
                  >
                    <Gamepad2 className="h-4 w-4" />
                    <span className="hidden sm:inline">Điều khiển ảo</span>
                  </button>
                </div>
              </div>

              {/* Channel Grid */}
              {visibleChannels.length > 0 ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {visibleChannels.map((ch, idx) => (
                    <ChannelCard
                      key={ch.id}
                      channel={ch}
                      now={now}
                      isFavorite={favorites.includes(ch.id)}
                      isActive={lastChannelId === ch.id}
                      isFocused={idx === focusedIndex && !playingChannel}
                      onFocusIndex={() => setFocusedIndex(idx)}
                      onSelect={handleOpenChannel}
                      onToggleFavorite={handleToggleFavorite}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#141418] py-16 text-center px-6">
                  <Tv className="h-8 w-8 text-zinc-600" />
                  <p className="mt-3 text-base font-medium text-zinc-200">
                    Không tìm thấy kênh phù hợp
                  </p>
                  <p className="mt-1 text-sm text-zinc-500">
                    Thử đổi nhóm kênh hoặc nhập danh sách M3U mới ở mục Nguồn M3U.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedCategory('all');
                    }}
                    className="tv-focusable mt-5 rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/15"
                  >
                    Hiện tất cả kênh
                  </button>
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'youtube' && (
          <YouTubeHubView
            sources={youtubeSources}
            lastAutoSync={ytLastSynced}
            adminUnlocked={adminUnlocked}
            onAddSource={(src) => setYoutubeSources((prev) => [src, ...prev])}
            onRefreshSource={(updated) =>
              setYoutubeSources((prev) =>
                prev.map((s) => (s.id === updated.id ? updated : s))
              )
            }
            onRemoveSource={(sourceId) =>
              setYoutubeSources((prev) => prev.filter((s) => s.id !== sourceId))
            }
            onPlayVideo={(video, queue, loopPlaylistId) => {
              setPlayingChannel(null);
              setPlayingYouTube({ video, queue, loopPlaylistId });
            }}
          />
        )}

        {activeTab === 'favorites' && (
          <section className="space-y-6">
            <div className="flex items-end justify-between border-b border-white/[0.08] pb-5">
              <div>
                <h2 className="text-2xl font-semibold tracking-tight text-white">
                  Kênh yêu thích
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Danh sách ghim nhanh để mở bằng điều khiển từ xa trên Tivi Xiaomi.
                </p>
              </div>
              <span className="font-mono-tabular text-sm text-zinc-400">
                {visibleChannels.length} kênh
              </span>
            </div>

            {visibleChannels.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {visibleChannels.map((ch, idx) => (
                  <ChannelCard
                    key={ch.id}
                    channel={ch}
                    now={now}
                    isFavorite={favorites.includes(ch.id)}
                    isActive={lastChannelId === ch.id}
                    isFocused={idx === focusedIndex && !playingChannel}
                    onFocusIndex={() => setFocusedIndex(idx)}
                    onSelect={handleOpenChannel}
                    onToggleFavorite={handleToggleFavorite}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#141418] py-16 text-center px-6">
                <Heart className="h-8 w-8 text-zinc-600" />
                <p className="mt-3 text-base font-medium text-zinc-200">
                  Chưa có kênh yêu thích nào
                </p>
                <p className="mt-1 text-sm text-zinc-500">
                  Bấm biểu tượng trái tim trên bất kỳ kênh nào (hoặc phím H trên remote) để ghim vào đây.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('live')}
                  className="tv-focusable mt-5 rounded-lg bg-[#FF6900] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#E55E00]"
                >
                  Khám phá kênh trực tiếp
                </button>
              </div>
            )}
          </section>
        )}

        {activeTab === 'playlists' && (
          <PlaylistManager
            allChannels={allChannels}
            customChannels={customChannels}
            playlists={playlists}
            onImportChannels={handleImportChannels}
            onAddSingleChannel={handleAddSingleChannel}
            onRemovePlaylist={handleRemovePlaylist}
            onResetDefaults={handleResetDefaults}
          />
        )}

        {activeTab === 'guide' && (
          <XiaomiGuideView
            settings={settings}
            sleepMinutes={sleepMinutes}
            onUpdateSettings={handleUpdateSettings}
            onSetSleepMinutes={handleSetSleepMinutes}
            onClearHistory={() => setHistory([])}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.06] py-6">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between lg:px-10">
          <div>VPMED-TIVI · Bệnh viện Đa khoa Tân Hưng · Tự động cập nhật video sức khỏe mới</div>
          {adminUnlocked && (
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setActiveTab('playlists')}
                className="hover:text-zinc-300 transition-colors"
              >
                Nguồn M3U
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('guide')}
                className="hover:text-zinc-300 transition-colors"
              >
                Cài TV & APK
              </button>
            </div>
          )}
        </div>
      </footer>

      {/* Fullscreen Live Video Player */}
      {playingChannel && (
        <VideoPlayerModal
          channel={playingChannel}
          channels={visibleChannels.length > 0 ? visibleChannels : allChannels}
          now={now}
          isFavorite={favorites.includes(playingChannel.id)}
          aspectRatio={settings.aspectRatio}
          qualityPref={settings.defaultQuality}
          volume={settings.volume}
          muted={settings.muted}
          overscanSafe={settings.overscanSafe}
          sleepRemainingSec={sleepRemainingSec}
          onClose={() => setPlayingChannel(null)}
          onSelectChannel={handleOpenChannel}
          onToggleFavorite={handleToggleFavorite}
          onAspectRatioChange={(mode: AspectRatioMode) =>
            handleUpdateSettings({ aspectRatio: mode })
          }
          onVolumeChange={(v) => handleUpdateSettings({ volume: v, muted: v === 0 })}
          onToggleMute={() => handleUpdateSettings({ muted: !settings.muted })}
          onCycleSleepTimer={handleCycleSleepTimer}
          onUpdateStreamUrl={handleUpdateStreamUrl}
        />
      )}

      {/* Fullscreen Hospital YouTube Player */}
      {playingYouTube && (
        <YouTubePlayerModal
          video={playingYouTube.video}
          queue={playingYouTube.queue}
          loopPlaylistId={playingYouTube.loopPlaylistId}
          now={now}
          sleepRemainingSec={sleepRemainingSec}
          onClose={() => setPlayingYouTube(null)}
          onSelectVideo={(video) =>
            setPlayingYouTube((prev) => (prev ? { ...prev, video } : null))
          }
          onCycleSleepTimer={handleCycleSleepTimer}
        />
      )}

      {/* Toggleable Xiaomi Virtual Remote Pad */}
      {settings.showRemotePad && (
        <RemotePad
          onKeyPress={dispatchRemoteKey}
          onClose={() => handleUpdateSettings({ showRemotePad: false })}
        />
      )}
    </div>
  );
}
