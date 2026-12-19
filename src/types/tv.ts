export type ChannelCategory =
  | 'all'
  | 'vtv'
  | 'news'
  | 'sports'
  | 'entertainment'
  | 'local'
  | 'international';

export type NavTab = 'live' | 'youtube' | 'favorites' | 'playlists' | 'guide';

export type AspectRatioMode = 'auto' | '16:9' | '4:3' | 'cover';

export type QualityPreference = 'auto' | '1080' | '720' | '480';

export interface EpgSlot {
  startHour: number;
  startMinute: number;
  durationMinutes: number;
  title: string;
  description: string;
}

export interface TvChannel {
  id: string;
  number: number;
  name: string;
  shortCode: string;
  category: Exclude<ChannelCategory, 'all'>;
  categoryLabel: string;
  quality: '4K' | 'FHD' | 'HD' | 'SD';
  region: string;
  accentColor: string;
  logoUrl?: string;
  backdropUrl: string;
  streamUrl: string;
  backupUrls?: string[];
  description: string;
  isCustom?: boolean;
  sourceName?: string;
  schedule?: EpgSlot[];
}

export interface PlaylistSource {
  id: string;
  name: string;
  url: string;
  channelCount: number;
  updatedAt: string;
}

export interface WatchHistoryItem {
  channelId: string;
  watchedAt: number;
}

export interface AppSettings {
  overscanSafe: boolean;
  aspectRatio: AspectRatioMode;
  defaultQuality: QualityPreference;
  autoPlayLast: boolean;
  showRemotePad: boolean;
  volume: number;
  muted: boolean;
}

export interface CategoryMeta {
  id: ChannelCategory;
  label: string;
}

export interface YouTubeVideo {
  id: string;
  title: string;
  publishedAt: string;
  thumbnailUrl: string;
  author: string;
  description: string;
  url: string;
  sourceId: string;
  duration?: string;
  publishedText?: string;
  viewCountText?: string;
  isLive?: boolean;
}

export interface YouTubeSource {
  id: string;
  type: 'channel' | 'playlist' | 'video';
  label: string;
  inputUrl: string;
  channelId?: string;
  playlistId?: string;
  authorName: string;
  videos: YouTubeVideo[];
  updatedAt: string;
}
