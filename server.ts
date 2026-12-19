import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { Readable } from 'node:stream';
import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts[0] === 0 || parts[0] === 10 || parts[0] === 127) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    if (parts[0] >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80')) return true;
    if (lower.startsWith('::ffff:')) {
      return isPrivateIp(lower.slice(7));
    }
    return false;
  }
  return true;
}

async function assertSafeUrl(raw: string): Promise<URL> {
  const parsed = new URL(raw);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Unsupported protocol');
  }
  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Blocked hostname');
  }

  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error('Blocked private IP');
    }
    return parsed;
  }

  const resolved = await dns.lookup(hostname, { all: true });
  if (resolved.length === 0) {
    throw new Error('Host lookup failed');
  }
  for (const entry of resolved) {
    if (isPrivateIp(entry.address)) {
      throw new Error('Blocked resolved private IP');
    }
  }
  return parsed;
}

async function fetchWithSafeRedirects(
  targetUrl: string,
  headers: Record<string, string>,
  signal: AbortSignal,
  maxRedirects = 5
): Promise<{ response: globalThis.Response; finalUrl: string }> {
  let current = targetUrl;
  for (let i = 0; i <= maxRedirects; i++) {
    const safeUrl = await assertSafeUrl(current);
    const res = await fetch(safeUrl.toString(), {
      method: 'GET',
      headers,
      redirect: 'manual',
      signal,
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) {
        return { response: res, finalUrl: safeUrl.toString() };
      }
      current = new URL(loc, safeUrl).toString();
      continue;
    }

    return { response: res, finalUrl: safeUrl.toString() };
  }
  throw new Error('Too many redirects');
}

function rewritePlaylist(content: string, baseUrl: string): string {
  const wrap = (uri: string) => {
    const trimmed = uri.trim();
    if (!trimmed || trimmed.startsWith('data:')) return uri;
    try {
      const abs = new URL(trimmed, baseUrl).toString();
      return `/api/hls?url=${encodeURIComponent(abs)}`;
    } catch {
      return uri;
    }
  };

  return content
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith('#')) {
        return line.replace(/URI="([^"]+)"/g, (_match, uri: string) => {
          return `URI="${wrap(uri)}"`;
        });
      }
      return wrap(trimmed);
    })
    .join('\n');
}

const REMOTE_PLAYLIST_SOURCES = [
  'https://raw.githubusercontent.com/khanh71/All-In-One-IPTV/main/http-iptv.m3u',
  'https://iptv-org.github.io/iptv/countries/vn.m3u',
] as const;

let cachedVtvDirectory: {
  fetchedAt: number;
  byKey: Map<string, string[]>;
} | null = null;

function normalizeChannelKey(name: string): string | null {
  const m = name.toUpperCase().match(/\bVTV\s*(10|[1-9])\b/);
  if (!m) return null;
  return `VTV${m[1]}`;
}

async function getDiscoveredVtvUrls(channelKey: string): Promise<string[]> {
  const now = Date.now();
  if (cachedVtvDirectory && now - cachedVtvDirectory.fetchedAt < 15 * 60 * 1000) {
    return cachedVtvDirectory.byKey.get(channelKey) ?? [];
  }

  const byKey = new Map<string, string[]>();
  const addUrl = (key: string, url: string) => {
    if (!/^https?:\/\//i.test(url)) return;
    const list = byKey.get(key) ?? [];
    if (!list.includes(url)) list.push(url);
    byKey.set(key, list);
  };

  await Promise.all(
    REMOTE_PLAYLIST_SOURCES.map(async (sourceUrl) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const res = await fetch(sourceUrl, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Linux; Android 11; MiTV-MSSP3) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          },
          signal: controller.signal,
        });
        if (!res.ok) return;
        const text = await res.text();
        const lines = text.split(/\r?\n/);
        for (let i = 0; i < lines.length; i++) {
          if (!lines[i].startsWith('#EXTINF')) continue;
          const title = lines[i].split(',').pop()?.trim() || '';
          const key = normalizeChannelKey(title);
          if (!key) continue;
          for (let j = i + 1; j < Math.min(i + 5, lines.length); j++) {
            const candidate = lines[j].trim();
            if (/^https?:\/\//i.test(candidate)) {
              addUrl(key, candidate);
              break;
            }
          }
        }
      } catch {
        // Ignore individual remote playlist fetch errors
      } finally {
        clearTimeout(timer);
      }
    })
  );

  cachedVtvDirectory = { fetchedAt: now, byKey };
  return byKey.get(channelKey) ?? [];
}

