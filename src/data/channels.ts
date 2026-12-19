import { CategoryMeta, EpgSlot, TvChannel } from '../types/tv';

export const BACKDROP_IMAGES = {
  hero: '/src/assets/images/hero_tv_cinema_1797643541355.jpg',
  news: '/src/assets/images/cat_news_studio_1797643541251.jpg',
  sports: '/src/assets/images/cat_sports_stadium_1797643541288.jpg',
  cinema: '/src/assets/images/cat_cinema_film_1797643541503.jpg',
  nature: '/src/assets/images/cat_nature_vietnam_1797643542809.jpg',
} as const;

export const CATEGORIES: CategoryMeta[] = [
  { id: 'all', label: 'Tất cả kênh' },
  { id: 'vtv', label: 'VTV Quốc gia' },
  { id: 'news', label: 'Thời sự & Chính luận' },
  { id: 'entertainment', label: 'Phim & Giải trí' },
  { id: 'sports', label: 'Thể thao' },
  { id: 'local', label: 'Địa phương' },
  { id: 'international', label: 'Quốc tế' },
];

export const FREE_VN_PLAYLIST_URL =
  'https://iptv-org.github.io/iptv/countries/vn.m3u';

const NEWS_SCHEDULE: EpgSlot[] = [
  { startHour: 0, startMinute: 0, durationMinutes: 360, title: 'Bản tin đêm & Nhịp sống mới', description: 'Tổng hợp tin tức kinh tế, xã hội trong nước và quốc tế.' },
  { startHour: 6, startMinute: 0, durationMinutes: 180, title: 'Chào buổi sáng', description: 'Cập nhật thời tiết, giao thông và tiêu điểm sáng.' },
  { startHour: 9, startMinute: 0, durationMinutes: 180, title: 'Tài chính - Kinh doanh', description: 'Phân tích thị trường chứng khoán và doanh nghiệp Việt Nam.' },
  { startHour: 12, startMinute: 0, durationMinutes: 180, title: 'Thời sự 12h & Văn hóa', description: 'Bản tin trưa trực tiếp cùng chuyên mục đời sống.' },
  { startHour: 15, startMinute: 0, durationMinutes: 240, title: 'Chuyển động chiều & Khoa học', description: 'Cập nhật các vấn đề dân sinh và công nghệ mới.' },
  { startHour: 19, startMinute: 0, durationMinutes: 90, title: 'Thời sự 19h', description: 'Bản tin thời sự tổng hợp quan trọng nhất trong ngày.' },
  { startHour: 20, startMinute: 30, durationMinutes: 210, title: 'Vấn đề hôm nay & Phim tài liệu', description: 'Bình luận chuyên sâu và phim phóng sự đặc sắc.' },
];

const ENTERTAINMENT_SCHEDULE: EpgSlot[] = [
  { startHour: 0, startMinute: 0, durationMinutes: 420, title: 'Phim truyện đêm chọn lọc', description: 'Tuyển tập điện ảnh Việt Nam và châu Á.' },
  { startHour: 7, startMinute: 0, durationMinutes: 240, title: 'Sắc màu cuộc sống', description: 'Tạp chí âm nhạc, ẩm thực và du lịch ba miền.' },
  { startHour: 11, startMinute: 0, durationMinutes: 180, title: 'Phim bộ giờ vàng trưa', description: 'Tập mới phim truyền hình tâm lý xã hội.' },
  { startHour: 14, startMinute: 0, durationMinutes: 240, title: 'Trò chơi truyền hình', description: 'Các chương trình giải trí gia đình hấp dẫn.' },
  { startHour: 18, startMinute: 0, durationMinutes: 150, title: 'Gala âm nhạc & Du lịch', description: 'Khám phá cảnh đẹp và âm nhạc đương đại.' },
  { startHour: 20, startMinute: 30, durationMinutes: 150, title: 'Phim truyện giờ vàng', description: 'Phát sóng trực tiếp phim truyền hình đặc sắc.' },
  { startHour: 23, startMinute: 0, durationMinutes: 60, title: 'Tạp chí Điện ảnh cuối ngày', description: 'Hậu trường và giới thiệu phim mới.' },
];

