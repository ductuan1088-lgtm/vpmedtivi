import { Check, Copy, Monitor, RotateCcw, Sliders } from 'lucide-react';
import { useState } from 'react';
import { AppSettings, AspectRatioMode, QualityPreference } from '../types/tv';

interface XiaomiGuideViewProps {
  settings: AppSettings;
  sleepMinutes: number | null;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onSetSleepMinutes: (minutes: number | null) => void;
  onClearHistory: () => void;
}

const ADB_SNIPPET = `adb connect 192.168.1.XXX:5555
adb install -r VPMED-TIVI.apk
adb shell am start -n vn.vpmed.tivi/.MainActivity`;

const MANIFEST_SNIPPET = `<uses-feature android:name="android.software.leanback" android:required="true" />
<uses-feature android:name="android.hardware.touchscreen" android:required="false" />

<application
  android:label="VPMED-TIVI"
  android:usesCleartextTraffic="true"
  android:banner="@drawable/vpmed_banner">
  <activity android:name=".MainActivity" android:screenOrientation="landscape" android:exported="true">
    <intent-filter>
      <action android:name="android.intent.action.MAIN" />
      <category android:name="android.intent.category.LEANBACK_LAUNCHER" />
    </intent-filter>
  </activity>
</application>`;

const KOTLIN_SNIPPET = `// applicationId = "vn.vpmed.tivi" | app_name = "VPMED-TIVI"
webView.settings.apply {
    javaScriptEnabled = true
    domStorageEnabled = true
    mediaPlaybackRequiresUserGesture = false
    mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
}
webView.loadUrl("${typeof window !== 'undefined' ? window.location.origin : 'https://vpmed-tivi.app'}")`;

