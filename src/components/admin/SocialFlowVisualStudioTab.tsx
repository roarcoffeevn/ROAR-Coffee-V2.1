import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Download,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
  Stamp,
  Trash2,
  Upload,
} from 'lucide-react';

interface SocialFlowVisualStudioTabProps {
  products: any[];
  showToast: (msg: string) => void;
}

type VisualSubTab = 'carousel' | 'watermark' | 'smart_crop';

interface CarouselSlide {
  id: string;
  tag: string;
  headline: string;
  body: string;
  footer: string;
}

interface CarouselTheme {
  id: string;
  name: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  textPrimary: string;
  textMuted: string;
  cardBg: string;
}

const CAROUSEL_THEMES: CarouselTheme[] = [
  {
    id: 'roar_forest',
    name: 'ROAR Forest Gold',
    bgStart: '#003D25',
    bgEnd: '#001F13',
    accent: '#C6A667',
    textPrimary: '#FFFFFF',
    textMuted: '#D1FAE5',
    cardBg: 'rgba(255,255,255,0.08)',
  },
  {
    id: 'espresso_noir',
    name: 'Espresso Noir',
    bgStart: '#1C1410',
    bgEnd: '#0B0806',
    accent: '#E2B46D',
    textPrimary: '#FFFBF5',
    textMuted: '#D6C7B8',
    cardBg: 'rgba(226,180,109,0.1)',
  },
  {
    id: 'warm_highland',
    name: 'Warm Highland Cream',
    bgStart: '#FAF5EC',
    bgEnd: '#EFE4D2',
    accent: '#00552B',
    textPrimary: '#1A1A1A',
    textMuted: '#5C5144',
    cardBg: 'rgba(0,85,43,0.07)',
  },
  {
    id: 'sale_bold',
    name: 'Flash Sale Bold',
    bgStart: '#991B1B',
    bgEnd: '#450A0A',
    accent: '#FBBF24',
    textPrimary: '#FFFFFF',
    textMuted: '#FEE2E2',
    cardBg: 'rgba(251,191,36,0.12)',
  },
  {
    id: 'minimal_editorial',
    name: 'Minimal Editorial',
    bgStart: '#FFFFFF',
    bgEnd: '#F1F5F9',
    accent: '#003D25',
    textPrimary: '#0F172A',
    textMuted: '#475569',
    cardBg: 'rgba(15,23,42,0.05)',
  },
];

const DEFAULT_SLIDES: CarouselSlide[] = [
  {
    id: 'sl-1',
    tag: 'ROAR COFFEE® · BÍ QUYẾT CHỌN HẠT',
    headline: '3 Dấu Hiệu Nhận Biết Cà Phê Rang Mộc 100% Tại Nhà',
    body: 'Chỉ mất 15 giây quan sát bột cà phê và bọt nước sôi để biết ngay ly sáng của bạn có bị tẩm bơ cháy hay hương liệu hay không.',
    footer: 'Vuốt sang để xem chi tiết →',
  },
  {
    id: 'sl-2',
    tag: 'DẤU HIỆU 01 · MÙI HƯƠNG',
    headline: 'Thơm Dịu Tự Nhiên, Không Nồng Gắt Hương Liệu',
    body: 'Cà phê rang mộc chuẩn xưởng ROAR tỏa hương caramel, cacao và hạt rang dịu nhẹ, lưu hương rất sạch trên đầu mũi.',
    footer: 'ROARCOFFEE.VN · Xưởng Rang Nguyên Bản',
  },
  {
    id: 'sl-3',
    tag: 'DẤU HIỆU 02 · ĐỘ TƠI BỘT',
    headline: 'Bột Khô Tơi Nhẹ, Không Bết Dính Hay Nặng Tay',
    body: 'Hạt rang mộc không tẩm bơ đường nên bột xay cực kỳ tơi xốp, nổi đều trên mặt nước khi ủ phin hoặc nở bông khi pour-over.',
    footer: 'ROARCOFFEE.VN · 100% Hạt Chín Đỏ',
  },
  {
    id: 'sl-4',
    tag: 'DẤU HIỆU 03 · HẬU VỊ',
    headline: 'Uống Tỉnh Táo Êm Bụng, Hậu Ngọt Kéo Dài',
    body: 'Không gắt cổ, không bồn chồn tim đập nhanh. Một ly sáng đúng chuẩn giúp bạn tập trung trọn vẹn suốt 4 tiếng làm việc.',
    footer: 'Dùng mã ROAR15 cho đơn rang mới tuần này',
  },
];

type WatermarkPosition = 'bottom-right' | 'top-left' | 'center-diagonal' | 'tile-grid';
type PromoFrameStyle = 'none' | 'roar-heritage' | 'flash-sale' | 'tet-gold';
type ExportAspect = 'original' | '1:1' | '4:5' | '9:16';

interface UploadedPhoto {
  id: string;
  name: string;
  src: string;
}

interface CropPreset {
  id: string;
  platform: string;
  label: string;
  width: number;
  height: number;
  ratioText: string;
}

