import {
  Check,
  Clock,
  Keyboard,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Trash2,
  X,
  Youtube,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { YouTubeSource, YouTubeVideo } from '../types/tv';
import { VietnameseKeyboard } from './VietnameseKeyboard';

interface YouTubeHubViewProps {
  sources: YouTubeSource[];
  lastAutoSync?: string | null;
  adminUnlocked?: boolean;
  onAddSource: (source: YouTubeSource) => void;
  onRefreshSource: (source: YouTubeSource) => void;
  onRemoveSource: (sourceId: string) => void;
  onPlayVideo: (video: YouTubeVideo, queue: YouTubeVideo[], loopPlaylistId?: string | null) => void;
}

interface FeedApiResponse {
  type: 'channel' | 'playlist' | 'video';
  channelId?: string;
  playlistId?: string;
  authorName: string;
  videos: Array<{
    id: string;
    title: string;
    publishedAt: string;
    thumbnailUrl: string;
    author: string;
    description: string;
    url: string;
  }>;
  error?: string;
}

interface SearchApiResponse {
  query: string;
  sort: 'relevance' | 'date' | 'views';
  videos: Array<{
    id: string;
    title: string;
    publishedAt: string;
    publishedText: string;
    duration: string;
    viewCountText: string;
    isLive: boolean;
    thumbnailUrl: string;
    author: string;
    description: string;
    url: string;
  }>;
  error?: string;
}

type HubMode = 'hospital' | 'search';
type SearchSort = 'relevance' | 'date' | 'views';

const RECENT_SEARCHES_KEY = 'vpmed_yt_recent_searches_v1';

const QUICK_TOPICS = [
  'Thời sự VTV hôm nay',
  'Sức khỏe & Y tế',
  'Nhạc nhẹ thư giãn phòng chờ',
  'Khám phá Việt Nam',
  'Phim tài liệu khoa học',
  'Thể thao Việt Nam',
] as const;

function formatViDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function readRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string').slice(0, 8)
      : [];
  } catch {
    return [];
  }
}

function writeRecentSearches(items: string[]): void {
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(items.slice(0, 8)));
  } catch {
    // Ignore storage errors
  }
}