const SPORTS_SCHEDULE: EpgSlot[] = [
  { startHour: 0, startMinute: 0, durationMinutes: 420, title: 'Phát lại các trận cầu tâm điểm', description: 'Tổng hợp bàn thắng và diễn biến đáng chú ý.' },
  { startHour: 7, startMinute: 0, durationMinutes: 240, title: 'Nhịp đập thể thao sáng', description: 'Tin chuyển nhượng và kết quả thi đấu quốc tế.' },
  { startHour: 11, startMinute: 0, durationMinutes: 240, title: 'Bình luận bóng đá & Tennis', description: 'Góc nhìn chuyên gia trước vòng đấu mới.' },
  { startHour: 15, startMinute: 0, durationMinutes: 240, title: 'Thể thao Việt Nam 360', description: 'Theo dõi các giải vô địch quốc gia và phong trào.' },
  { startHour: 19, startMinute: 0, durationMinutes: 300, title: 'Trực tiếp thể thao tối', description: 'Tường thuật trực tiếp các sự kiện thể thao nổi bật.' },
];

const DOC_SCHEDULE: EpgSlot[] = [
  { startHour: 0, startMinute: 0, durationMinutes: 480, title: 'Khám phá thiên nhiên 4K', description: 'Hành trình qua các di sản thiên nhiên thế giới.' },
  { startHour: 8, startMinute: 0, durationMinutes: 300, title: 'Việt Nam nhìn từ trên cao', description: 'Những thước phim ngoạn mục về đất nước và con người.' },
  { startHour: 13, startMinute: 0, durationMinutes: 300, title: 'Khoa học & Tương lai', description: 'Công nghệ xanh, vũ trụ và phát minh hiện đại.' },
  { startHour: 18, startMinute: 0, durationMinutes: 360, title: 'Ký sự biển đảo & Văn hóa', description: 'Phim tài liệu đặc sắc phát sóng khung giờ tối.' },
];