function isNoSignalPlaceholder(url: string, content?: string): boolean {
  if (/no[-_]?signal/i.test(url)) return true;
  if (content && /no[-_]?signal/i.test(content)) return true;
  return false;
}

function hasUnsupportedDrm(content: string): boolean {
  return /#EXT-X-KEY[^\n]*(SAMPLE-AES|FAIRPLAY|WIDEVINE|PLAYREADY)|urn:uuid:/i.test(content);
}

async function hasPlayableStreamData(targetUrl: string, timeoutMs = 4500): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const headers: Record<string, string> = {
    'User-Agent':
      'Mozilla/5.0 (Linux; Android 11; MiTV-MSSP3) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    Accept: '*/*',
  };

  try {
    const { response, finalUrl } = await fetchWithSafeRedirects(
      targetUrl,
      headers,
      controller.signal,
      4
    );
    if (!response.ok || isNoSignalPlaceholder(finalUrl)) {
      return false;
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    const isDirectVideo =
      contentType.startsWith('video/') ||
      /\.(mp4|webm|mkv)(\?|$)/i.test(finalUrl);

    if (isDirectVideo) {
      if (!response.body) return false;
      const reader = response.body.getReader();
      const { value, done } = await reader.read();
      await reader.cancel().catch(() => {});
      return !done && Boolean(value && value.byteLength > 0);
    }

    const manifest = await response.text();
    if (
      !manifest.trimStart().startsWith('#EXTM3U') ||
      isNoSignalPlaceholder(finalUrl, manifest) ||
      hasUnsupportedDrm(manifest)
    ) {
      return false;
    }

    const lines = manifest
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#'));

    if (lines.length === 0) return false;

    const firstChildUrl = new URL(lines[0], finalUrl).toString();
    if (isNoSignalPlaceholder(firstChildUrl)) return false;

    const childRes = await fetchWithSafeRedirects(firstChildUrl, headers, controller.signal, 4);
    if (!childRes.response.ok || isNoSignalPlaceholder(childRes.finalUrl)) {
      return false;
    }

    const childType = (childRes.response.headers.get('content-type') || '').toLowerCase();
    const looksLikeSubPlaylist =
      childRes.finalUrl.toLowerCase().includes('.m3u8') ||
      childType.includes('mpegurl') ||
      childType.includes('m3u');

    if (looksLikeSubPlaylist) {
      const subText = await childRes.response.text();
      if (
        !subText.trimStart().startsWith('#EXTM3U') ||
        isNoSignalPlaceholder(childRes.finalUrl, subText) ||
        hasUnsupportedDrm(subText)
      ) {
        return false;
      }
      const segLine = subText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l && !l.startsWith('#'));
      if (!segLine) return false;

      const segUrl = new URL(segLine, childRes.finalUrl).toString();
      if (isNoSignalPlaceholder(segUrl)) return false;
      const segRes = await fetchWithSafeRedirects(segUrl, headers, controller.signal, 4);
      if (!segRes.response.ok || !segRes.response.body) return false;
      const reader = segRes.response.body.getReader();
      const { value, done } = await reader.read();
      await reader.cancel().catch(() => {});
      return !done && Boolean(value && value.byteLength > 0);
    }

    if (!childRes.response.body) return false;
    const reader = childRes.response.body.getReader();
    const { value, done } = await reader.read();
    await reader.cancel().catch(() => {});
    return !done && Boolean(value && value.byteLength > 0);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.post('/api/hls/select', express.json({ limit: '16kb' }), async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const body = req.body as { urls?: unknown; channelName?: unknown } | undefined;
    const rawList = Array.isArray(body?.urls) ? body.urls : [];
    const urls = Array.from(
      new Set(
        rawList
          .filter((u): u is string => typeof u === 'string' && u.length > 0 && u.length <= 2048)
          .map((u) => u.trim())
          .filter((u) => /^https?:\/\//i.test(u))
      )
    ).slice(0, 12);

    const channelName =
      typeof body?.channelName === 'string' ? body.channelName.slice(0, 100) : '';
    const vtvKey = normalizeChannelKey(channelName);

    // 1. Check all provided URLs in parallel, pick highest-priority working one
    if (urls.length > 0) {
      const results = await Promise.all(
        urls.map(async (url, idx) => ({
          url,
          idx,
          ok: await hasPlayableStreamData(url, 4500),
        }))
      );
      const firstGood = results.find((r) => r.ok);
      if (firstGood) {
        res.json({
          bestUrl: firstGood.url,
          index: firstGood.idx,
          discovered: false,
          checked: results.length,
        });
        return;
      }
    }

    // 2. If all provided URLs failed/empty for a VTV channel, auto-discover fresh backups
    if (vtvKey) {
      const existingSet = new Set(urls);
      const discoveredUrls = (await getDiscoveredVtvUrls(vtvKey))
        .filter((u) => !existingSet.has(u))
        .slice(0, 8);

      if (discoveredUrls.length > 0) {
        const extraResults = await Promise.all(
          discoveredUrls.map(async (url) => ({
            url,
            ok: await hasPlayableStreamData(url, 5000),
          }))
        );
        const found = extraResults.find((r) => r.ok);
        if (found) {
          res.json({
            bestUrl: found.url,
            index: -1,
            discovered: true,
            checked: urls.length + extraResults.length,
          });
          return;
        }
      }
    }

    res.status(404).json({
      error: 'Chưa tìm thấy luồng có dữ liệu video hoạt động.',
      checked: urls.length,
    });
  });

  app.options('/api/hls', (_req: Request, res: Response) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
    res.status(204).end();
  });

  app.get('/api/hls', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ error: 'Missing or invalid url parameter' });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    req.on('close', () => controller.abort());

    try {
      const headers: Record<string, string> = {
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 11; MiTV-MSSP3) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: '*/*',
      };
      if (typeof req.headers.range === 'string') {
        headers.Range = req.headers.range;
      }

      const { response, finalUrl } = await fetchWithSafeRedirects(
        rawUrl,
        headers,
        controller.signal
      );

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range');

      if (!response.ok && response.status !== 206) {
        res.status(response.status).send(`Upstream error: ${response.status}`);
        return;
      }

      if (isNoSignalPlaceholder(finalUrl)) {
        res.status(502).json({ error: 'Upstream returned a no-signal placeholder' });
        return;
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      const lowerUrl = finalUrl.toLowerCase();
      const looksLikePlaylist =
        lowerUrl.includes('.m3u8') ||
        lowerUrl.includes('.m3u') ||
        contentType.includes('mpegurl') ||
        contentType.includes('m3u');

      if (looksLikePlaylist) {
        const text = await response.text();
        if (isNoSignalPlaceholder(finalUrl, text)) {
          res.status(502).json({ error: 'Upstream playlist is a no-signal placeholder' });
          return;
        }
        if (text.trimStart().startsWith('#EXTM3U')) {
          const rewritten = rewritePlaylist(text, finalUrl);
          res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          res.status(200).send(rewritten);
          return;
        }
        // Not actually an M3U playlist — return raw text safely
        res.setHeader('Content-Type', contentType || 'text/plain; charset=utf-8');
        res.status(response.status).send(text);
        return;
      }

      // Binary media segment (.fmp4 / .m4s / .ts / .aac / key)
      if (contentType) {
        res.setHeader('Content-Type', contentType);
      } else if (lowerUrl.includes('.fmp4') || lowerUrl.includes('.m4s')) {
        res.setHeader('Content-Type', 'video/mp4');
      } else if (lowerUrl.includes('.ts')) {
        res.setHeader('Content-Type', 'video/mp2t');
      }

      const contentLength = response.headers.get('content-length');
      if (contentLength) res.setHeader('Content-Length', contentLength);
      const contentRange = response.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);
      res.setHeader('Cache-Control', 'public, max-age=30');
      res.status(response.status);

      if (response.body) {
        const nodeStream = Readable.fromWeb(
          response.body as unknown as import('node:stream/web').ReadableStream
        );
        nodeStream.on('error', () => {
          if (!res.headersSent) res.status(502).end();
          else res.end();
        });
        nodeStream.pipe(res);
      } else {
        res.end();
      }
    } catch (err) {
      if (!res.headersSent) {
        const msg = err instanceof Error ? err.message : 'Proxy error';
        res.status(msg.startsWith('Blocked') ? 403 : 502).json({ error: msg });
      }
    } finally {
      clearTimeout(timeout);
    }
  });

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)));
}