export function YouTubeHubView({
  sources,
  lastAutoSync,
  adminUnlocked = false,
  onAddSource,
  onRefreshSource,
  onRemoveSource,
  onPlayVideo,
}: YouTubeHubViewProps) {
  const searchAreaRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<HubMode>('hospital');
  const [labelInput, setLabelInput] = useState('');
  const [channelInput, setChannelInput] = useState('');
  const [activeSourceId, setActiveSourceId] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Expanded YouTube Search state
  const [searchInput, setSearchInput] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [searchSort, setSearchSort] = useState<SearchSort>('relevance');
  const [searchResults, setSearchResults] = useState<YouTubeVideo[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches());

  useEffect(() => {
    writeRecentSearches(recentSearches);
  }, [recentSearches]);

  // Auto-hide on-screen keyboard on outside click or Escape key
  useEffect(() => {
    if (!showKeyboard) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (searchAreaRef.current && !searchAreaRef.current.contains(e.target as Node)) {
        setShowKeyboard(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowKeyboard(false);
        searchInputRef.current?.blur();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showKeyboard]);

  const runSearch = useCallback(async (rawQuery: string, sort: SearchSort) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;

    setMode('search');
    setShowKeyboard(false);
    searchInputRef.current?.blur();
    setSearchInput(trimmed);
    setSubmittedQuery(trimmed);
    setSearching(true);
    setSearchError(null);

    try {
      const res = await fetch(
        `/api/youtube/search?q=${encodeURIComponent(trimmed)}&sort=${encodeURIComponent(sort)}`
      );
      const data = (await res.json()) as SearchApiResponse;
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Không tìm kiếm được video trên YouTube.');
      }
      const mapped: YouTubeVideo[] = (data.videos || []).map((v) => ({
        ...v,
        sourceId: 'yt-search',
      }));
      setSearchResults(mapped);
      setRecentSearches((prev) =>
        [trimmed, ...prev.filter((item) => item.toLowerCase() !== trimmed.toLowerCase())].slice(0, 8)
      );
    } catch (err) {
      setSearchResults([]);
      setSearchError(
        err instanceof Error ? err.message : 'Chưa kết nối được tìm kiếm YouTube.'
      );
    } finally {
      setSearching(false);
    }
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(searchInput, searchSort);
  };

  const handleSortChange = (nextSort: SearchSort) => {
    setSearchSort(nextSort);
    if (submittedQuery) {
      void runSearch(submittedQuery, nextSort);
    }
  };

  const allVideos = useMemo(() => {
    const filteredSources =
      activeSourceId === 'all'
        ? sources
        : sources.filter((s) => s.id === activeSourceId);
    const list = filteredSources.flatMap((s) => s.videos);
    const seen = new Set<string>();
    return list
      .filter((v) => {
        if (seen.has(v.id)) return false;
        seen.add(v.id);
        return true;
      })
      .sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
  }, [sources, activeSourceId]);

  const activeSource = useMemo(
    () => (activeSourceId === 'all' ? null : sources.find((s) => s.id === activeSourceId) || null),
    [sources, activeSourceId]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = channelInput.trim();
    if (!trimmed) return;

    setLoading(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/youtube/feed?input=${encodeURIComponent(trimmed)}`);
      const data = (await res.json()) as FeedApiResponse;
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Không tải được dữ liệu từ YouTube.');
      }
      if (!data.videos || data.videos.length === 0) {
        throw new Error('Kênh đã nhận diện thành công nhưng chưa có video công khai nào.');
      }

      const sourceId = `yt-${Date.now()}`;
      const source: YouTubeSource = {
        id: sourceId,
        type: data.type,
        label: labelInput.trim() || data.authorName || 'Kênh YouTube bệnh viện',
        inputUrl: trimmed,
        channelId: data.channelId,
        playlistId: data.playlistId,
        authorName: data.authorName,
        videos: data.videos.map((v) => ({ ...v, sourceId })),
        updatedAt: new Date().toLocaleString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: '2-digit',
        }),
      };

      onAddSource(source);
      setLabelInput('');
      setChannelInput('');
      setActiveSourceId(sourceId);
      setFeedback({
        type: 'ok',
        text: `Đã kết nối "${source.label}" và đồng bộ ${source.videos.length} video mới nhất.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Chưa kết nối được kênh YouTube.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async (source: YouTubeSource) => {
    setRefreshingId(source.id);
    setFeedback(null);
    try {
      const target = source.channelId || source.playlistId || source.inputUrl;
      const res = await fetch(`/api/youtube/feed?input=${encodeURIComponent(target)}`);
      const data = (await res.json()) as FeedApiResponse;
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Không làm mới được kênh.');
      }
      onRefreshSource({
        ...source,
        authorName: data.authorName || source.authorName,
        playlistId: data.playlistId || source.playlistId,
        channelId: data.channelId || source.channelId,
        videos: data.videos.map((v) => ({ ...v, sourceId: source.id })),
        updatedAt: new Date().toLocaleString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          day: '2-digit',
          month: '2-digit',
        }),
      });
      setFeedback({
        type: 'ok',
        text: `Đã cập nhật ${data.videos.length} video từ "${source.label}".`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Lỗi cập nhật danh sách video.',
      });
    } finally {
      setRefreshingId(null);
    }
  };

  const loopSource = activeSource?.playlistId
    ? activeSource
    : sources.find((s) => Boolean(s.playlistId)) || null;

  return (
    <div className="space-y-8">
      {/* Top Bar: Mode Switch + Global YouTube Search + Auto Vietnamese On-Screen Keyboard */}
      <section
        ref={searchAreaRef}
        className="rounded-2xl border border-white/[0.08] bg-[#141418] p-5 lg:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="inline-flex rounded-xl border border-white/[0.07] bg-[#0C0C0F] p-1 self-start">
            <button
              type="button"
              onClick={() => {
                setMode('hospital');
                setShowKeyboard(false);
              }}
              className={`tv-focusable inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                mode === 'hospital'
                  ? 'bg-white text-[#09090B]'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Youtube className="h-4 w-4" />
              <span>Kênh Bệnh viện</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('search');
                if (!searchInput.trim() && searchResults.length === 0) {
                  setShowKeyboard(true);
                  window.setTimeout(() => searchInputRef.current?.focus(), 60);
                }
              }}
              className={`tv-focusable inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                mode === 'search'
                  ? 'bg-white text-[#09090B]'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <Search className="h-4 w-4" />
              <span>Tìm kiếm mở rộng</span>
            </button>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-1 items-center gap-2 lg:max-w-2xl"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                ref={searchInputRef}
                type="text"
                lang="vi"
                inputMode="text"
                enterKeyHint="search"
                autoComplete="off"
                value={searchInput}
                onFocus={() => {
                  setMode('search');
                  setShowKeyboard(true);
                }}
                onClick={() => {
                  setMode('search');
                  setShowKeyboard(true);
                }}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Chạm để gõ tiếng Việt tìm chương trình YouTube..."
                className="h-11 w-full rounded-lg border border-white/12 bg-[#0C0C0F] pl-10 pr-9 text-sm text-white placeholder:text-zinc-500 focus:border-[#FF4E45] focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Xóa từ khóa"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-zinc-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setMode('search');
                setShowKeyboard((open) => !open);
              }}
              title={showKeyboard ? 'Ẩn bàn phím tiếng Việt' : 'Hiện bàn phím tiếng Việt'}
              aria-label={showKeyboard ? 'Ẩn bàn phím tiếng Việt' : 'Hiện bàn phím tiếng Việt'}
              className={`tv-focusable inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                showKeyboard
                  ? 'border-[#FF4E45]/50 bg-[#E61E2A]/20 text-[#FF8079]'
                  : 'border-white/12 bg-[#0C0C0F] text-zinc-300 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              <Keyboard className="h-4 w-4" />
            </button>

            <button
              type="submit"
              disabled={searching || !searchInput.trim()}
              className="tv-focusable inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#E61E2A] px-5 text-sm font-semibold text-white hover:bg-[#CC1823] disabled:opacity-50 whitespace-nowrap"
            >
              {searching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              <span>Tìm</span>
            </button>
          </form>
        </div>

        {/* Auto Show/Hide Vietnamese On-Screen Keyboard */}
        {showKeyboard && (
          <VietnameseKeyboard
            value={searchInput}
            onChange={(nextVal) => setSearchInput(nextVal)}
            onSubmit={() => {
              if (searchInput.trim()) {
                void runSearch(searchInput, searchSort);
              } else {
                setShowKeyboard(false);
              }
            }}
            onClose={() => {
              setShowKeyboard(false);
              searchInputRef.current?.blur();
            }}
          />
        )}
      </section>

      {/* EXPANDED YOUTUBE SEARCH MODE */}
      {mode === 'search' && (
        <section className="space-y-6">
          {/* Quick Topic Presets & Sort */}
          <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#141418] p-5 lg:p-6">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-white">
                  Khám phá & tìm chương trình YouTube
                </h2>
                <p className="mt-1 text-sm text-zinc-400">
                  Tìm kiếm trực tiếp mọi video, chương trình thời sự, âm nhạc, sức khỏe hoặc giải trí khác trên YouTube để phát ngay trên Tivi.
                </p>
              </div>
              {searchResults.length > 0 && (
                <button
                  type="button"
                  onClick={() => onPlayVideo(searchResults[0], searchResults, null)}
                  className="tv-focusable inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-[#E61E2A] px-4 text-sm font-semibold text-white hover:bg-[#CC1823] whitespace-nowrap"
                >
                  <Repeat className="h-4 w-4" />
                  <span>Phát liên tục ({searchResults.length} video)</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-4">
              <div className="flex flex-wrap items-center gap-2">
                {QUICK_TOPICS.map((topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => void runSearch(topic, searchSort)}
                    className="tv-focusable rounded-lg border border-white/[0.08] bg-[#0C0C0F] px-3 py-2 text-xs font-medium text-zinc-300 hover:border-white/25 hover:text-white transition-colors"
                  >
                    {topic}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0C0C0F] p-1">
                {(
                  [
                    { id: 'relevance', label: 'Liên quan' },
                    { id: 'date', label: 'Mới nhất' },
                    { id: 'views', label: 'Xem nhiều' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSortChange(opt.id)}
                    className={`tv-focusable rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      searchSort === opt.id
                        ? 'bg-white text-[#09090B]'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {recentSearches.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-zinc-500">
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>Gần đây:</span>
                {recentSearches.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => void runSearch(item, searchSort)}
                    className="tv-focusable rounded-md bg-white/[0.05] px-2.5 py-1 text-zinc-300 hover:bg-white/[0.12] hover:text-white"
                  >
                    {item}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setRecentSearches([])}
                  className="ml-1 text-zinc-500 hover:text-zinc-300 underline-offset-2 hover:underline"
                >
                  Xóa lịch sử
                </button>
              </div>
            )}
          </div>

          {/* Search Error */}
          {searchError && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              {searchError}
            </div>
          )}

          {/* Loading State */}
          {searching && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#141418] py-16 text-zinc-400">
              <Loader2 className="h-7 w-7 animate-spin text-[#FF4E45]" />
              <p className="mt-3 text-sm">
                Đang tìm kiếm “{searchInput.trim() || submittedQuery}” trên YouTube...
              </p>
            </div>
          )}

          {/* Search Results Grid */}
          {!searching && searchResults.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-sm text-zinc-400">
                <span>
                  Kết quả cho{' '}
                  <span className="font-semibold text-white">“{submittedQuery}”</span>
                </span>
                <span className="font-mono-tabular">{searchResults.length} video</span>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {searchResults.map((vid) => (
                  <div
                    key={vid.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onPlayVideo(vid, searchResults, null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onPlayVideo(vid, searchResults, null);
                      }
                    }}
                    className="tv-focusable group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#141418] text-left cursor-pointer hover:border-white/25"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-[#1D1D23]">
                      <img
                        src={vid.thumbnailUrl}
                        alt={vid.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                      {vid.isLive ? (
                        <span className="absolute bottom-2 right-2 rounded bg-[#E61E2A] px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white">
                          TRỰC TIẾP
                        </span>
                      ) : vid.duration ? (
                        <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-mono-tabular font-medium text-white">
                          {vid.duration}
                        </span>
                      ) : null}
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E61E2A] text-white shadow-xl">
                          <Play className="h-5 w-5 fill-current ml-0.5" />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-zinc-100">
                        {vid.title}
                      </h3>
                      <div className="mt-3 space-y-1 text-[12px] text-zinc-500">
                        <div className="truncate text-zinc-400">{vid.author}</div>
                        <div className="flex items-center gap-2 font-mono-tabular">
                          {vid.viewCountText && <span>{vid.viewCountText}</span>}
                          {vid.viewCountText && vid.publishedText && (
                            <span aria-hidden="true">·</span>
                          )}
                          {vid.publishedText && <span>{vid.publishedText}</span>}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Initial Empty State in Search Mode */}
          {!searching && !searchError && searchResults.length === 0 && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#141418] py-16 px-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E61E2A]/15 text-[#FF4E45]">
                <Search className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-white">
                {submittedQuery
                  ? `Không tìm thấy video phù hợp với “${submittedQuery}”`
                  : 'Nhập từ khóa hoặc chọn chủ đề gợi ý'}
              </h3>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-zinc-400">
                Chọn nhanh một chủ đề phía trên như Thời sự VTV, Sức khỏe & Y tế, Nhạc nhẹ phòng chờ hoặc gõ tên chương trình bất kỳ để xem ngay trên Tivi.
              </p>
            </div>
          )}
        </section>
      )}

      {/* HOSPITAL CHANNEL MODE */}
      {mode === 'hospital' && (
        <>
          <section className="rounded-2xl border border-white/[0.08] bg-[#141418] p-6 lg:p-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-xl">
                <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-[#FF4E45]">
                  <Youtube className="h-5 w-5" />
                  <span>Kênh YouTube Bệnh viện</span>
                  {lastAutoSync && (
                    <>
                      <span aria-hidden="true" className="text-zinc-600">·</span>
                      <span className="text-xs font-normal text-zinc-400">
                        Cập nhật lúc {lastAutoSync}
                      </span>
                    </>
                  )}
                </div>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white">
                  Video sức khỏe chính thức từ VPMED
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                  Các chương trình tư vấn, hướng dẫn khám chữa bệnh và chăm sóc sức khỏe từ Bệnh viện Đa khoa Tân Hưng.
                </p>
              </div>

              {allVideos.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onPlayVideo(
                      allVideos[0],
                      allVideos,
                      loopSource?.playlistId ?? null
                    )
                  }
                  className="tv-focusable inline-flex h-12 shrink-0 items-center gap-2.5 rounded-lg bg-[#E61E2A] px-5 text-sm font-semibold text-white hover:bg-[#CC1823] whitespace-nowrap self-start sm:self-center"
                >
                  <Repeat className="h-4 w-4" />
                  <span>Phát TV liên tục ({allVideos.length} video)</span>
                </button>
              )}
            </div>

            {adminUnlocked && (
              <>
                <form
                  onSubmit={handleSubmit}
                  className="mt-6 grid grid-cols-1 gap-3 border-t border-white/[0.07] pt-6 md:grid-cols-12"
                >
                  <div className="md:col-span-3">
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Tên hiển thị (tùy chọn)
                    </label>
                    <input
                      type="text"
                      value={labelInput}
                      onChange={(e) => setLabelInput(e.target.value)}
                      placeholder="Bệnh viện VPMED Tân Hưng"
                      className="h-11 w-full rounded-lg border border-white/12 bg-[#0C0C0F] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#FF4E45] focus:outline-none"
                    />
                  </div>

                  <div className="md:col-span-6">
                    <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                      Link kênh, @tên_tài_khoản, mã UC..., danh sách phát hoặc link video
                    </label>
                    <input
                      type="text"
                      required
                      value={channelInput}
                      onChange={(e) => setChannelInput(e.target.value)}
                      placeholder="https://www.youtube.com/@vpmedhospital hoặc link video"
                      className="h-11 w-full rounded-lg border border-white/12 bg-[#0C0C0F] px-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#FF4E45] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-end md:col-span-3">
                    <button
                      type="submit"
                      disabled={loading}
                      className="tv-focusable inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-white text-[#09090B] px-4 text-sm font-semibold hover:bg-zinc-200 disabled:opacity-60 whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{loading ? 'Đang kết nối...' : 'Thêm kênh YouTube'}</span>
                    </button>
                  </div>
                </form>

                {feedback && (
                  <div
                    className={`mt-4 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm ${
                      feedback.type === 'ok'
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                        : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                    }`}
                  >
                    {feedback.type === 'ok' && <Check className="h-4 w-4 shrink-0" />}
                    <span>{feedback.text}</span>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Connected Accounts / Channels Bar */}
          {sources.length > 0 && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar rounded-xl bg-[#141418] p-1 border border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setActiveSourceId('all')}
                    className={`tv-focusable rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      activeSourceId === 'all'
                        ? 'bg-white text-[#09090B]'
                        : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    Tất cả kênh ({sources.length})
                  </button>
                  {sources.map((src) => (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => setActiveSourceId(src.id)}
                      className={`tv-focusable rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                        activeSourceId === src.id
                          ? 'bg-white text-[#09090B]'
                          : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                      }`}
                    >
                      {src.label} ({src.videos.length})
                    </button>
                  ))}
                </div>

                {activeSource && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={refreshingId === activeSource.id}
                      onClick={() => handleRefresh(activeSource)}
                      className="tv-focusable inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/[0.07] px-3 text-xs font-medium text-zinc-200 hover:bg-white/[0.14] disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          refreshingId === activeSource.id ? 'animate-spin' : ''
                        }`}
                      />
                      <span>Làm mới video</span>
                    </button>
                    {adminUnlocked && (
                      <button
                        type="button"
                        onClick={() => {
                          onRemoveSource(activeSource.id);
                          setActiveSourceId('all');
                        }}
                        className="tv-focusable inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/[0.07] px-3 text-xs font-medium text-zinc-300 hover:bg-red-500/20 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Gỡ kênh</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Videos Grid */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {allVideos.map((vid) => (
                  <div
                    key={vid.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onPlayVideo(vid, allVideos, null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onPlayVideo(vid, allVideos, null);
                      }
                    }}
                    className="tv-focusable group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#141418] text-left cursor-pointer hover:border-white/25"
                  >
                    <div className="relative aspect-video w-full overflow-hidden bg-[#1D1D23]">
                      <img
                        src={vid.thumbnailUrl}
                        alt={vid.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E61E2A] text-white shadow-xl">
                          <Play className="h-5 w-5 fill-current ml-0.5" />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-zinc-100">
                        {vid.title}
                      </h3>
                      <div className="mt-3 flex items-center gap-2 text-[12px] text-zinc-500">
                        <span className="truncate">{vid.author}</span>
                        {vid.publishedAt && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular shrink-0">
                              {formatViDate(vid.publishedAt)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Clean Empty State */}
          {sources.length === 0 && (
            <section className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#141418] py-16 px-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E61E2A]/15 text-[#FF4E45]">
                <Youtube className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-white">
                Chưa liên kết tài khoản YouTube bệnh viện
              </h3>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-zinc-400">
                Dán đường dẫn kênh YouTube (dạng <span className="font-mono-tabular text-zinc-200">youtube.com/@tenkenh</span> hoặc <span className="font-mono-tabular text-zinc-200">youtube.com/channel/UC...</span>) vào ô phía trên để tải danh sách video sức khỏe của bệnh viện về trình chiếu trên Tivi Xiaomi.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
