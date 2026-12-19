import {
  Check,
  Download,
  Globe,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useRef, useState } from 'react';
import { FREE_VN_PLAYLIST_URL } from '../data/channels';
import { ChannelCategory, PlaylistSource, TvChannel } from '../types/tv';
import { exportChannelsToM3U, parseM3U } from '../utils/m3uParser';

interface PlaylistManagerProps {
  allChannels: TvChannel[];
  customChannels: TvChannel[];
  playlists: PlaylistSource[];
  onImportChannels: (channels: TvChannel[], source?: PlaylistSource) => void;
  onAddSingleChannel: (channel: TvChannel) => void;
  onRemovePlaylist: (sourceName: string) => void;
  onResetDefaults: () => void;
}

export function PlaylistManager({
  allChannels,
  customChannels,
  playlists,
  onImportChannels,
  onAddSingleChannel,
  onRemovePlaylist,
  onResetDefaults,
}: PlaylistManagerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [playlistName, setPlaylistName] = useState('');
  const [playlistUrl, setPlaylistUrl] = useState('');
  const [rawM3u, setRawM3u] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Single channel form
  const [chName, setChName] = useState('');
  const [chNumber, setChNumber] = useState('200');
  const [chCategory, setChCategory] = useState<Exclude<ChannelCategory, 'all'>>('entertainment');
  const [chStreamUrl, setChStreamUrl] = useState('');

  const handleLoadUrl = async (urlToLoad: string, nameOverride?: string) => {
    const cleanUrl = urlToLoad.trim();
    if (!cleanUrl) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(cleanUrl);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const text = await res.text();
      const sourceLabel = nameOverride?.trim() || playlistName.trim() || 'Danh sách M3U';
      const parsed = parseM3U(text, sourceLabel, 100 + customChannels.length);
      if (parsed.length === 0) {
        throw new Error('Không tìm thấy luồng phát hợp lệ trong tệp M3U.');
      }
      onImportChannels(parsed, {
        id: `pl-${Date.now()}`,
        name: sourceLabel,
        url: cleanUrl,
        channelCount: parsed.length,
        updatedAt: new Date().toLocaleDateString('vi-VN'),
      });
      setPlaylistUrl('');
      setPlaylistName('');
      setFeedback({
        type: 'ok',
        text: `Đã nạp thành công ${parsed.length} kênh từ "${sourceLabel}".`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error && err.message.includes('M3U')
            ? err.message
            : 'Không tải được đường dẫn này (có thể do giới hạn CORS). Bạn hãy tải tệp .m3u về máy rồi chọn "Nhập tệp từ USB/Bộ nhớ".',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      const label = file.name.replace(/\.(m3u8?|txt)$/i, '');
      const parsed = parseM3U(content, label, 100 + customChannels.length);
      if (parsed.length === 0) {
        setFeedback({
          type: 'err',
          text: 'Tệp đã chọn không chứa dòng kênh M3U hợp lệ.',
        });
        return;
      }
      onImportChannels(parsed, {
        id: `file-${Date.now()}`,
        name: label,
        url: `Tệp cục bộ: ${file.name}`,
        channelCount: parsed.length,
        updatedAt: new Date().toLocaleDateString('vi-VN'),
      });
      setFeedback({
        type: 'ok',
        text: `Đã nhập ${parsed.length} kênh từ tệp "${file.name}".`,
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleParseRaw = () => {
    if (!rawM3u.trim()) return;
    const parsed = parseM3U(rawM3u, 'Danh sách dán tay', 100 + customChannels.length);
    if (parsed.length === 0) {
      setFeedback({
        type: 'err',
        text: 'Nội dung dán chưa đúng định dạng #EXTINF và đường dẫn http/https.',
      });
      return;
    }
    onImportChannels(parsed, {
      id: `raw-${Date.now()}`,
      name: 'Danh sách dán tay',
      url: 'Dán trực tiếp',
      channelCount: parsed.length,
      updatedAt: new Date().toLocaleDateString('vi-VN'),
    });
    setRawM3u('');
    setFeedback({
      type: 'ok',
      text: `Đã thêm ${parsed.length} kênh từ nội dung M3U.`,
    });
  };

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chName.trim() || !chStreamUrl.trim()) return;
    const labelMap: Record<Exclude<ChannelCategory, 'all'>, string> = {
      vtv: 'VTV Quốc gia',
      news: 'Thời sự & Chính luận',
      sports: 'Thể thao',
      entertainment: 'Phim & Giải trí',
      local: 'Địa phương',
      international: 'Quốc tế',
    };
    const num = parseInt(chNumber, 10) || 200;
    onAddSingleChannel({
      id: `custom-${Date.now()}`,
      number: num,
      name: chName.trim(),
      shortCode: chName.trim().slice(0, 4).toUpperCase(),
      category: chCategory,
      categoryLabel: labelMap[chCategory],
      quality: 'FHD',
      region: 'Tự thêm',
      accentColor: '#FF6900',
      backdropUrl: '/src/assets/images/hero_tv_cinema_1797643541355.jpg',
      streamUrl: chStreamUrl.trim(),
      description: 'Kênh truyền hình do người dùng tự thêm vào thiết bị.',
      isCustom: true,
      sourceName: 'Kênh tự thêm',
    });
    setChName('');
    setChNumber(String(num + 1));
    setChStreamUrl('');
    setFeedback({
      type: 'ok',
      text: `Đã thêm kênh "${chName.trim()}" vào danh sách.`,
    });
  };

  const handleExport = () => {
    const m3uContent = exportChannelsToM3U(allChannels);
    const blob = new Blob([m3uContent], { type: 'audio/x-mpegurl;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vpmed-tivi-playlist.m3u';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-10">
      {/* Intro & Quick Actions */}
      <div className="flex flex-col gap-5 border-b border-white/[0.08] pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight text-white">
            Quản lý nguồn kênh M3U / IPTV
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">
            Nạp danh sách kênh miễn phí hoặc danh sách IPTV của gia đình (FPT, Viettel, VNPT, đường dẫn M3U8). Toàn bộ dữ liệu được lưu trực tiếp trên thiết bị.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleLoadUrl(FREE_VN_PLAYLIST_URL, 'IPTV-Org Việt Nam')}
            className="tv-focusable inline-flex h-11 items-center gap-2 rounded-lg bg-[#FF6900] px-4 text-sm font-medium text-white hover:bg-[#E55E00] disabled:opacity-60 whitespace-nowrap"
          >
            <Globe className="h-4 w-4" />
            <span>{busy ? 'Đang tải...' : 'Nạp kênh VN miễn phí (iptv-org)'}</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="tv-focusable inline-flex h-11 items-center gap-2 rounded-lg bg-white/[0.08] px-4 text-sm font-medium text-zinc-100 hover:bg-white/[0.14] whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Xuất file M3U</span>
          </button>
        </div>
      </div>

      {/* Feedback Notice */}
      {feedback && (
        <div
          className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
          }`}
        >
          {feedback.type === 'ok' && <Check className="h-4 w-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Two-column forms */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Load from URL or File */}
        <section className="space-y-6 rounded-2xl border border-white/[0.08] bg-[#141418] p-6">
          <div>
            <h3 className="text-lg font-semibold text-white">
              Nhập danh sách M3U từ đường dẫn hoặc USB
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Hỗ trợ chuẩn #EXTM3U có kèm tên kênh, nhóm và logo.
            </p>
          </div>

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              handleLoadUrl(playlistUrl);
            }}
          >
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Tên gợi nhớ (tùy chọn)
              </label>
              <input
                type="text"
                value={playlistName}
                onChange={(e) => setPlaylistName(e.target.value)}
                placeholder="Ví dụ: Kênh gia đình phòng khách"
                className="w-full rounded-lg border border-white/12 bg-[#0C0C0F] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#FF6900] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Đường dẫn tệp .m3u / .m3u8
              </label>
              <input
                type="url"
                required
                value={playlistUrl}
                onChange={(e) => setPlaylistUrl(e.target.value)}
                placeholder="https://iptv-org.github.io/iptv/countries/vn.m3u"
                className="w-full rounded-lg border border-white/12 bg-[#0C0C0F] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#FF6900] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={busy}
                className="tv-focusable inline-flex h-11 items-center gap-2 rounded-lg bg-white text-[#09090B] px-4 text-sm font-semibold hover:bg-zinc-200 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                <span>Tải danh sách</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".m3u,.m3u8,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="tv-focusable inline-flex h-11 items-center gap-2 rounded-lg bg-white/[0.08] px-4 text-sm font-medium text-zinc-100 hover:bg-white/[0.15]"
              >
                <Upload className="h-4 w-4" />
                <span>Nhập tệp từ USB/Bộ nhớ</span>
              </button>
            </div>
          </form>

          <div className="border-t border-white/[0.07] pt-5 space-y-3">
            <label className="block text-xs font-medium text-zinc-300">
              Hoặc dán trực tiếp nội dung M3U
            </label>
            <textarea
              rows={3}
              value={rawM3u}
              onChange={(e) => setRawM3u(e.target.value)}
              placeholder={'#EXTM3U\n#EXTINF:-1 group-title="Thể thao",Kênh Thể thao\nhttps://example.com/live.m3u8'}
              className="w-full rounded-lg border border-white/12 bg-[#0C0C0F] px-3.5 py-2.5 text-xs font-mono-tabular text-zinc-200 placeholder:text-zinc-600 focus:border-[#FF6900] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleParseRaw}
              disabled={!rawM3u.trim()}
              className="tv-focusable inline-flex h-10 items-center rounded-lg bg-white/[0.08] px-4 text-xs font-medium text-zinc-200 hover:bg-white/[0.14] disabled:opacity-40"
            >
              Phân tích và thêm kênh
            </button>
          </div>
        </section>

        {/* Add single channel */}
        <section className="space-y-6 rounded-2xl border border-white/[0.08] bg-[#141418] p-6">
          <div>
            <h3 className="text-lg font-semibold text-white">Thêm lẻ một kênh TV</h3>
            <p className="mt-1 text-xs text-zinc-400">
              Dành cho người dùng có link trực tiếp HLS (.m3u8) hoặc MP4 muốn ghim số kênh riêng.
            </p>
          </div>

          <form className="space-y-4" onSubmit={handleAddSingle}>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Tên kênh
                </label>
                <input
                  type="text"
                  required
                  value={chName}
                  onChange={(e) => setChName(e.target.value)}
                  placeholder="Ví dụ: VTV1 Phòng khách"
                  className="w-full rounded-lg border border-white/12 bg-[#0C0C0F] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#FF6900] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Số kênh
                </label>
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={chNumber}
                  onChange={(e) => setChNumber(e.target.value)}
                  className="w-full rounded-lg border border-white/12 bg-[#0C0C0F] px-3.5 py-2.5 text-sm font-mono-tabular text-white focus:border-[#FF6900] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Nhóm kênh
              </label>
              <select
                value={chCategory}
                onChange={(e) => setChCategory(e.target.value as Exclude<ChannelCategory, 'all'>)}
                className="w-full rounded-lg border border-white/12 bg-[#0C0C0F] px-3.5 py-2.5 text-sm text-white focus:border-[#FF6900] focus:outline-none"
              >
                <option value="vtv">VTV Quốc gia</option>
                <option value="news">Thời sự & Chính luận</option>
                <option value="entertainment">Phim & Giải trí</option>
                <option value="sports">Thể thao</option>
                <option value="local">Địa phương</option>
                <option value="international">Quốc tế</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Đường dẫn luồng phát (.m3u8 / .mp4)
              </label>
              <input
                type="url"
                required
                value={chStreamUrl}
                onChange={(e) => setChStreamUrl(e.target.value)}
                placeholder="https://example.com/stream/index.m3u8"
                className="w-full rounded-lg border border-white/12 bg-[#0C0C0F] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#FF6900] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="tv-focusable inline-flex h-11 items-center gap-2 rounded-lg bg-[#FF6900] px-5 text-sm font-medium text-white hover:bg-[#E55E00]"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm kênh vào danh sách</span>
            </button>
          </form>

          <div className="border-t border-white/[0.07] pt-5 flex items-center justify-between gap-3">
            <div className="text-xs text-zinc-400">
              Đang có <span className="font-mono-tabular text-zinc-200">{allChannels.length}</span> kênh ({customChannels.length} kênh tự thêm).
            </div>
            <button
              type="button"
              onClick={onResetDefaults}
              className="tv-focusable inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Khôi phục mặc định</span>
            </button>
          </div>
        </section>
      </div>

      {/* Saved playlists table */}
      {playlists.length > 0 && (
        <section className="space-y-4">
          <h3 className="text-lg font-semibold text-white">Nguồn danh sách đã lưu</h3>
          <div className="divide-y divide-white/[0.07] rounded-2xl border border-white/[0.08] bg-[#141418]">
            {playlists.map((pl) => (
              <div
                key={pl.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">{pl.name}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500">
                    <span className="font-mono-tabular">{pl.channelCount} kênh</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">Cập nhật {pl.updatedAt}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{pl.url}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemovePlaylist(pl.name)}
                  className="tv-focusable inline-flex h-9 items-center gap-1.5 self-start rounded-lg bg-white/[0.06] px-3 text-xs font-medium text-zinc-300 hover:bg-red-500/20 hover:text-red-300 sm:self-auto"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Gỡ nguồn</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