function parseYouTubeRss(xml: string, fallbackAuthor: string) {
  const feedTitleMatch = xml.match(/<feed[^>]*>[\s\S]*?<title>([\s\S]*?)<\/title>/i);
  const feedChannelIdMatch = xml.match(/<yt:channelId>([\s\S]*?)<\/yt:channelId>/i);
  const authorName = decodeXmlEntities(
    (feedTitleMatch?.[1] || fallbackAuthor || 'Kênh YouTube').trim()
  );
  const channelId = feedChannelIdMatch?.[1]?.trim() || undefined;

  const entries: Array<{
    id: string;
    title: string;
    publishedAt: string;
    thumbnailUrl: string;
    author: string;
    description: string;
    url: string;
  }> = [];

  const entryRegex = /<entry>([\s\S]*?)<\/entry>/gi;
  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(xml)) !== null) {
    const block = match[1];
    const vidId = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/i)?.[1]?.trim();
    if (!vidId) continue;

    const rawTitle = block.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.trim() || 'Video YouTube';
    const publishedAt =
      block.match(/<published>([^<]+)<\/published>/i)?.[1]?.trim() || '';
    const entryAuthor =
      block.match(/<author>[\s\S]*?<name>([\s\S]*?)<\/name>/i)?.[1]?.trim() || authorName;
    const rawDesc =
      block.match(/<media:description>([\s\S]*?)<\/media:description>/i)?.[1]?.trim() || '';
    const thumb =
      block.match(/<media:thumbnail[^>]*url="([^"]+)"/i)?.[1]?.trim() ||
      `https://i.ytimg.com/vi/${vidId}/hqdefault.jpg`;

    entries.push({
      id: vidId,
      title: decodeXmlEntities(rawTitle),
      publishedAt,
      thumbnailUrl: thumb,
      author: decodeXmlEntities(entryAuthor),
      description: decodeXmlEntities(rawDesc).slice(0, 280),
      url: `https://www.youtube.com/watch?v=${vidId}`,
    });
  }

  return { authorName, channelId, videos: entries };
}

function isAllowedYouTubeHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === 'youtube.com' ||
    h === 'www.youtube.com' ||
    h === 'm.youtube.com' ||
    h === 'youtu.be'
  );
}

app.get('/api/youtube/feed', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const rawInput = typeof req.query.input === 'string' ? req.query.input.trim() : '';
  if (!rawInput || rawInput.length > 500) {
    res.status(400).json({ error: 'Vui lòng nhập đường dẫn kênh, @handle hoặc ID YouTube.' });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14000);

  try {
    const headers = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8',
    };

    // 1. Direct Channel ID (UC...)
    if (/^UC[a-zA-Z0-9_-]{20,}$/.test(rawInput)) {
      const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(rawInput)}`;
      const rssRes = await fetch(rssUrl, { headers, signal: controller.signal });
      if (!rssRes.ok) {
        res.status(404).json({ error: 'Không tìm thấy RSS kênh YouTube với mã kênh này.' });
        return;
      }
      const parsed = parseYouTubeRss(await rssRes.text(), rawInput);
      res.json({
        type: 'channel',
        channelId: rawInput,
        playlistId: rawInput.replace(/^UC/, 'UU'),
        authorName: parsed.authorName,
        videos: parsed.videos,
      });
      return;
    }

    // 2. Normalize handle (@name) or URL
    let targetUrlStr = rawInput;
    if (rawInput.startsWith('@')) {
      targetUrlStr = `https://www.youtube.com/${rawInput}`;
    } else if (!/^https?:\/\//i.test(rawInput)) {
      if (/^(PL|UU|OLAK|RD)[a-zA-Z0-9_-]{10,}$/.test(rawInput)) {
        const rssUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(rawInput)}`;
        const rssRes = await fetch(rssUrl, { headers, signal: controller.signal });
        if (!rssRes.ok) {
          res.status(404).json({ error: 'Không tải được danh sách phát YouTube này.' });
          return;
        }
        const parsed = parseYouTubeRss(await rssRes.text(), 'Danh sách phát');
        res.json({
          type: 'playlist',
          playlistId: rawInput,
          authorName: parsed.authorName,
          videos: parsed.videos,
        });
        return;
      }
      targetUrlStr = `https://www.youtube.com/@${rawInput.replace(/^\/+/, '')}`;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(targetUrlStr);
    } catch {
      res.status(400).json({ error: 'Đường dẫn YouTube không hợp lệ.' });
      return;
    }

    if (!isAllowedYouTubeHost(parsedUrl.hostname)) {
      res.status(400).json({ error: 'Chỉ hỗ trợ liên kết từ youtube.com hoặc youtu.be.' });
      return;
    }

    // 3. Single video URL (watch?v=... or youtu.be/... or /shorts/...)
    const videoId =
      parsedUrl.hostname.toLowerCase() === 'youtu.be'
        ? parsedUrl.pathname.replace(/^\/+/, '').split('/')[0]
        : parsedUrl.searchParams.get('v') ||
          parsedUrl.pathname.match(/\/(?:shorts|embed|live)\/([a-zA-Z0-9_-]{11})/)?.[1];

    const listId = parsedUrl.searchParams.get('list');

    if (listId && !videoId) {
      const rssUrl = `https://www.youtube.com/feeds/videos.xml?playlist_id=${encodeURIComponent(listId)}`;
      const rssRes = await fetch(rssUrl, { headers, signal: controller.signal });
      if (!rssRes.ok) {
        res.status(404).json({ error: 'Không tải được danh sách phát YouTube này.' });
        return;
      }
      const parsed = parseYouTubeRss(await rssRes.text(), 'Danh sách phát YouTube');
      res.json({
        type: 'playlist',
        playlistId: listId,
        authorName: parsed.authorName,
        videos: parsed.videos,
      });
      return;
    }

    if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
        `https://www.youtube.com/watch?v=${videoId}`
      )}&format=json`;
      const oRes = await fetch(oembedUrl, { headers, signal: controller.signal });
      if (!oRes.ok) {
        res.status(404).json({ error: 'Không lấy được thông tin video YouTube này.' });
        return;
      }
      const info = (await oRes.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      res.json({
        type: 'video',
        authorName: info.author_name || 'Video YouTube',
        videos: [
          {
            id: videoId,
            title: info.title || 'Video sức khỏe',
            publishedAt: new Date().toISOString(),
            thumbnailUrl:
              info.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
            author: info.author_name || 'YouTube',
            description: 'Video YouTube được thêm trực tiếp vào danh sách VPMED-TIVI.',
            url: `https://www.youtube.com/watch?v=${videoId}`,
          },
        ],
      });
      return;
    }

    // 4. Channel URL (/channel/UC..., /@handle, /c/..., /user/...)
    let channelId = parsedUrl.pathname.match(/\/channel\/(UC[a-zA-Z0-9_-]{20,})/)?.[1];
    if (!channelId) {
      const pageRes = await fetch(parsedUrl.toString(), {
        headers,
        redirect: 'follow',
        signal: controller.signal,
      });
      if (!pageRes.ok) {
        res.status(404).json({ error: 'Không truy cập được trang kênh YouTube này.' });
        return;
      }
      const html = await pageRes.text();
      channelId =
        html.match(/<meta\s+itemprop="(?:identifier|channelId)"\s+content="(UC[a-zA-Z0-9_-]{20,})"/i)?.[1] ||
        html.match(/"externalId"\s*:\s*"(UC[a-zA-Z0-9_-]{20,})"/i)?.[1] ||
        html.match(/"channelId"\s*:\s*"(UC[a-zA-Z0-9_-]{20,})"/i)?.[1] ||
        html.match(/channel_id=(UC[a-zA-Z0-9_-]{20,})/i)?.[1];
    }

    if (!channelId) {
      res.status(422).json({
        error:
          'Không tự nhận diện được mã kênh UC... từ đường dẫn này. Hãy thử dán link có dạng youtube.com/channel/UC... hoặc mã kênh UC.',
      });
      return;
    }

    const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
    const rssRes = await fetch(rssUrl, { headers, signal: controller.signal });
    if (!rssRes.ok) {
      res.status(502).json({ error: 'Kênh hợp lệ nhưng không tải được danh sách video RSS.' });
      return;
    }
    const parsed = parseYouTubeRss(await rssRes.text(), 'Kênh YouTube');
    res.json({
      type: 'channel',
      channelId,
      playlistId: channelId.replace(/^UC/, 'UU'),
      authorName: parsed.authorName,
      videos: parsed.videos,
    });
  } catch (err) {
    if (!res.headersSent) {
      const msg = err instanceof Error ? err.message : 'Lỗi kết nối YouTube';
      res.status(502).json({ error: `Chưa kết nối được YouTube: ${msg}` });
    }
  } finally {
    clearTimeout(timeout);
  }
});

