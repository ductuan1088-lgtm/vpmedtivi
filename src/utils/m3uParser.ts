import { BACKDROP_IMAGES } from '../data/channels';
import { ChannelCategory, TvChannel } from '../types/tv';

function inferCategory(group: string, name: string): {
  category: Exclude<ChannelCategory, 'all'>;
  categoryLabel: string;
  backdropUrl: string;
  accentColor: string;
} {
  const hay = `${group} ${name}`.toLowerCase();

  if (hay.includes('vtv')) {
    return {
      category: 'vtv',
      categoryLabel: 'VTV Quốc gia',
      backdropUrl: BACKDROP_IMAGES.hero,
      accentColor: '#DC2626',
    };
  }
  if (hay.includes('sport') || hay.includes('thể thao') || hay.includes('bóng đá') || hay.includes('k+')) {
    return {
      category: 'sports',
      categoryLabel: 'Thể thao',
      backdropUrl: BACKDROP_IMAGES.sports,
      accentColor: '#10B981',
    };
  }
  if (hay.includes('news') || hay.includes('tin') || hay.includes('thời sự') || hay.includes('quốc hội') || hay.includes('antv') || hay.includes('vtc')) {
    return {
      category: 'news',
      categoryLabel: 'Thời sự & Chính luận',
      backdropUrl: BACKDROP_IMAGES.news,
      accentColor: '#0284C7',
    };
  }
  if (hay.includes('movie') || hay.includes('phim') || hay.includes('entertainment') || hay.includes('giải trí') || hay.includes('htv7') || hay.includes('thvl') || hay.includes('sctv')) {
    return {
      category: 'entertainment',
      categoryLabel: 'Phim & Giải trí',
      backdropUrl: BACKDROP_IMAGES.cinema,
      accentColor: '#D97706',
    };
  }
  if (hay.includes('nhk') || hay.includes('cnn') || hay.includes('bbc') || hay.includes('dw') || hay.includes('france') || hay.includes('international') || hay.includes('quốc tế')) {
    return {
      category: 'international',
      categoryLabel: 'Quốc tế',
      backdropUrl: BACKDROP_IMAGES.nature,
      accentColor: '#64748B',
    };
  }
  return {
    category: 'local',
    categoryLabel: 'Địa phương',
    backdropUrl: BACKDROP_IMAGES.nature,
    accentColor: '#0891B2',
  };
}

function makeShortCode(name: string): string {
  const cleaned = name
    .replace(/\(.*?\)|\[.*?\]/g, '')
    .replace(/\b(HD|FHD|4K|SD|VN)\b/gi, '')
    .trim();
  const compact = cleaned.replace(/\s+/g, '');
  if (compact.length <= 5) return compact.toUpperCase() || 'TV';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return words
      .slice(0, 4)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
  }
  return compact.slice(0, 4).toUpperCase();
}

function inferQuality(name: string): TvChannel['quality'] {
  const upper = name.toUpperCase();
  if (upper.includes('4K') || upper.includes('UHD')) return '4K';
  if (upper.includes('FHD') || upper.includes('1080')) return 'FHD';
  if (upper.includes('HD') || upper.includes('720')) return 'HD';
  return 'SD';
}

export function parseM3U(
  content: string,
  sourceName: string,
  startingNumber = 100
): TvChannel[] {
  const lines = content.replace(/\r/g, '').split('\n');
  const channels: TvChannel[] = [];
  let pendingMeta: {
    name: string;
    logo?: string;
    group: string;
    id?: string;
  } | null = null;

  let seq = startingNumber;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      const logoMatch = line.match(/tvg-logo="([^"]*)"/i);
      const groupMatch = line.match(/group-title="([^"]*)"/i);
      const idMatch = line.match(/tvg-id="([^"]*)"/i);
      const commaIdx = line.lastIndexOf(',');
      const displayName = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : 'Kênh IPTV';

      pendingMeta = {
        name: displayName || 'Kênh IPTV',
        logo: logoMatch?.[1]?.trim() || undefined,
        group: groupMatch?.[1]?.trim() || sourceName,
        id: idMatch?.[1]?.trim() || undefined,
      };
      continue;
    }

    if (line.startsWith('#')) {
      continue;
    }

    if (/^https?:\/\//i.test(line)) {
      const name = pendingMeta?.name || `Kênh ${seq}`;
      const group = pendingMeta?.group || sourceName;
      const mapped = inferCategory(group, name);
      const slug = (pendingMeta?.id || name)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 28);

      channels.push({
        id: `m3u-${slug || 'ch'}-${seq}`,
        number: seq,
        name: name.replace(/\s*\(\d+p\)\s*/i, ' ').trim(),
        shortCode: makeShortCode(name),
        category: mapped.category,
        categoryLabel: mapped.categoryLabel,
        quality: inferQuality(name),
        region: sourceName,
        accentColor: mapped.accentColor,
        logoUrl: pendingMeta?.logo,
        backdropUrl: mapped.backdropUrl,
        streamUrl: line,
        description: `Luồng trực tiếp từ danh sách "${sourceName}".`,
        isCustom: true,
        sourceName,
      });

      seq += 1;
      pendingMeta = null;
    }
  }

  return channels;
}

export function exportChannelsToM3U(channels: TvChannel[]): string {
  const header = '#EXTM3U\n';
  const body = channels
    .map((ch) => {
      const logo = ch.logoUrl ? ` tvg-logo="${ch.logoUrl}"` : '';
      return `#EXTINF:-1 tvg-id="${ch.id}" group-title="${ch.categoryLabel}"${logo},${ch.name}\n${ch.streamUrl}`;
    })
    .join('\n');
  return header + body + '\n';
}