export const DEFAULT_CHANNELS: TvChannel[] = [
  {
    id: 'vtv1-hd',
    number: 1,
    name: 'VTV1 HD',
    shortCode: 'VTV1',
    category: 'vtv',
    categoryLabel: 'VTV Quốc gia',
    quality: 'FHD',
    region: 'Việt Nam',
    accentColor: '#E61E2A',
    backdropUrl: BACKDROP_IMAGES.news,
    streamUrl: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv1/master.m3u8',
    backupUrls: [
      'https://luuchieu.truyenhinhso.vn/media/live/C90B082632CD4A75F4B3EDB3/index.m3u8',
      'https://dethich.pw/vtv1/index.m3u8',
      'https://freem3u.xyz/api/live/play.m3u8?vid=1',
    ],
    description: 'Kênh thời sự, chính luận và tổng hợp của Đài Truyền hình Việt Nam.',
    schedule: NEWS_SCHEDULE,
  },
  {
    id: 'vtv2-hd',
    number: 2,
    name: 'VTV2 HD',
    shortCode: 'VTV2',
    category: 'vtv',
    categoryLabel: 'VTV Quốc gia',
    quality: 'FHD',
    region: 'Việt Nam',
    accentColor: '#00A651',
    backdropUrl: BACKDROP_IMAGES.nature,
    streamUrl: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv2/master.m3u8',
    backupUrls: [
      'https://freem3u.xyz/api/live/play.m3u8?vid=2',
      'https://dethich.pw/vtv2/index.m3u8',
    ],
    description: 'Kênh khoa học, công nghệ, giáo dục và khám phá thiên nhiên.',
    schedule: DOC_SCHEDULE,
  },
  {
    id: 'vtv3-hd',
    number: 3,
    name: 'VTV3 HD',
    shortCode: 'VTV3',
    category: 'vtv',
    categoryLabel: 'VTV Quốc gia',
    quality: 'FHD',
    region: 'Việt Nam',
    accentColor: '#0072CE',
    backdropUrl: BACKDROP_IMAGES.cinema,
    streamUrl: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv3/master.m3u8',
    backupUrls: [
      'https://dethich.pw/vtv3/index.m3u8',
      'https://freem3u.xyz/api/live/play.m3u8?vid=3',
    ],
    description: 'Kênh giải trí tổng hợp, phim truyện giờ vàng và trò chơi truyền hình.',
    schedule: ENTERTAINMENT_SCHEDULE,
  },
  {
    id: 'vtv4-hd',
    number: 4,
    name: 'VTV4 HD',
    shortCode: 'VTV4',
    category: 'vtv',
    categoryLabel: 'VTV Quốc gia',
    quality: 'FHD',
    region: 'Đối ngoại',
    accentColor: '#F5A623',
    backdropUrl: BACKDROP_IMAGES.hero,
    streamUrl: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv4/master.m3u8',
    backupUrls: ['https://dethich.pw/vtv4/index.m3u8'],
    description: 'Kênh truyền hình đối ngoại phục vụ kiều bào và khán giả quốc tế.',
    schedule: NEWS_SCHEDULE,
  },
  {
    id: 'vtv5-hd',
    number: 5,
    name: 'VTV5 HD',
    shortCode: 'VTV5',
    category: 'vtv',
    categoryLabel: 'VTV Quốc gia',
    quality: 'FHD',
    region: 'Việt Nam',
    accentColor: '#00A88F',
    backdropUrl: BACKDROP_IMAGES.nature,
    streamUrl: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv5/master.m3u8',
    backupUrls: [
      'https://freem3u.xyz/api/live/play.m3u8?vid=110',
      'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv5tnb/master.m3u8',
      'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv5tn/master.m3u8',
      'https://dethich.pw/vtv5/index.m3u8',
    ],
    description: 'Kênh văn hóa, đời sống các dân tộc Việt Nam.',
    schedule: DOC_SCHEDULE,
  },
  {
    id: 'vtv-cantho',
    number: 6,
    name: 'VTV6 / Cần Thơ',
    shortCode: 'VTV6',
    category: 'vtv',
    categoryLabel: 'VTV Quốc gia',
    quality: 'FHD',
    region: 'Tây Nam Bộ',
    accentColor: '#F26522',
    backdropUrl: BACKDROP_IMAGES.sports,
    streamUrl: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv6/master.m3u8',
    backupUrls: ['https://dethich.pw/vtv6/index.m3u8'],
    description: 'Kênh truyền hình quốc gia khu vực Tây Nam Bộ và thể thao trực tiếp.',
    schedule: SPORTS_SCHEDULE,
  },
  {
    id: 'vtv7-hd',
    number: 7,
    name: 'VTV7 HD',
    shortCode: 'VTV7',
    category: 'vtv',
    categoryLabel: 'VTV Quốc gia',
    quality: 'FHD',
    region: 'Giáo dục',
    accentColor: '#00B4D8',
    backdropUrl: BACKDROP_IMAGES.nature,
    streamUrl: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv7/master.m3u8',
    backupUrls: ['https://dethich.pw/vtv7/index.m3u8'],
    description: 'Kênh truyền hình giáo dục quốc gia dành cho học sinh và gia đình.',
    schedule: DOC_SCHEDULE,
  },
  {
    id: 'vtv8-hd',
    number: 8,
    name: 'VTV8 HD',
    shortCode: 'VTV8',
    category: 'vtv',
    categoryLabel: 'VTV Quốc gia',
    quality: 'FHD',
    region: 'Miền Trung',
    accentColor: '#E11D48',
    backdropUrl: BACKDROP_IMAGES.hero,
    streamUrl: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv8/master.m3u8',
    backupUrls: ['https://dethich.pw/vtv8/index.m3u8'],
    description: 'Kênh truyền hình quốc gia khu vực miền Trung – Tây Nguyên.',
    schedule: NEWS_SCHEDULE,
  },
  {
    id: 'vtv9-hd',
    number: 9,
    name: 'VTV9 HD',
    shortCode: 'VTV9',
    category: 'vtv',
    categoryLabel: 'VTV Quốc gia',
    quality: 'FHD',
    region: 'Nam Bộ',
    accentColor: '#0082C8',
    backdropUrl: BACKDROP_IMAGES.cinema,
    streamUrl: 'https://vtvgolive-sctvdrm.vtvdigital.vn/manifest/vtv9/master.m3u8',
    backupUrls: ['https://dethich.pw/vtv9/index.m3u8'],
    description: 'Kênh thông tin, phim truyện và giải trí dành cho khu vực phía Nam.',
    schedule: ENTERTAINMENT_SCHEDULE,
  },
  {
    id: 'htv7-hd',
    number: 17,
    name: 'HTV7 HD',
    shortCode: 'HTV7',
    category: 'entertainment',
    categoryLabel: 'Phim & Giải trí',
    quality: 'FHD',
    region: 'TP.HCM',
    accentColor: '#D97706',
    backdropUrl: BACKDROP_IMAGES.cinema,
    streamUrl: 'https://freem3u.xyz/api/live/play.m3u8?vid=193',
    backupUrls: ['https://dethich.pw/htv7/index.m3u8'],
    description: 'Kênh giải trí, hài kịch, gameshow và phim bộ nổi bật TP. Hồ Chí Minh.',
    schedule: ENTERTAINMENT_SCHEDULE,
  },
  {
    id: 'htv9-hd',
    number: 19,
    name: 'HTV9 HD',
    shortCode: 'HTV9',
    category: 'news',
    categoryLabel: 'Thời sự & Chính luận',
    quality: 'FHD',
    region: 'TP.HCM',
    accentColor: '#0EA5E9',
    backdropUrl: BACKDROP_IMAGES.news,
    streamUrl: 'https://vtvgoliveapp1-aws-plus-tn.vtvdigital.vn/aws-dp/hcmtv/playlist.m3u8',
    backupUrls: ['https://freem3u.xyz/api/live/play.m3u8?vid=194'],
    description: 'Kênh thời sự, kinh tế và văn hóa xã hội Đài Truyền hình TP.HCM.',
    schedule: NEWS_SCHEDULE,
  },
  {
    id: 'htv-thethao',
    number: 21,
    name: 'HTV Thể Thao',
    shortCode: 'HTVT',
    category: 'sports',
    categoryLabel: 'Thể thao',
    quality: 'FHD',
    region: 'TP.HCM',
    accentColor: '#10B981',
    backdropUrl: BACKDROP_IMAGES.sports,
    streamUrl: 'https://dethich.pw/htvthethao/index.m3u8',
    description: 'Trực tiếp bóng đá, đua xe đạp Cúp Truyền hình và các giải đấu quốc tế.',
    schedule: SPORTS_SCHEDULE,
  },
  {
    id: 'thvl1-hd',
    number: 24,
    name: 'THVL1 HD',
    shortCode: 'THVL1',
    category: 'entertainment',
    categoryLabel: 'Phim & Giải trí',
    quality: 'FHD',
    region: 'Vĩnh Long',
    accentColor: '#2563EB',
    backdropUrl: BACKDROP_IMAGES.cinema,
    streamUrl: 'https://dethich.pw/thvl1/index.m3u8',
    description: 'Kênh phim truyện miền Tây, cải lương và giải trí gia đình được yêu thích.',
    schedule: ENTERTAINMENT_SCHEDULE,
  },
  {
    id: 'thvl3-hd',
    number: 26,
    name: 'THVL3 HD',
    shortCode: 'THVL3',
    category: 'entertainment',
    categoryLabel: 'Phim & Giải trí',
    quality: 'HD',
    region: 'Vĩnh Long',
    accentColor: '#4F46E5',
    backdropUrl: BACKDROP_IMAGES.nature,
    streamUrl: 'https://dethich.pw/thvl3/index.m3u8',
    description: 'Phim truyện Việt Nam và giải trí tổng hợp Đài Vĩnh Long.',
    schedule: ENTERTAINMENT_SCHEDULE,
  },
  {
    id: 'dongnai-3',
    number: 30,
    name: 'Đồng Nai 3',
    shortCode: 'DNR3',
    category: 'local',
    categoryLabel: 'Địa phương',
    quality: 'HD',
    region: 'Đồng Nai',
    accentColor: '#E11D48',
    backdropUrl: BACKDROP_IMAGES.hero,
    streamUrl: 'https://dethich.pw/dongnai3/index.m3u8',
    description: 'Chương trình giải trí và thông tin đời sống khu vực Đông Nam Bộ.',
    schedule: NEWS_SCHEDULE,
  },
  {
    id: 'htvc-movies',
    number: 32,
    name: 'HTVC Phim',
    shortCode: 'PHIM',
    category: 'entertainment',
    categoryLabel: 'Phim & Giải trí',
    quality: 'FHD',
    region: 'TP.HCM',
    accentColor: '#7C3AED',
    backdropUrl: BACKDROP_IMAGES.cinema,
    streamUrl: 'https://freem3u.xyz/api/live/play.m3u8?vid=15',
    backupUrls: ['https://dethich.pw/htvcphim/index.m3u8'],
    description: 'Kênh phim điện ảnh và phim bộ chọn lọc 24/7.',
    schedule: ENTERTAINMENT_SCHEDULE,
  },
  {
    id: 'htvc-family',
    number: 33,
    name: 'HTVC Gia Đình',
    shortCode: 'GĐ',
    category: 'entertainment',
    categoryLabel: 'Phim & Giải trí',
    quality: 'HD',
    region: 'TP.HCM',
    accentColor: '#0891B2',
    backdropUrl: BACKDROP_IMAGES.nature,
    streamUrl: 'https://freem3u.xyz/api/live/play.m3u8?vid=11',
    backupUrls: ['https://dethich.pw/htvcgiadinh/index.m3u8'],
    description: 'Không gian giải trí, ẩm thực và phim truyện dành cho gia đình Việt.',
    schedule: DOC_SCHEDULE,
  },
  {
    id: 'nhk-world',
    number: 51,
    name: 'NHK World Japan',
    shortCode: 'NHK',
    category: 'international',
    categoryLabel: 'Quốc tế',
    quality: 'FHD',
    region: 'Nhật Bản',
    accentColor: '#64748B',
    backdropUrl: BACKDROP_IMAGES.hero,
    streamUrl: 'https://nhkwlive-ojp.akamaized.net/hls/live/2003459/nhkwlive-ojp-en/index.m3u8',
    description: 'Kênh quốc tế Nhật Bản: tin tức châu Á, tài liệu và văn hóa ẩm thực.',
    schedule: DOC_SCHEDULE,
  },
  {
    id: 'france-24',
    number: 52,
    name: 'France 24 English',
    shortCode: 'F24',
    category: 'international',
    categoryLabel: 'Quốc tế',
    quality: 'FHD',
    region: 'Pháp',
    accentColor: '#0284C7',
    backdropUrl: BACKDROP_IMAGES.news,
    streamUrl: 'https://stream.france24.com/hls/live/2037218/F24_EN_HI_HLS/master.m3u8',
    description: 'Tin tức quốc tế 24/7 góc nhìn châu Âu và toàn cầu.',
    schedule: NEWS_SCHEDULE,
  },
  {
    id: 'dw-english',
    number: 53,
    name: 'DW English',
    shortCode: 'DW',
    category: 'international',
    categoryLabel: 'Quốc tế',
    quality: 'FHD',
    region: 'Đức',
    accentColor: '#0D9488',
    backdropUrl: BACKDROP_IMAGES.nature,
    streamUrl: 'https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8',
    description: 'Truyền hình Deutsche Welle Đức: thời sự, kinh tế và khoa học châu Âu.',
    schedule: DOC_SCHEDULE,
  },
  {
    id: 'demo-hls-4k',
    number: 99,
    name: 'Kênh kiểm tra HLS',
    shortCode: 'TEST',
    category: 'sports',
    categoryLabel: 'Thể thao',
    quality: '4K',
    region: 'Kiểm tra',
    accentColor: '#FF6900',
    backdropUrl: BACKDROP_IMAGES.sports,
    streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    description: 'Luồng video mẫu HLS đa mức chất lượng (Big Buck Bunny) chỉ dùng để kiểm tra loa và độ mượt hình ảnh trên Tivi Xiaomi.',
    schedule: SPORTS_SCHEDULE,
  },
];

