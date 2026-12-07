import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  FlipHorizontal2,
  Pause,
  Play,
  QrCode,
  RotateCcw,
  Sparkles,
  Type,
  Gauge,
} from 'lucide-react';
import { generateGiftQrDataUrl } from '../gift/giftExportUtils';
import type { SocialFlowAiTeleprompter } from '../../lib/socialflowShared';

interface TeleprompterWidgetProps {
  script: SocialFlowAiTeleprompter | null;
  onPushToScheduler: (title: string, content: string, hashtags: string) => void;
}

export const SocialFlowTeleprompterWidget: React.FC<TeleprompterWidgetProps> = ({
  script,
  onPushToScheduler,
}) => {
  const scrollBoxRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(3);
  const [fontSize, setFontSize] = useState(26);
  const [mirrored, setMirrored] = useState(false);
  const [customText, setCustomText] = useState('');

  useEffect(() => {
    if (script?.fullScript) {
      setCustomText(script.fullScript);
      setPlaying(false);
      if (scrollBoxRef.current) scrollBoxRef.current.scrollTop = 0;
    }
  }, [script?.fullScript]);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      const el = scrollBoxRef.current;
      if (el) {
        const pxPerSec = 18 + speed * 14;
        el.scrollTop += pxPerSec * dt;
        if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
          setPlaying(false);
          return;
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speed]);

  const handleReset = () => {
    setPlaying(false);
    if (scrollBoxRef.current) scrollBoxRef.current.scrollTop = 0;
  };

  const activeText =
    customText ||
    '[00:00 – 00:04 · HOOK]\nBạn đã từng thử hương vị hậu ngọt mật ong tự nhiên từ hạt Robusta chín cây Buôn Ma Thuột chưa?\n\n[00:04 – 00:18 · CÂU CHUYỆN]\nTại ROAR COFFEE®, mỗi mẻ rang đều được kiểm soát nhiệt độ riêng để giữ trọn tầng hương cacao và độ đậm bản lĩnh.\n\n[00:18 – 00:35 · KÊU GỌI]\nNhập mã ROAR15 ngay hôm nay để nhận ưu đãi mẻ rang mới nhất. Khơi bản lĩnh — Đậm chất riêng!';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16221D] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3.5 py-2 text-xs font-semibold transition"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Tạm dừng cuộn' : 'Chạy máy nhắc chữ'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#22342C] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#2D453A]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Về đầu
          </button>
          <button
            type="button"
            onClick={() => setMirrored((m) => !m)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              mirrored
                ? 'border-[#C6A667] bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#22342C] text-slate-700 dark:text-slate-200'
            }`}
          >
            <FlipHorizontal2 className="w-3.5 h-3.5" />
            Lật gương
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
          <label className="inline-flex items-center gap-2">
            <Gauge className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
            <span>Tốc độ: {speed}x</span>
            <input
              type="range"
              min={1}
              max={10}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="w-20 accent-[#00552B]"
            />
          </label>
          <label className="inline-flex items-center gap-2">
            <Type className="w-3.5 h-3.5 text-[#00552B] dark:text-[#C6A667]" />
            <span>Cỡ chữ: {fontSize}px</span>
            <input
              type="range"
              min={18}
              max={48}
              step={2}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-20 accent-[#00552B]"
            />
          </label>
        </div>
      </div>

      {/* Teleprompter Viewport */}
      <div className="relative rounded-2xl overflow-hidden border-2 border-[#00552B]/40 bg-slate-950 text-[#F8F5EF] shadow-inner">
        <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-12 border-y border-[#C6A667]/40 bg-amber-400/10 z-10" />
        <div
          ref={scrollBoxRef}
          className={`h-72 overflow-y-auto px-6 py-24 leading-relaxed whitespace-pre-wrap font-medium tracking-wide transition-transform ${
            mirrored ? '-scale-x-100' : ''
          }`}
          style={{ fontSize: `${fontSize}px` }}
        >
          {activeText}
        </div>
      </div>

      {/* Breakdown + Push */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
            Chỉnh sửa nhanh lời thoại nhắc chữ
          </label>
          <textarea
            rows={5}
            value={activeText}
            onChange={(e) => setCustomText(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#00552B]/40"
          />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16221D] p-3.5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {script?.title || 'Kịch bản Video ROAR COFFEE®'}
              </span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-[#00552B] dark:text-emerald-300">
                ~{script?.durationSec || 40} giây
              </span>
            </div>
            {script?.sections && script.sections.length > 0 && (
              <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                {script.sections.map((sec, idx) => (
                  <div key={idx} className="text-[11px] rounded-lg bg-white dark:bg-[#22342C] p-2 border border-slate-200/70 dark:border-slate-700/70">
                    <div className="font-semibold text-[#00552B] dark:text-[#C6A667]">
                      {sec.timecode} · {sec.label}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 italic">{sec.cue}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              onPushToScheduler(
                script?.title || 'Kịch bản Video ROAR COFFEE®',
                `${script?.caption || ''}\n\n${activeText}`.trim(),
                script?.hashtags || '#ROARCoffee #TikTokCoffee #KhoiBanLinh'
              )
            }
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C6A667] hover:bg-amber-400 text-[#111111] font-bold text-xs py-2.5 px-4 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Đẩy kịch bản vào Lịch đăng TikTok / Reels
          </button>
        </div>
      </div>
    </div>
  );
};

interface BrandCardDesignerProps {
  productName: string;
  productPrice: string;
  promoCode: string;
  topic: string;
  onNotify: (msg: string) => void;
}

const CARD_THEMES = {
  forest: {
    label: 'ROAR Forest Green',
    bgTop: '#06331C',
    bgBottom: '#0C1E15',
    accent: '#D9A760',
    textMain: '#FBF8F1',
    textSub: '#CBE3D4',
    badgeBg: '#D9A760',
    badgeText: '#141B16',
  },
  espresso: {
    label: 'Dark Espresso Roast',
    bgTop: '#241710',
    bgBottom: '#110B08',
    accent: '#E2B46D',
    textMain: '#FFF9F0',
    textSub: '#DEC7AC',
    badgeBg: '#E2B46D',
    badgeText: '#1B110B',
  },
  heritage: {
    label: 'Heritage Cream & Gold',
    bgTop: '#F8F2E4',
    bgBottom: '#EFE4CC',
    accent: '#00552B',
    textMain: '#141B16',
    textSub: '#48594F',
    badgeBg: '#00552B',
    badgeText: '#FFFFFF',
  },
} as const;

type BrandCardThemeKey = keyof typeof CARD_THEMES;

export const SocialFlowBrandCardDesigner: React.FC<BrandCardDesignerProps> = ({
  productName,
  productPrice,
  promoCode,
  topic,
  onNotify,
}) => {
  const [themeKey, setThemeKey] = useState<BrandCardThemeKey>('forest');
  const [headline, setHeadline] = useState(topic || 'KHƠI BẢN LĨNH · ĐẬM CHẤT RIÊNG');
  const [subtitle, setSubtitle] = useState(productName || 'ROAR Robusta Honey Buôn Ma Thuột — Rang Mộc Mới Mỗi Tuần');
  const [priceLabel, setPriceLabel] = useState(productPrice || 'Từ 185.000₫ · Hỗ trợ B2B & Mẫu thử');
  const [codeText, setCodeText] = useState((promoCode || 'ROAR15').toUpperCase());
  const [qrUrl, setQrUrl] = useState('https://roarcoffee.vn/promotions');
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (productName) setSubtitle(productName);
  }, [productName]);

  useEffect(() => {
    if (productPrice) setPriceLabel(productPrice);
  }, [productPrice]);

  useEffect(() => {
    if (promoCode) {
      const upper = promoCode.toUpperCase();
      setCodeText(upper);
      setQrUrl(`${window.location.origin}/promotions?code=${encodeURIComponent(upper)}`);
    }
  }, [promoCode]);

  useEffect(() => {
    if (topic) setHeadline(topic);
  }, [topic]);

  useEffect(() => {
    let active = true;
    generateGiftQrDataUrl(qrUrl || window.location.origin, 280)
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrUrl]);

  const theme = CARD_THEMES[themeKey];

  const handleDownloadPng = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, theme.bgTop);
    grad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1080);

    // Subtle decorative frame
    ctx.strokeStyle = theme.accent;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 3;
    ctx.strokeRect(46, 46, 988, 988);
    ctx.globalAlpha = 1;

    // Brand top bar
    ctx.fillStyle = theme.accent;
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText('ROAR COFFEE® · VIETNAM ROASTERY', 86, 125);

    ctx.fillStyle = theme.textSub;
    ctx.font = '500 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('KHƠI BẢN LĨNH. ĐẬM CHẤT RIÊNG.', 86, 165);

    // Headline wrapped
    ctx.fillStyle = theme.textMain;
    ctx.font = 'bold 64px Georgia, serif';
    const wrapText = (text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines: number) => {
      const words = text.split(/\s+/);
      let line = '';
      let currentY = y;
      let linesDrawn = 0;
      for (const word of words) {
        const testLine = line ? `${line} ${word}` : word;
        if (ctx.measureText(testLine).width > maxWidth && line) {
          ctx.fillText(line, x, currentY);
          line = word;
          currentY += lineHeight;
          linesDrawn += 1;
          if (linesDrawn >= maxLines - 1) break;
        } else {
          line = testLine;
        }
      }
      if (line) ctx.fillText(line, x, currentY);
      return currentY + lineHeight;
    };

    const nextY = wrapText(headline || 'ROAR COFFEE®', 86, 290, 900, 78, 3);

    // Subtitle / product
    ctx.fillStyle = theme.textSub;
    ctx.font = '600 34px system-ui, -apple-system, sans-serif';
    const afterSubY = wrapText(subtitle, 86, nextY + 24, 900, 48, 2);

    // Price / value line
    ctx.fillStyle = theme.accent;
    ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
    ctx.fillText(priceLabel, 86, afterSubY + 26);

    // Bottom info card
    ctx.fillStyle = themeKey === 'heritage' ? 'rgba(0, 85, 43, 0.08)' : 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(86, 680, 908, 290);

    // Voucher pill
    ctx.fillStyle = theme.badgeBg;
    ctx.fillRect(126, 730, 410, 84);
    ctx.fillStyle = theme.badgeText;
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('MÃ ƯU ĐÃI ĐỘC QUYỀN', 152, 762);
    ctx.font = 'bold 34px monospace';
    ctx.fillText(codeText || 'ROAR15', 152, 800);

    ctx.fillStyle = theme.textSub;
    ctx.font = '500 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('Quét mã QR để áp dụng ưu đãi trực tiếp', 126, 868);
    ctx.fillText('hoặc đặt bộ mẫu thử rang mới tại ROAR.', 126, 904);

    // Draw QR image
    if (qrDataUrl) {
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          ctx.fillStyle = '#FBF8F1';
          ctx.fillRect(722, 710, 232, 232);
          ctx.drawImage(img, 732, 720, 212, 212);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = qrDataUrl;
      });
    }

    const link = document.createElement('a');
    link.download = `roar-brand-card-${(codeText || 'promo').toLowerCase()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    onNotify('Đã xuất và tải xuống ảnh Brand Card ROAR (1080×1080 PNG)!');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Controls */}
      <div className="lg:col-span-5 space-y-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#16221D] p-4">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Tùy chỉnh Brand Card ROAR
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(CARD_THEMES) as BrandCardThemeKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setThemeKey(key)}
              className={`rounded-xl px-2.5 py-2 text-[11px] font-semibold border transition ${
                themeKey === key
                  ? 'border-[#00552B] bg-[#00552B] text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#22342C] text-slate-700 dark:text-slate-200'
              }`}
            >
              {CARD_THEMES[key].label.split(' ')[0]}
            </button>
          ))}
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Tiêu đề chính</label>
          <input
            type="text"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Sản phẩm / Mô tả</label>
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Giá / Thông điệp phụ</label>
            <input
              type="text"
              value={priceLabel}
              onChange={(e) => setPriceLabel(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Mã Voucher</label>
            <input
              type="text"
              value={codeText}
              onChange={(e) => setCodeText(e.target.value.toUpperCase())}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">Đường dẫn mã QR tự động</label>
          <input
            type="url"
            value={qrUrl}
            onChange={(e) => setQrUrl(e.target.value)}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
          />
        </div>

        <button
          type="button"
          onClick={handleDownloadPng}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white font-semibold text-xs py-2.5 px-4 transition"
        >
          <Download className="w-4 h-4" />
          Tải ảnh Brand Card (1080×1080 PNG)
        </button>
      </div>

      {/* Live Preview */}
      <div className="lg:col-span-7 flex justify-center">
        <div
          className="w-full max-w-[440px] aspect-square rounded-3xl p-6 flex flex-col justify-between shadow-xl border relative overflow-hidden"
          style={{
            background: `linear-gradient(135deg, ${theme.bgTop}, ${theme.bgBottom})`,
            borderColor: `${theme.accent}55`,
          }}
        >
          <div>
            <div className="text-[11px] font-bold tracking-[0.2em] uppercase" style={{ color: theme.accent }}>
              ROAR COFFEE® · VIETNAM ROASTERY
            </div>
            <div className="text-[10px] tracking-widest mt-0.5 opacity-80" style={{ color: theme.textSub }}>
              KHƠI BẢN LĨNH. ĐẬM CHẤT RIÊNG.
            </div>
            <h4 className="mt-5 text-2xl font-serif font-bold leading-snug line-clamp-3" style={{ color: theme.textMain }}>
              {headline || 'KHƠI BẢN LĨNH · ĐẬM CHẤT RIÊNG'}
            </h4>
            <p className="mt-2 text-xs font-medium line-clamp-2" style={{ color: theme.textSub }}>
              {subtitle}
            </p>
            <div className="mt-2.5 text-sm font-bold" style={{ color: theme.accent }}>
              {priceLabel}
            </div>
          </div>

          <div
            className="rounded-2xl p-4 flex items-center justify-between gap-3"
            style={{
              backgroundColor: themeKey === 'heritage' ? 'rgba(0, 85, 43, 0.08)' : 'rgba(255,255,255,0.06)',
            }}
          >
            <div className="min-w-0">
              <div
                className="inline-block rounded-lg px-3 py-1.5"
                style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
              >
                <div className="text-[9px] font-bold uppercase tracking-wider opacity-80">Mã ưu đãi</div>
                <div className="text-base font-mono font-extrabold leading-tight">{codeText || 'ROAR15'}</div>
              </div>
              <div className="mt-2 text-[11px] leading-snug" style={{ color: theme.textSub }}>
                Quét QR để đặt hàng & áp dụng mã trực tiếp tại ROAR COFFEE®.
              </div>
            </div>
            <div className="shrink-0 w-24 h-24 rounded-xl bg-[#F8F5EF] p-1.5 flex items-center justify-center shadow">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="ROAR QR" className="w-full h-full object-contain" />
              ) : (
                <QrCode className="w-10 h-10 text-[#111111]" />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