function CodeSnippetBlock({
  title,
  code,
}: {
  title: string;
  code: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback omitted
    }
  };

  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0C0C0F]">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5">
        <span className="text-xs font-medium text-zinc-300">{title}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="tv-focusable inline-flex items-center gap-1.5 rounded-md bg-white/[0.07] px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/[0.14]"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          <span>{copied ? 'Đã sao chép' : 'Sao chép'}</span>
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-xs leading-relaxed font-mono-tabular text-zinc-300">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function XiaomiGuideView({
  settings,
  sleepMinutes,
  onUpdateSettings,
  onSetSleepMinutes,
  onClearHistory,
}: XiaomiGuideViewProps) {
  const aspectOptions: { value: AspectRatioMode; label: string }[] = [
    { value: 'auto', label: 'Tự động' },
    { value: '16:9', label: '16:9 Toàn khung' },
    { value: '4:3', label: '4:3 Cổ điển' },
    { value: 'cover', label: 'Phóng đầy viền' },
  ];

  const qualityOptions: { value: QualityPreference; label: string }[] = [
    { value: 'auto', label: 'Tự động theo mạng' },
    { value: '1080', label: 'Ưu tiên 1080p Full HD' },
    { value: '720', label: 'Ưu tiên 720p HD' },
    { value: '480', label: 'Tiết kiệm 480p' },
  ];

  const sleepOptions: (number | null)[] = [null, 15, 30, 60, 90];

  return (
    <div className="space-y-12">
      {/* Section 1: TV Display & Playback Settings */}
      <section className="space-y-6">
        <div className="flex items-center gap-3 border-b border-white/[0.08] pb-4">
          <Sliders className="h-5 w-5 text-[#FF6900]" />
          <div>
            <h2 className="text-xl font-semibold text-white">
              Cài đặt hiển thị cho Tivi Xiaomi
            </h2>
            <p className="text-xs text-zinc-400">
              Căn chỉnh khung hình, chất lượng mặc định và hẹn giờ tắt tự động.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#141418] p-6">
            <div>
              <label className="text-sm font-medium text-white">Tỷ lệ khung hình mặc định</label>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {aspectOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateSettings({ aspectRatio: opt.value })}
                    className={`tv-focusable h-11 rounded-lg text-sm font-medium transition-colors ${
                      settings.aspectRatio === opt.value
                        ? 'bg-[#FF6900] text-white'
                        : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-white">Chất lượng luồng phát</label>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {qualityOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdateSettings({ defaultQuality: opt.value })}
                    className={`tv-focusable h-11 rounded-lg text-sm font-medium transition-colors ${
                      settings.defaultQuality === opt.value
                        ? 'bg-[#FF6900] text-white'
                        : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#141418] p-6">
            <div>
              <label className="text-sm font-medium text-white">Hẹn giờ tắt trình phát</label>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {sleepOptions.map((m) => (
                  <button
                    key={m ?? 'off'}
                    type="button"
                    onClick={() => onSetSleepMinutes(m)}
                    className={`tv-focusable h-11 rounded-lg px-4 text-sm font-medium font-mono-tabular transition-colors ${
                      sleepMinutes === m
                        ? 'bg-[#FF6900] text-white'
                        : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                    }`}
                  >
                    {m === null ? 'Tắt' : `${m} phút`}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 border-t border-white/[0.07] pt-4">
              <button
                type="button"
                onClick={() => onUpdateSettings({ overscanSafe: !settings.overscanSafe })}
                className="tv-focusable flex w-full items-center justify-between rounded-xl bg-white/[0.05] px-4 py-3 text-left hover:bg-white/[0.09]"
              >
                <div>
                  <div className="text-sm font-medium text-white">Lề an toàn Overscan (3%)</div>
                  <div className="text-xs text-zinc-400">
                    Chống cắt chữ sát mép màn hình trên các dòng Tivi Xiaomi đời cũ.
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    settings.overscanSafe ? 'text-[#FF8533]' : 'text-zinc-500'
                  }`}
                >
                  {settings.overscanSafe ? 'Bật' : 'Tắt'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onUpdateSettings({ showRemotePad: !settings.showRemotePad })}
                className="tv-focusable flex w-full items-center justify-between rounded-xl bg-white/[0.05] px-4 py-3 text-left hover:bg-white/[0.09]"
              >
                <div>
                  <div className="text-sm font-medium text-white">Hiện điều khiển Xiaomi ảo</div>
                  <div className="text-xs text-zinc-400">
                    Hiển thị cụm phím D-pad và bàn phím số nổi ở góc phải màn hình.
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    settings.showRemotePad ? 'text-[#FF8533]' : 'text-zinc-500'
                  }`}
                >
                  {settings.showRemotePad ? 'Bật' : 'Tắt'}
                </span>
              </button>

              <button
                type="button"
                onClick={onClearHistory}
                className="tv-focusable inline-flex items-center gap-2 pt-2 text-xs font-medium text-zinc-400 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Xóa lịch sử kênh đã xem gần đây</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Domestic Xiaomi Android TV Setup Guide */}
      <section className="space-y-6">
        <div className="flex items-center gap-3 border-b border-white/[0.08] pb-4">
          <Monitor className="h-5 w-5 text-[#FF6900]" />
          <div>
            <h2 className="text-xl font-semibold text-white">
              Đóng gói VPMED-TIVI lên Tivi Xiaomi nội địa (Android TV / MIUI TV)
            </h2>
            <p className="text-xs text-zinc-400">
              Tên gói: vn.vpmed.tivi · Tên ứng dụng: VPMED-TIVI · Áp dụng cho Mi TV S, ES, EA, Redmi X.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-white/[0.08] bg-[#141418] p-5">
            <div className="font-mono-tabular text-xs font-medium text-[#FF8533]">Bước 01</div>
            <h3 className="mt-2 text-base font-semibold text-white">Bật cài app ngoài & ADB</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Vào Cài đặt (设置) → Giới thiệu (关于) → bấm OK liên tiếp 7 lần vào Phiên bản sản phẩm (产品型号) để mở Tùy chọn nhà phát triển. Sau đó bật Gỡ lỗi ADB (ADB调试) và Cho phép cài ứng dụng không rõ nguồn gốc (安装未知来源的应用).
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#141418] p-5">
            <div className="font-mono-tabular text-xs font-medium text-[#FF8533]">Bước 02</div>
            <h3 className="mt-2 text-base font-semibold text-white">Mở ngay bằng TV Bro</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Cách nhanh nhất là cài trình duyệt TV Bro (miễn phí, hỗ trợ con trỏ & D-pad), mở đường dẫn của ứng dụng này và ghim vào Trang chủ. Trình phát tự hỗ trợ phím mũi tên, CH+/CH- và phím số 0–9.
            </p>
          </div>

          <div className="rounded-2xl border border-white/[0.08] bg-[#141418] p-5">
            <div className="font-mono-tabular text-xs font-medium text-[#FF8533]">Bước 03</div>
            <h3 className="mt-2 text-base font-semibold text-white">Đóng gói APK Android TV</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Nếu muốn biểu tượng riêng trên màn hình chính PatchWall / Leanback, bọc địa chỉ web vào một WebView Android TV với cờ <span className="font-mono-tabular text-zinc-200">LEANBACK_LAUNCHER</span> và cài qua ADB từ máy tính cùng Wi-Fi.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <CodeSnippetBlock
            title="Lệnh cài qua ADB từ máy tính cùng mạng Wi-Fi"
            code={ADB_SNIPPET}
          />
          <CodeSnippetBlock
            title="Cấu hình Android TV WebView (MainActivity.kt)"
            code={KOTLIN_SNIPPET}
          />
        </div>

        <CodeSnippetBlock
          title="Khai báo Leanback Launcher (AndroidManifest.xml)"
          code={MANIFEST_SNIPPET}
        />

        <div className="rounded-2xl border border-white/[0.08] bg-[#141418] p-6">
          <h3 className="text-base font-semibold text-white">
            Phím tắt trên điều khiển Xiaomi Bluetooth / Hồng ngoại
          </h3>
          <div className="mt-4 grid grid-cols-2 gap-x-8 gap-y-3 text-sm sm:grid-cols-3 lg:grid-cols-4">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="text-zinc-400">Di chuyển chọn kênh</span>
              <span className="font-mono-tabular text-zinc-100">← ↑ ↓ →</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="text-zinc-400">Mở kênh / Xác nhận</span>
              <span className="font-mono-tabular text-zinc-100">OK / Enter</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="text-zinc-400">Đổi kênh khi đang xem</span>
              <span className="font-mono-tabular text-zinc-100">↑ ↓ / CH±</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="text-zinc-400">Gọi danh sách nhanh</span>
              <span className="font-mono-tabular text-zinc-100">← / L</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="text-zinc-400">Nhảy số kênh trực tiếp</span>
              <span className="font-mono-tabular text-zinc-100">0 – 9</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="text-zinc-400">Yêu thích kênh</span>
              <span className="font-mono-tabular text-zinc-100">H</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="text-zinc-400">Tắt / Bật tiếng</span>
              <span className="font-mono-tabular text-zinc-100">M</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
              <span className="text-zinc-400">Thoát trình phát</span>
              <span className="font-mono-tabular text-zinc-100">Back / Esc</span>
            </div>
          </div>
        </div>

        {/* Hospital Copyright Notice */}
        <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.06] p-6 space-y-2.5">
          <h3 className="text-base font-semibold text-amber-200">
            Lưu ý bản quyền khi trình chiếu tại Bệnh viện
          </h3>
          <p className="text-sm leading-relaxed text-zinc-300">
            Giao diện và thương hiệu <span className="font-medium text-white">VPMED-TIVI</span> thuộc quyền sử dụng của Bệnh viện. Tuy nhiên, việc tiếp phát lại các kênh truyền hình (VTV, HTV, THVL...) từ nguồn chia sẻ bên thứ ba qua proxy có thể phát sinh rủi ro về bản quyền khi trình chiếu công cộng tại sảnh chờ hoặc phòng bệnh.
          </p>
          <p className="text-sm leading-relaxed text-zinc-400">
            Khuyến nghị: Ký gói truyền hình doanh nghiệp/bệnh viện (B2B) hợp pháp với nhà cung cấp (Viettel TV360, FPT Play, SCTV, VNPT MyTV), sử dụng ứng dụng chính chủ của đài, hoặc nạp luồng video truyền thông y tế nội bộ do VPMED tự sản xuất qua mục Nguồn M3U.
          </p>
        </div>
      </section>
    </div>
  );
}