app.get('/api/youtube/search', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!q || q.length > 160) {
    res.status(400).json({ error: 'Vui lòng nhập từ khóa tìm kiếm (tối đa 160 ký tự).' });
    return;
  }

  const sortParam = typeof req.query.sort === 'string' ? req.query.sort : 'relevance';
  // sp values from YouTube search: EgIQAQ== (videos), CAI= (upload date), CAM= (view count)
  const sp =
    sortParam === 'date'
      ? 'CAISAhAB'
      : sortParam === 'views'
      ? 'CAMSAhAB'
      : 'EgIQAQ%3D%3D';

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
      q
    )}&hl=vi&gl=VN&sp=${sp}`;
    const ytRes = await fetch(searchUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8',
      },
      signal: controller.signal,
    });

    if (!ytRes.ok) {
      res.status(502).json({ error: `YouTube trả về mã lỗi ${ytRes.status}.` });
      return;
    }

    const html = await ytRes.text();
    const match = html.match(/var ytInitialData = (\{.+?\});<\/script>/s);
    if (!match) {
      res.status(502).json({ error: 'Không đọc được dữ liệu tìm kiếm từ YouTube.' });
      return;
    }

    type YtTextObj = { simpleText?: string; runs?: Array<{ text?: string }> };
    type YtVideoRenderer = {
      videoId?: string;
      title?: YtTextObj;
      ownerText?: YtTextObj;
      lengthText?: YtTextObj;
      publishedTimeText?: YtTextObj;
      shortViewCountText?: YtTextObj;
      viewCountText?: YtTextObj;
      detailedMetadataSnippets?: Array<{ snippetText?: YtTextObj }>;
      badges?: Array<{ metadataBadgeRenderer?: { style?: string; label?: string } }>;
      thumbnail?: { thumbnails?: Array<{ url?: string }> };
    };
    type YtSectionItem = {
      videoRenderer?: YtVideoRenderer;
    };
    type YtSection = {
      itemSectionRenderer?: { contents?: YtSectionItem[] };
    };
    type YtInitialData = {
      contents?: {
        twoColumnSearchResultsRenderer?: {
          primaryContents?: {
            sectionListRenderer?: { contents?: YtSection[] };
          };
        };
      };
    };

    const readText = (obj?: YtTextObj): string => {
      if (!obj) return '';
      if (obj.simpleText) return obj.simpleText;
      if (Array.isArray(obj.runs)) return obj.runs.map((r) => r.text || '').join('');
      return '';
    };

    const data = JSON.parse(match[1]) as YtInitialData;
    const sections =
      data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
        ?.contents ?? [];

    const seen = new Set<string>();
    const videos: Array<{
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
    }> = [];

    for (const sec of sections) {
      const contents = sec.itemSectionRenderer?.contents ?? [];
      for (const item of contents) {
        const vr = item.videoRenderer;
        const vidId = vr?.videoId?.trim();
        if (!vidId || !/^[a-zA-Z0-9_-]{11}$/.test(vidId) || seen.has(vidId)) continue;
        seen.add(vidId);

        const title = readText(vr?.title).trim();
        if (!title) continue;

        const duration = readText(vr?.lengthText).trim();
        const isLive =
          !duration &&
          Boolean(
            vr?.badges?.some(
              (b) =>
                b.metadataBadgeRenderer?.style === 'BADGE_STYLE_TYPE_LIVE_NOW' ||
                /trực tiếp|live/i.test(b.metadataBadgeRenderer?.label || '')
            )
          );

        const thumbs = vr?.thumbnail?.thumbnails ?? [];
        const thumbUrl =
          thumbs[thumbs.length - 1]?.url ||
          `https://i.ytimg.com/vi/${vidId}/hqdefault.jpg`;

        const descSnippet = readText(vr?.detailedMetadataSnippets?.[0]?.snippetText).trim();
        const views =
          readText(vr?.shortViewCountText).trim() ||
          readText(vr?.viewCountText).trim();

        videos.push({
          id: vidId,
          title,
          publishedAt: '',
          publishedText: readText(vr?.publishedTimeText).trim(),
          duration,
          viewCountText: views,
          isLive,
          thumbnailUrl: thumbUrl,
          author: readText(vr?.ownerText).trim() || 'YouTube',
          description: descSnippet.slice(0, 260),
          url: `https://www.youtube.com/watch?v=${vidId}`,
        });

        if (videos.length >= 24) break;
      }
      if (videos.length >= 24) break;
    }

    res.json({ query: q, sort: sortParam, videos });
  } catch (err) {
    if (!res.headersSent) {
      const msg = err instanceof Error ? err.message : 'Lỗi tìm kiếm YouTube';
      res.status(502).json({ error: `Chưa tìm kiếm được YouTube: ${msg}` });
    }
  } finally {
    clearTimeout(timeout);
  }
});

  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VPMED-TIVI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start XemTV server:', err);
  process.exit(1);
});