export interface CurrentProgramInfo {
  current: EpgSlot;
  next: EpgSlot;
  progressPercent: number;
  timeRange: string;
}

export function getProgramInfo(channel: TvChannel, now: Date): CurrentProgramInfo {
  const slots = channel.schedule && channel.schedule.length > 0 ? channel.schedule : NEWS_SCHEDULE;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  let currentIdx = 0;
  for (let i = 0; i < slots.length; i++) {
    const start = slots[i].startHour * 60 + slots[i].startMinute;
    const end = start + slots[i].durationMinutes;
    if (nowMinutes >= start && nowMinutes < end) {
      currentIdx = i;
      break;
    }
  }

  const current = slots[currentIdx];
  const next = slots[(currentIdx + 1) % slots.length];
  const startMin = current.startHour * 60 + current.startMinute;
  const endMin = startMin + current.durationMinutes;
  const elapsed = Math.max(0, Math.min(current.durationMinutes, nowMinutes - startMin));
  const progressPercent = Math.round((elapsed / current.durationMinutes) * 100);

  const fmt = (totalMin: number) => {
    const wrapped = totalMin % 1440;
    const h = Math.floor(wrapped / 60).toString().padStart(2, '0');
    const m = (wrapped % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
  };

  return {
    current,
    next,
    progressPercent,
    timeRange: `${fmt(startMin)} – ${fmt(endMin)}`,
  };
}