const CROP_PRESETS: CropPreset[] = [
  { id: 'fb_cover', platform: 'Facebook Page', label: 'Ảnh bìa Cover', width: 820, height: 312, ratioText: '820×312' },
  { id: 'avatar', platform: 'TikTok / IG', label: 'Avatar Thương Hiệu', width: 800, height: 800, ratioText: '800×800' },
  { id: 'yt_thumb', platform: 'YouTube', label: 'Thumbnail Video', width: 1280, height: 720, ratioText: '1280×720' },
  { id: 'ig_feed', platform: 'Shopee / IG', label: 'Ảnh Vuông Feed', width: 1080, height: 1080, ratioText: '1080×1080' },
  { id: 'zalo_oa', platform: 'Zalo OA', label: 'Banner Tin Broadcast', width: 1200, height: 628, ratioText: '1200×628' },
  { id: 'reels_916', platform: 'TikTok / Reels', label: 'Video Dọc 9:16', width: 1080, height: 1920, ratioText: '1080×1920' },
];

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 8
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
      lineCount += 1;
      if (lineCount >= maxLines - 1) break;
    } else {
      line = testLine;
    }
  }
  if (line && lineCount < maxLines) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function triggerCanvasDownload(canvas: HTMLCanvasElement, filename: string) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png', 0.96);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export const SocialFlowVisualStudioTab: React.FC<SocialFlowVisualStudioTabProps> = ({
  products,
  showToast,
}) => {
  const [subTab, setSubTab] = useState<VisualSubTab>('carousel');

  // ==================== 1. CAROUSEL STUDIO STATE ====================
  const [slides, setSlides] = useState<CarouselSlide[]>(DEFAULT_SLIDES);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [carouselThemeId, setCarouselThemeId] = useState<string>('roar_forest');
  const [carouselRatio, setCarouselRatio] = useState<'4:5' | '1:1'>('4:5');
  const [brandHandle, setBrandHandle] = useState('@roarcoffee.vn · ROAR COFFEE®');
  const [selectedCarouselProductId, setSelectedCarouselProductId] = useState('');
  const [carouselBgPhoto, setCarouselBgPhoto] = useState<string | null>(null);
  const carouselCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeTheme = CAROUSEL_THEMES.find((t) => t.id === carouselThemeId) || CAROUSEL_THEMES[0];
  const activeSlide = slides[activeSlideIdx] || slides[0];

  const renderCarouselToCanvas = async (
    canvas: HTMLCanvasElement,
    slide: CarouselSlide,
    idx: number,
    total: number
  ) => {
    const width = 1080;
    const height = carouselRatio === '4:5' ? 1350 : 1080;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, activeTheme.bgStart);
    grad.addColorStop(1, activeTheme.bgEnd);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Optional uploaded subtle background image
    if (carouselBgPhoto) {
      try {
        const bgImg = await loadHtmlImage(carouselBgPhoto);
        const scale = Math.max(width / bgImg.width, height / bgImg.height);
        const drawW = bgImg.width * scale;
        const drawH = bgImg.height * scale;
        ctx.save();
        ctx.globalAlpha = 0.18;
        ctx.drawImage(bgImg, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
        ctx.restore();
      } catch {
        // Ignore cross-origin error, gradient remains crisp
      }
    }

    // Subtle geometric heritage frame
    ctx.strokeStyle = activeTheme.accent;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 3;
    ctx.strokeRect(46, 46, width - 92, height - 92);
    ctx.globalAlpha = 1;

    // Top bar: brand handle & slide indicator
    ctx.fillStyle = activeTheme.accent;
    ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(brandHandle.toUpperCase(), 92, 118);

    const counterText = `${String(idx + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    const counterWidth = ctx.measureText(counterText).width;
    ctx.fillStyle = activeTheme.textMuted;
    ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(counterText, width - 92 - counterWidth, 118);

    // Tag pill
    const tagY = carouselRatio === '4:5' ? 250 : 210;
    ctx.fillStyle = activeTheme.cardBg;
    ctx.beginPath();
    ctx.roundRect(92, tagY - 38, Math.min(width - 184, ctx.measureText(slide.tag).width + 64), 56, 14);
    ctx.fill();

    ctx.fillStyle = activeTheme.accent;
    ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(slide.tag.toUpperCase(), 118, tagY);

    // Headline
    ctx.fillStyle = activeTheme.textPrimary;
    ctx.font = '800 66px Georgia, serif';
    const afterHeadY = wrapCanvasText(ctx, slide.headline, 92, tagY + 115, width - 184, 84, 4);

    // Accent divider
    ctx.fillStyle = activeTheme.accent;
    ctx.fillRect(92, afterHeadY + 12, 140, 7);

    // Body copy
    ctx.fillStyle = activeTheme.textMuted;
    ctx.font = '500 36px system-ui, -apple-system, sans-serif';
    wrapCanvasText(ctx, slide.body, 92, afterHeadY + 95, width - 184, 54, 6);

    // Bottom footer bar & dots
    const footerY = height - 108;
    ctx.fillStyle = activeTheme.textPrimary;
    ctx.font = '600 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(slide.footer, 92, footerY);

    // Pagination dots
    const dotSpacing = 22;
    const startDotsX = width - 92 - (total - 1) * dotSpacing;
    for (let d = 0; d < total; d += 1) {
      ctx.beginPath();
      ctx.arc(startDotsX + d * dotSpacing, footerY - 8, d === idx ? 8 : 5, 0, Math.PI * 2);
      ctx.fillStyle = d === idx ? activeTheme.accent : activeTheme.textMuted;
      ctx.globalAlpha = d === idx ? 1 : 0.4;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  useEffect(() => {
    if (subTab === 'carousel' && carouselCanvasRef.current && activeSlide) {
      void renderCarouselToCanvas(carouselCanvasRef.current, activeSlide, activeSlideIdx, slides.length);
    }
  }, [subTab, activeSlide, activeSlideIdx, slides.length, carouselThemeId, carouselRatio, brandHandle, carouselBgPhoto]);

  const handleAutoFillCarouselFromProduct = (productId: string) => {
    setSelectedCarouselProductId(productId);
    const prod = products.find((p) => String(p.id) === productId);
    if (!prod) return;
    const priceText = prod.price ? `${Number(prod.price).toLocaleString('vi-VN')}đ` : 'Giá xưởng ưu đãi';
    const generated: CarouselSlide[] = [
      {
        id: `sl-p1-${Date.now()}`,
        tag: `ROAR COFFEE® · ${prod.category || 'SPECIALTY'}`,
        headline: prod.name_vi || prod.name_en || 'Hạt Cà Phê Nguyên Bản',
        body: prod.short_description_vi || prod.description_vi?.slice(0, 150) || 'Rang mộc mẻ nhỏ hàng tuần tại xưởng ROAR COFFEE® Việt Nam.',
        footer: `Chỉ từ ${priceText} · Vuốt xem hồ sơ hương vị →`,
      },
      {
        id: `sl-p2-${Date.now()}`,
        tag: 'HỒ SƠ HƯƠNG VỊ & NGUỒN GỐC',
        headline: prod.origin_vi || 'Vùng Nguyên Liệu Tuyển Chọn Việt Nam',
        body: `Hương vị nổi bật: ${prod.tasting_notes_vi || 'Caramel, cacao đen, hậu ngọt kéo dài'}. Rang mới liên tục, đóng túi van 1 chiều giữ hương tối ưu.`,
        footer: '100% Không hương liệu · Không tẩm bơ',
      },
      {
        id: `sl-p3-${Date.now()}`,
        tag: 'GỢI Ý PHA CHẾ CHUẨN GU',
        headline: 'Pha Phin Đậm Đà Hay Pha Máy Crema Dày',
        body: 'Đội ngũ thợ rang ROAR hỗ trợ xay đúng cỡ cho Phin truyền thống, Espresso, Pour-Over hoặc Cold Brew theo đúng nhu cầu của bạn.',
        footer: 'Giao nhanh toàn quốc · Có giá sỉ cho quán B2B',
      },
      {
        id: `sl-p4-${Date.now()}`,
        tag: 'ƯU ĐÃI MẺ RANG TUẦN NÀY',
        headline: `Đặt Ngay ${prod.name_vi || 'ROAR COFFEE®'}`,
        body: `Mức giá niêm yết ${priceText}. Nhắn tin ngay hoặc đặt trực tiếp trên website roarcoffee.vn để nhận mẻ rang mới nhất trong tuần.`,
        footer: 'ROARCOFFEE.VN · Đánh Thức Bản Lĩnh Việt',
      },
    ];
    setSlides(generated);
    setActiveSlideIdx(0);
    if (prod.image_url) {
      setCarouselBgPhoto(prod.image_url);
    }
    showToast(`Đã tự động tạo bộ Carousel 4 slide từ "${prod.name_vi}"!`);
  };

  const handleDownloadAllSlides = async () => {
    const offscreen = document.createElement('canvas');
    for (let i = 0; i < slides.length; i += 1) {
      await renderCarouselToCanvas(offscreen, slides[i], i, slides.length);
      triggerCanvasDownload(offscreen, `roar-carousel-slide-${i + 1}-${carouselRatio.replace(':', 'x')}.png`);
      await new Promise((r) => setTimeout(r, 180));
    }
    showToast(`Đã tải xuống trọn bộ ${slides.length} ảnh Carousel PNG!`);
  };

  // ==================== 2. BATCH WATERMARK & FRAME STATE ====================
  const [wmPhotos, setWmPhotos] = useState<UploadedPhoto[]>([]);
  const [activeWmPhotoId, setActiveWmPhotoId] = useState<string>('');
  const [wmBrandText, setWmBrandText] = useState('ROAR COFFEE® · ROARCOFFEE.VN');
  const [wmPosition, setWmPosition] = useState<WatermarkPosition>('bottom-right');
  const [wmOpacity, setWmOpacity] = useState(0.75);
  const [wmFrame, setWmFrame] = useState<PromoFrameStyle>('roar-heritage');
  const [wmRibbon, setWmRibbon] = useState('RANG MỘC MỚI MỖI TUẦN');
  const [wmPriceBadge, setWmPriceBadge] = useState('CHỈ TỪ 145K');
  const [wmRatio, setWmRatio] = useState<ExportAspect>('1:1');
  const wmCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeWmPhoto = wmPhotos.find((p) => p.id === activeWmPhotoId) || wmPhotos[0] || null;

  const renderWatermarkToCanvas = async (canvas: HTMLCanvasElement, photo: UploadedPhoto) => {
    const img = await loadHtmlImage(photo.src);
    let outW = 1080;
    let outH = 1080;
    if (wmRatio === 'original') {
      outW = Math.min(1600, Math.max(800, img.naturalWidth || 1080));
      outH = Math.round((outW * (img.naturalHeight || 1080)) / (img.naturalWidth || 1080));
    } else if (wmRatio === '4:5') {
      outW = 1080;
      outH = 1350;
    } else if (wmRatio === '9:16') {
      outW = 1080;
      outH = 1920;
    }

    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Cover draw
    const scale = Math.max(outW / img.width, outH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, (outW - dw) / 2, (outH - dh) / 2, dw, dh);

    // Promo frames
    if (wmFrame === 'roar-heritage') {
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = Math.max(12, outW * 0.015);
      ctx.strokeRect(24, 24, outW - 48, outH - 48);
      ctx.fillStyle = 'rgba(0, 61, 37, 0.92)';
      ctx.fillRect(0, outH - 110, outW, 110);
      ctx.fillStyle = '#C6A667';
      ctx.font = `bold ${Math.round(outW * 0.032)}px system-ui, sans-serif`;
      ctx.fillText(wmRibbon || 'ROAR COFFEE® SPECIALTY', 48, outH - 44);
    } else if (wmFrame === 'flash-sale') {
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = Math.max(16, outW * 0.02);
      ctx.strokeRect(8, 8, outW - 16, outH - 16);
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(0, outH - 120, outW, 120);
      ctx.fillStyle = '#FEF08A';
      ctx.font = `900 ${Math.round(outW * 0.036)}px system-ui, sans-serif`;
      ctx.fillText(`⚡ ${wmRibbon || 'FLASH SALE ROAR'}`, 44, outH - 46);
    } else if (wmFrame === 'tet-gold') {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = Math.max(14, outW * 0.018);
      ctx.strokeRect(18, 18, outW - 36, outH - 36);
      ctx.fillStyle = 'rgba(127, 29, 29, 0.92)';
      ctx.fillRect(0, outH - 115, outW, 115);
      ctx.fillStyle = '#FDE68A';
      ctx.font = `bold ${Math.round(outW * 0.033)}px Georgia, serif`;
      ctx.fillText(wmRibbon || 'QUÀ TẶNG THƯỢNG HẠNG ROAR', 48, outH - 46);
    }

    // Price badge top-right
    if (wmPriceBadge.trim()) {
      const badgeW = Math.min(outW * 0.44, 380);
      const badgeH = 74;
      ctx.fillStyle = wmFrame === 'flash-sale' ? '#FACC15' : '#003D25';
      ctx.beginPath();
      ctx.roundRect(outW - badgeW - 36, 36, badgeW, badgeH, 16);
      ctx.fill();
      ctx.strokeStyle = '#C6A667';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = wmFrame === 'flash-sale' ? '#7F1D1D' : '#FFFFFF';
      ctx.font = `800 ${Math.round(outW * 0.028)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(wmPriceBadge.trim(), outW - badgeW / 2 - 36, 84);
      ctx.textAlign = 'left';
    }

    // Brand Watermark
    if (wmBrandText.trim()) {
      ctx.save();
      ctx.globalAlpha = wmOpacity;
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 8;
      const fontSize = Math.round(outW * 0.028);
      ctx.font = `800 ${fontSize}px system-ui, sans-serif`;

      if (wmPosition === 'bottom-right') {
        const tw = ctx.measureText(wmBrandText).width;
        const yPos = wmFrame === 'none' ? outH - 42 : outH - 44;
        ctx.fillText(wmBrandText, outW - tw - 44, yPos);
      } else if (wmPosition === 'top-left') {
        ctx.fillText(wmBrandText, 44, 78);
      } else if (wmPosition === 'center-diagonal') {
        ctx.translate(outW / 2, outH / 2);
        ctx.rotate(-Math.PI / 6);
        ctx.textAlign = 'center';
        ctx.font = `900 ${Math.round(outW * 0.045)}px system-ui, sans-serif`;
        ctx.fillText(wmBrandText, 0, 0);
      } else if (wmPosition === 'tile-grid') {
        ctx.rotate(-Math.PI / 8);
        ctx.font = `700 ${Math.round(outW * 0.024)}px system-ui, sans-serif`;
        for (let gx = -outW; gx < outW * 1.5; gx += 420) {
          for (let gy = -outH; gy < outH * 1.5; gy += 220) {
            ctx.fillText(wmBrandText, gx, gy);
          }
        }
      }
      ctx.restore();
    }
  };

  useEffect(() => {
    if (subTab === 'watermark' && wmCanvasRef.current && activeWmPhoto) {
      renderWatermarkToCanvas(wmCanvasRef.current, activeWmPhoto).catch(() => {});
    }
  }, [subTab, activeWmPhoto, wmBrandText, wmPosition, wmOpacity, wmFrame, wmRibbon, wmPriceBadge, wmRatio]);

  const handleUploadWmPhotos = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const id = `wm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          setWmPhotos((prev) => {
            const next = [...prev, { id, name: file.name, src: reader.result as string }];
            if (!activeWmPhotoId) setActiveWmPhotoId(id);
            return next;
          });
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleAddRoarProductPhoto = (prod: any) => {
    if (!prod?.image_url) {
      showToast('Sản phẩm này chưa có ảnh đại diện.');
      return;
    }
    const id = `prod-${prod.id}-${Date.now()}`;
    setWmPhotos((prev) => [...prev, { id, name: prod.name_vi || 'ROAR Product', src: prod.image_url }]);
    setActiveWmPhotoId(id);
    if (prod.price) {
      setWmPriceBadge(`${Number(prod.price).toLocaleString('vi-VN')}Đ`);
    }
    showToast(`Đã nạp ảnh "${prod.name_vi}" vào Batch Watermark Studio.`);
  };

  const handleDownloadAllWatermarked = async () => {
    if (wmPhotos.length === 0) return;
    const offscreen = document.createElement('canvas');
    let exported = 0;
    for (let i = 0; i < wmPhotos.length; i += 1) {
      try {
        await renderWatermarkToCanvas(offscreen, wmPhotos[i]);
        triggerCanvasDownload(offscreen, `roar-wm-${i + 1}-${wmPhotos[i].name.replace(/\.[^.]+$/, '')}.png`);
        exported += 1;
        await new Promise((r) => setTimeout(r, 180));
      } catch {
        // skip broken CORS external url
      }
    }
    showToast(`Đã xuất ${exported}/${wmPhotos.length} ảnh đóng dấu thương hiệu ROAR!`);
  };

  // ==================== 3. MULTI-PLATFORM SMART CROP STATE ====================
  const [cropSourcePhoto, setCropSourcePhoto] = useState<string | null>(null);
  const [cropFocalX, setCropFocalX] = useState(50);
  const [cropFocalY, setCropFocalY] = useState(50);
  const [cropZoom, setCropZoom] = useState(1.0);
  const [cropShowBadge, setCropShowBadge] = useState(true);

  const exportSingleCrop = async (preset: CropPreset) => {
    if (!cropSourcePhoto) {
      showToast('Vui lòng chọn hoặc tải 1 ảnh gốc trước khi xuất!');
      return;
    }
    try {
      const img = await loadHtmlImage(cropSourcePhoto);
      const canvas = document.createElement('canvas');
      canvas.width = preset.width;
      canvas.height = preset.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const baseScale = Math.max(preset.width / img.width, preset.height / img.height);
      const scale = baseScale * cropZoom;
      const drawW = img.width * scale;
      const drawH = img.height * scale;

      const maxOffsetX = Math.max(0, drawW - preset.width);
      const maxOffsetY = Math.max(0, drawH - preset.height);
      const offsetX = -(maxOffsetX * (cropFocalX / 100));
      const offsetY = -(maxOffsetY * (cropFocalY / 100));

      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

      if (cropShowBadge) {
        const badgeH = Math.max(36, Math.round(preset.height * 0.075));
        const fontSize = Math.max(15, Math.round(badgeH * 0.44));
        ctx.fillStyle = 'rgba(0, 61, 37, 0.88)';
        ctx.beginPath();
        ctx.roundRect(22, preset.height - badgeH - 22, Math.min(preset.width - 44, fontSize * 12), badgeH, 10);
        ctx.fill();
        ctx.fillStyle = '#C6A667';
        ctx.font = `bold ${fontSize}px system-ui, sans-serif`;
        ctx.fillText('ROAR COFFEE® · VN', 38, preset.height - 22 - badgeH * 0.34);
      }

      triggerCanvasDownload(canvas, `roar-${preset.id}-${preset.width}x${preset.height}.png`);
      showToast(`Đã xuất ảnh ${preset.platform} (${preset.ratioText})!`);
    } catch {
      showToast('Ảnh ngoài bị giới hạn CORS — hãy tải ảnh từ máy tính để xuất PNG sắc nét.');
    }
  };

  const exportAllCrops = async () => {
    if (!cropSourcePhoto) {
      showToast('Vui lòng tải ảnh gốc trước!');
      return;
    }
    for (const preset of CROP_PRESETS) {
      await exportSingleCrop(preset);
      await new Promise((r) => setTimeout(r, 180));
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('carousel')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'carousel'
                ? 'bg-[#00552B] text-white shadow-sm'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-4 h-4 text-[#C6A667]" />
            Carousel Studio (4:5 · 1:1)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('watermark')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'watermark'
                ? 'bg-[#00552B] text-white shadow-sm'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Stamp className="w-4 h-4 text-[#C6A667]" />
            Batch Watermark & Khung Sale
          </button>
          <button
            type="button"
            onClick={() => setSubTab('smart_crop')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'smart_crop'
                ? 'bg-[#00552B] text-white shadow-sm'
                : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            <Crop className="w-4 h-4 text-[#C6A667]" />
            Smart Crop 6 Tỷ Lệ Đa Kênh
          </button>
        </div>
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          Xuất PNG độ phân giải chuẩn Social 1080p ngay trên trình duyệt
        </span>
      </div>

      {/* ==================== SUBTAB 1: CAROUSEL STUDIO ==================== */}
      {subTab === 'carousel' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Controls Left */}
          <div className="xl:col-span-7 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Thiết Kế Bộ Ảnh Trượt Carousel (Facebook / Instagram / TikTok Photo)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Nạp nhanh nội dung từ sản phẩm ROAR hoặc chỉnh từng slide và tải trọn bộ PNG 1 chạm.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {(['4:5', '1:1'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setCarouselRatio(r)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                        carouselRatio === r
                          ? 'bg-[#003D25] text-[#C6A667] border-[#003D25]'
                          : 'bg-white dark:bg-[#0E1512] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      Tỷ lệ {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Product Fill + Theme Selector */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Tự động điền từ sản phẩm ROAR
                  </label>
                  <select
                    value={selectedCarouselProductId}
                    onChange={(e) => handleAutoFillCarouselFromProduct(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="">-- Chọn sản phẩm để dựng nhanh 4 slide --</option>
                    {products.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.name_vi || p.name_en} ({Number(p.price || 0).toLocaleString('vi-VN')}đ)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                    Chữ ký thương hiệu đầu slide
                  </label>
                  <input
                    value={brandHandle}
                    onChange={(e) => setBrandHandle(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              {/* Theme Swatches */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Bảng màu chủ đạo
                </label>
                <div className="flex flex-wrap gap-2">
                  {CAROUSEL_THEMES.map((theme) => (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={() => setCarouselThemeId(theme.id)}
                      className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold border transition ${
                        carouselThemeId === theme.id
                          ? 'border-[#C6A667] ring-2 ring-[#C6A667]/30 bg-slate-50 dark:bg-[#0E1512] text-slate-900 dark:text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15"
                        style={{ background: `linear-gradient(135deg, ${theme.bgStart}, ${theme.accent})` }}
                      />
                      {theme.name}
                    </button>
                  ))}
                  <label className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold border border-dashed border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#00552B] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Ảnh nền mờ
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const r = new FileReader();
                        r.onload = () => typeof r.result === 'string' && setCarouselBgPhoto(r.result);
                        r.readAsDataURL(f);
                      }}
                    />
                  </label>
                  {carouselBgPhoto && (
                    <button
                      type="button"
                      onClick={() => setCarouselBgPhoto(null)}
                      className="text-xs text-rose-600 hover:underline px-2"
                    >
                      Xóa ảnh nền
                    </button>
                  )}
                </div>
              </div>

              {/* Slide Tabs */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                {slides.map((sl, idx) => (
                  <button
                    key={sl.id}
                    type="button"
                    onClick={() => setActiveSlideIdx(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      idx === activeSlideIdx
                        ? 'bg-[#00552B] text-white'
                        : 'bg-slate-100 dark:bg-[#0E1512] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Slide {idx + 1}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const next: CarouselSlide = {
                      id: `sl-${Date.now()}`,
                      tag: `ĐIỂM NỔI BẬT 0${slides.length + 1}`,
                      headline: 'Tiêu đề ngắn gọn, đánh trúng nỗi đau khách hàng',
                      body: 'Nội dung giải thích súc tích 2–3 dòng để người xem đọc mượt trên điện thoại.',
                      footer: 'ROARCOFFEE.VN · Đặt ngay hôm nay',
                    };
                    setSlides((prev) => [...prev, next]);
                    setActiveSlideIdx(slides.length);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border border-dashed border-[#00552B] text-[#00552B] dark:text-[#C6A667] dark:border-[#C6A667]"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm slide
                </button>
                {slides.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSlides((prev) => prev.filter((_, i) => i !== activeSlideIdx));
                      setActiveSlideIdx((i) => Math.max(0, i - 1));
                    }}
                    className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Xóa slide này
                  </button>
                )}
              </div>

              {/* Active Slide Editor */}
              {activeSlide && (
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                      Nhãn chuyên mục (Tag)
                    </label>
                    <input
                      value={activeSlide.tag}
                      onChange={(e) =>
                        setSlides((prev) =>
                          prev.map((s, i) => (i === activeSlideIdx ? { ...s, tag: e.target.value } : s))
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                      Tiêu đề lớn (Headline)
                    </label>
                    <input
                      value={activeSlide.headline}
                      onChange={(e) =>
                        setSlides((prev) =>
                          prev.map((s, i) => (i === activeSlideIdx ? { ...s, headline: e.target.value } : s))
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-sm font-semibold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                      Nội dung diễn giải (Body)
                    </label>
                    <textarea
                      rows={3}
                      value={activeSlide.body}
                      onChange={(e) =>
                        setSlides((prev) =>
                          prev.map((s, i) => (i === activeSlideIdx ? { ...s, body: e.target.value } : s))
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                      Dòng kêu gọi chân trang (Footer CTA)
                    </label>
                    <input
                      value={activeSlide.footer}
                      onChange={(e) =>
                        setSlides((prev) =>
                          prev.map((s, i) => (i === activeSlideIdx ? { ...s, footer: e.target.value } : s))
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Live Canvas Preview Right */}
          <div className="xl:col-span-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4 shadow-sm sticky top-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Xem trước Slide {activeSlideIdx + 1}/{slides.length} ({carouselRatio})
                </span>
                <span className="text-[11px] text-slate-500">
                  {carouselRatio === '4:5' ? '1080 × 1350px' : '1080 × 1080px'}
                </span>
              </div>
              <div className="rounded-xl overflow-hidden bg-slate-900 flex items-center justify-center p-2">
                <canvas
                  ref={carouselCanvasRef}
                  className="w-full max-w-[360px] h-auto rounded-lg shadow-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!carouselCanvasRef.current) return;
                    triggerCanvasDownload(
                      carouselCanvasRef.current,
                      `roar-carousel-slide-${activeSlideIdx + 1}.png`
                    );
                    showToast(`Đã tải Slide ${activeSlideIdx + 1} PNG!`);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#0E1512] dark:hover:bg-slate-800 text-slate-900 dark:text-white py-2.5 px-3 text-xs font-bold transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải Slide Này
                </button>
                <button
                  type="button"
                  onClick={handleDownloadAllSlides}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white py-2.5 px-3 text-xs font-bold transition shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#C6A667]" />
                  Tải Trọn Bộ ({slides.length} PNG)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUBTAB 2: BATCH WATERMARK & FRAME ==================== */}
      {subTab === 'watermark' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Đóng Dấu Bản Quyền & Khung Khuyến Mãi Hàng Loạt
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tải nhiều ảnh sản phẩm / hậu trường xưởng rang và áp cùng lúc khung ROAR + tem giá + watermark.
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3.5 py-2 text-xs font-bold cursor-pointer transition">
                  <Upload className="w-3.5 h-3.5 text-[#C6A667]" />
                  Tải Nhiều Ảnh Lên
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => handleUploadWmPhotos(e.target.files)}
                  />
                </label>
              </div>

              {/* Quick pick from ROAR catalog */}
              {products.length > 0 && (
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    Hoặc lấy nhanh ảnh từ danh mục sản phẩm ROAR
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {products.slice(0, 6).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleAddRoarProductPhoto(p)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] hover:border-[#00552B] px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition"
                      >
                        <ImageIcon className="w-3 h-3 text-[#C6A667]" />
                        {(p.name_vi || p.name_en || '').slice(0, 26)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Photo queue strip */}
              {wmPhotos.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  {wmPhotos.map((ph) => (
                    <div
                      key={ph.id}
                      onClick={() => setActiveWmPhotoId(ph.id)}
                      className={`relative w-16 h-16 rounded-xl overflow-hidden border-2 cursor-pointer transition ${
                        activeWmPhoto?.id === ph.id
                          ? 'border-[#C6A667] scale-105'
                          : 'border-slate-200 dark:border-slate-700 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img src={ph.src} alt={ph.name} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setWmPhotos((prev) => prev.filter((item) => item.id !== ph.id));
                        }}
                        className="absolute top-0.5 right-0.5 bg-black/70 text-white rounded-full p-0.5"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Settings Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Chữ Watermark thương hiệu
                  </label>
                  <input
                    value={wmBrandText}
                    onChange={(e) => setWmBrandText(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Vị trí đóng dấu
                  </label>
                  <select
                    value={wmPosition}
                    onChange={(e) => setWmPosition(e.target.value as WatermarkPosition)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="bottom-right">Góc phải dưới (Gọn đẹp)</option>
                    <option value="top-left">Góc trái trên</option>
                    <option value="center-diagonal">Chéo giữa chống sao chép</option>
                    <option value="tile-grid">Phủ lưới chéo toàn ảnh</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Khung chiến dịch (Promo Frame)
                  </label>
                  <select
                    value={wmFrame}
                    onChange={(e) => setWmFrame(e.target.value as PromoFrameStyle)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="roar-heritage">ROAR Heritage (Xanh Rừng & Viền Vàng)</option>
                    <option value="flash-sale">Flash Sale Đỏ Vàng Nổi Bật</option>
                    <option value="tet-gold">Quà Tặng / Lễ Tết Đỏ Đô</option>
                    <option value="none">Không dùng khung (Chỉ đóng dấu)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Tỷ lệ xuất ảnh
                  </label>
                  <select
                    value={wmRatio}
                    onChange={(e) => setWmRatio(e.target.value as ExportAspect)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="1:1">Vuông 1:1 (1080×1080 — Shopee / FB / IG)</option>
                    <option value="4:5">Chân dung 4:5 (1080×1350 — Feed tối ưu)</option>
                    <option value="9:16">Dọc 9:16 (1080×1920 — Story / Reels)</option>
                    <option value="original">Giữ nguyên tỷ lệ gốc</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Dòng chữ thanh chân khung
                  </label>
                  <input
                    value={wmRibbon}
                    onChange={(e) => setWmRibbon(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                    Tem giá / Ưu đãi góc phải trên
                  </label>
                  <input
                    value={wmPriceBadge}
                    onChange={(e) => setWmPriceBadge(e.target.value)}
                    placeholder="VD: CHỈ TỪ 145K hoặc GIẢM 15%"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                  <span>Độ đậm Watermark</span>
                  <span>{Math.round(wmOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={wmOpacity}
                  onChange={(e) => setWmOpacity(Number(e.target.value))}
                  className="w-full accent-[#00552B]"
                />
              </div>
            </div>
          </div>

          <div className="xl:col-span-5">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4 shadow-sm sticky top-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Xem trước Watermark ({wmPhotos.length} ảnh trong hàng đợi)
                </span>
              </div>
              {activeWmPhoto ? (
                <>
                  <div className="rounded-xl overflow-hidden bg-slate-900 flex items-center justify-center p-2">
                    <canvas ref={wmCanvasRef} className="w-full max-w-[360px] h-auto rounded-lg shadow-lg" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!wmCanvasRef.current) return;
                        triggerCanvasDownload(wmCanvasRef.current, `roar-watermarked-${activeWmPhoto.name}.png`);
                        showToast('Đã tải ảnh hiện tại!');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#0E1512] text-slate-900 dark:text-white py-2.5 px-3 text-xs font-bold transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Tải Ảnh Này
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadAllWatermarked}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white py-2.5 px-3 text-xs font-bold transition"
                    >
                      <Check className="w-3.5 h-3.5 text-[#C6A667]" />
                      Xuất Hàng Loạt ({wmPhotos.length})
                    </button>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-2">
                  <ImageIcon className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tải ảnh từ máy tính hoặc bấm chọn nhanh sản phẩm ROAR ở bên trái để bắt đầu đóng dấu.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SUBTAB 3: MULTI-PLATFORM 6-RATIO SMART CROP ==================== */}
      {subTab === 'smart_crop' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-5 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Smart Crop 1 Ảnh Ra 6 Khung Hình Đa Nền Tảng
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Căn tâm điểm sản phẩm (Focal Point) và tải cùng lúc ảnh chuẩn Facebook Cover, TikTok Avatar, YouTube, Shopee/IG, Zalo OA & Reels 9:16.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#00552B] hover:bg-[#003D25] text-white px-3.5 py-2 text-xs font-bold cursor-pointer transition">
                  <Upload className="w-3.5 h-3.5 text-[#C6A667]" />
                  Chọn 1 Ảnh Gốc
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const r = new FileReader();
                      r.onload = () => typeof r.result === 'string' && setCropSourcePhoto(r.result);
                      r.readAsDataURL(f);
                    }}
                  />
                </label>
                <button
                  type="button"
                  disabled={!cropSourcePhoto}
                  onClick={exportAllCrops}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#C6A667] hover:bg-amber-400 disabled:opacity-40 text-[#111111] px-3.5 py-2 text-xs font-bold transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải Cả 6 Định Dạng PNG
                </button>
              </div>
            </div>

            {/* Quick pick from ROAR catalog */}
            {products.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mr-1">
                  Ảnh ROAR có sẵn:
                </span>
                {products.slice(0, 5).map((p) =>
                  p.image_url ? (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setCropSourcePhoto(p.image_url)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0E1512] hover:border-[#00552B] px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                    >
                      {(p.name_vi || p.name_en || '').slice(0, 24)}
                    </button>
                  ) : null
                )}
              </div>
            )}

            {/* Focal Point & Zoom controls */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 items-center">
              <div>
                <div className="flex justify-between text-[11px] font-bold text-slate-500 mb-1">
                  <span>Tâm ngang (X)</span>
                  <span>{cropFocalX}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={cropFocalX}
                  onChange={(e) => setCropFocalX(Number(e.target.value))}
                  className="w-full accent-[#00552B]"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] font-bold text-slate-500 mb-1">
                  <span>Tâm dọc (Y)</span>
                  <span>{cropFocalY}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={cropFocalY}
                  onChange={(e) => setCropFocalY(Number(e.target.value))}
                  className="w-full accent-[#00552B]"
                />
              </div>
              <div>
                <div className="flex justify-between text-[11px] font-bold text-slate-500 mb-1">
                  <span>Phóng to (Zoom)</span>
                  <span>{cropZoom.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={2.2}
                  step={0.1}
                  value={cropZoom}
                  onChange={(e) => setCropZoom(Number(e.target.value))}
                  className="w-full accent-[#00552B]"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cropShowBadge}
                  onChange={(e) => setCropShowBadge(e.target.checked)}
                  className="rounded accent-[#00552B]"
                />
                Gắn nhãn nhỏ ROAR COFFEE®
              </label>
            </div>
          </div>

          {/* 6-Ratio Preview Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {CROP_PRESETS.map((preset) => (
              <div
                key={preset.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16221D] p-4 flex flex-col justify-between gap-3 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{preset.platform}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{preset.label}</div>
                  </div>
                  <span className="rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-[#00552B] dark:text-[#C6A667] px-2 py-0.5 text-[10px] font-mono font-bold">
                    {preset.ratioText}
                  </span>
                </div>

                <div className="w-full bg-slate-100 dark:bg-[#0E1512] rounded-xl overflow-hidden flex items-center justify-center p-2 min-h-[155px]">
                  <div
                    className="relative overflow-hidden rounded-lg bg-slate-900 shadow-inner max-h-[180px] max-w-full"
                    style={{
                      aspectRatio: `${preset.width} / ${preset.height}`,
                      width: preset.width >= preset.height ? '100%' : 'auto',
                      height: preset.height > preset.width ? '170px' : 'auto',
                    }}
                  >
                    {cropSourcePhoto ? (
                      <>
                        <img
                          src={cropSourcePhoto}
                          alt={preset.label}
                          className="w-full h-full object-cover transition-transform duration-150"
                          style={{
                            objectPosition: `${cropFocalX}% ${cropFocalY}%`,
                            transform: `scale(${cropZoom})`,
                          }}
                        />
                        {cropShowBadge && (
                          <span className="absolute bottom-1.5 left-1.5 rounded bg-[#003D25]/90 text-[#C6A667] px-1.5 py-0.5 text-[8px] font-bold tracking-wider">
                            ROAR COFFEE®
                          </span>
                        )}
                      </>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400 p-4 text-center">
                        Chọn 1 ảnh gốc để xem khung {preset.ratioText}
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!cropSourcePhoto}
                  onClick={() => exportSingleCrop(preset)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-[#00552B] hover:text-white dark:bg-[#0E1512] dark:hover:bg-[#00552B] disabled:opacity-40 text-slate-800 dark:text-slate-200 py-2 px-3 text-xs font-bold transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tải {preset.ratioText} PNG
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
