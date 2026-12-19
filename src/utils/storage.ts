import {
  AppSettings,
  PlaylistSource,
  TvChannel,
  WatchHistoryItem,
  YouTubeSource,
} from '../types/tv';

const KEYS = {
  favorites: 'xemtv_favorites_v1',
  history: 'xemtv_history_v1',
  customChannels: 'xemtv_custom_channels_v1',
  playlists: 'xemtv_playlists_v1',
  settings: 'xemtv_settings_v1',
  lastChannelId: 'xemtv_last_channel_v1',
  youtubeSources: 'vpmed_youtube_sources_v1',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  overscanSafe: false,
  aspectRatio: 'auto',
  defaultQuality: 'auto',
  autoPlayLast: false,
  showRemotePad: false,
  volume: 0.9,
  muted: false,
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota or private mode fallback
  }
}

export function loadFavorites(): string[] {
  return safeRead<string[]>(KEYS.favorites, ['vtv1-hd', 'vtv3-hd', 'htv7-hd', 'nhk-world']);
}

export function saveFavorites(ids: string[]): void {
  safeWrite(KEYS.favorites, ids);
}

export function loadHistory(): WatchHistoryItem[] {
  return safeRead<WatchHistoryItem[]>(KEYS.history, []);
}

export function saveHistory(items: WatchHistoryItem[]): void {
  safeWrite(KEYS.history, items.slice(0, 20));
}

export function loadCustomChannels(): TvChannel[] {
  return safeRead<TvChannel[]>(KEYS.customChannels, []);
}

export function saveCustomChannels(channels: TvChannel[]): void {
  safeWrite(KEYS.customChannels, channels);
}

export function loadPlaylists(): PlaylistSource[] {
  return safeRead<PlaylistSource[]>(KEYS.playlists, []);
}

export function savePlaylists(sources: PlaylistSource[]): void {
  safeWrite(KEYS.playlists, sources);
}

export function loadSettings(): AppSettings {
  return { ...DEFAULT_SETTINGS, ...safeRead<Partial<AppSettings>>(KEYS.settings, {}) };
}

export function saveSettings(settings: AppSettings): void {
  safeWrite(KEYS.settings, settings);
}

export function loadLastChannelId(): string | null {
  return safeRead<string | null>(KEYS.lastChannelId, null);
}

export function saveLastChannelId(channelId: string): void {
  safeWrite(KEYS.lastChannelId, channelId);
}

export const DEFAULT_VPMED_YOUTUBE_CHANNEL: YouTubeSource = {
  id: 'vpmed-official-yt',
  type: 'channel',
  label: 'Bệnh viện VPMED Tân Hưng',
  inputUrl: 'https://www.youtube.com/@vpmedhospital',
  channelId: 'UCpplFJQTJDyZTFgo_Zq48DQ',
  playlistId: 'UUpplFJQTJDyZTFgo_Zq48DQ',
  authorName: 'Bệnh viện VPMED Tân Hưng',
  videos: [
    {
      id: 'FbDVqHCpkW8',
      title: 'TỪ CHƯA THỂ TỰ ĐI LẠI ĐẾN BỎ NẠNG SAU 10 NGÀY',
      publishedAt: new Date().toISOString(),
      thumbnailUrl: 'https://i.ytimg.com/vi/FbDVqHCpkW8/hqdefault.jpg',
      author: 'Bệnh viện VPMED Tân Hưng',
      description: 'Video thực tế từ kênh chính thức Bệnh viện VPMED Tân Hưng.',
      url: 'https://www.youtube.com/watch?v=FbDVqHCpkW8',
      sourceId: 'vpmed-official-yt',
    },
  ],
  updatedAt: 'Đang đồng bộ...',
};

export function loadYouTubeSources(): YouTubeSource[] {
  const saved = safeRead<YouTubeSource[]>(KEYS.youtubeSources, []);
  if (saved.length > 0) return saved;
  return [DEFAULT_VPMED_YOUTUBE_CHANNEL];
}

export function saveYouTubeSources(sources: YouTubeSource[]): void {
  safeWrite(KEYS.youtubeSources, sources);
}
