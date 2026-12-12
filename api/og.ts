import type { IncomingMessage, ServerResponse } from 'http';
import fs from 'fs';
import path from 'path';

const SITE_ORIGIN = 'https://roarcoffee.vn';
const DEFAULT_IMAGE = `${SITE_ORIGIN}/og-thumbnail.png`;
const SITE_NAME = 'ROAR COFFEE®';

interface SnapshotProduct {
  slug?: string;
  sku?: string;
  name_vi?: string;
  name_en?: string;
  subtitle_vi?: string;
  description_vi?: string;
  tasting_notes_vi?: string;
  origin_region?: string;
  price_vnd?: number;
  inventory?: number;
  status?: string;
  image_key?: string;
  variants_json?: string;
}

interface SnapshotArticle {
  slug?: string;
  title_vi?: string;
  title_en?: string;
  excerpt_vi?: string;
  author?: string;
  published_at?: string;
  image_key?: string;
  category?: string;
}

interface SnapshotCache {
  products: SnapshotProduct[];
  articles: SnapshotArticle[];
}

let cachedSnapshot: SnapshotCache | null = null;

function loadSnapshot(): SnapshotCache {
  if (cachedSnapshot) return cachedSnapshot;
  try {
    const candidates = [
      path.join(process.cwd(), 'public', 'roar-snapshot.json'),
      path.join(process.cwd(), 'dist', 'roar-snapshot.json'),
    ];
    for (const filePath of candidates) {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw) as {
          tables?: {
            products?: SnapshotProduct[];
            journal_articles?: SnapshotArticle[];
          };
        };
        cachedSnapshot = {
          products: Array.isArray(parsed?.tables?.products) ? parsed.tables!.products! : [],
          articles: Array.isArray(parsed?.tables?.journal_articles) ? parsed.tables!.journal_articles! : [],
        };
        return cachedSnapshot;
      }
    }
  } catch {
    // Graceful fallback to static route metadata
  }
  return { products: [], articles: [] };
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonLd(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

function resolveAbsoluteImage(imageKey?: string): string {
  if (!imageKey) return DEFAULT_IMAGE;
  const trimmed = imageKey.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${SITE_ORIGIN}${trimmed}`;
  return DEFAULT_IMAGE;
}

function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}₫`;
}

function resolveProductMinPrice(product: SnapshotProduct): number {
  let minPrice = typeof product.price_vnd === 'number' && product.price_vnd > 0 ? product.price_vnd : 0;
  if (product.variants_json) {
    try {
      const variants = JSON.parse(product.variants_json) as Array<{ priceVnd?: number }>;
      if (Array.isArray(variants)) {
        for (const v of variants) {
          if (typeof v?.priceVnd === 'number' && v.priceVnd > 0) {
            minPrice = minPrice === 0 ? v.priceVnd : Math.min(minPrice, v.priceVnd);
          }
        }
      }
    } catch {
      // ignore malformed variants_json
    }
  }
  return minPrice;
}

function sanitizePath(rawPath: string): string {
  const cleaned = String(rawPath || '/').split('?')[0].split('#')[0].trim();
  if (!cleaned.startsWith('/')) return '/';
  // Reject protocol-relative paths
  if (cleaned.startsWith('//')) return '/';
  return cleaned.replace(/[^a-zA-Z0-9/_-]/g, '');
}

interface RouteMeta {
  title: string;
  description: string;
  image: string;
  type: 'website' | 'product' | 'article';
  canonicalUrl: string;
  extraMetaTags?: string[];
  jsonLd: Record<string, unknown>;
}

const STATIC_ROUTE_META: Record<string, { title: string; description: string; schemaType?: string }> = {
  '/shop': {
    title: 'Cửa Hàng Cà Phê Rang Mộc & Nhân Xanh 27 SKU | ROAR COFFEE®',
    description:
      'Khám phá đầy đủ bộ sưu tập ROAR COFFEE®: Cà phê rang xay, hạt rang S18, phin giấy, 27 SKU nhân xanh chuẩn xuất khẩu, tiêu hữu cơ & hạt dinh dưỡng.',
    schemaType: 'CollectionPage',
  },
  '/b2b': {
    title: 'Cung Ứng Cà Phê Sỉ Quán, OEM & Xuất Khẩu B2B | ROAR COFFEE®',
    description:
      'Đối tác cung ứng cà phê rang mộc & nhân xanh Tây Nguyên chuẩn FOB/CIF cho chuỗi quán, nhà phân phối, khách sạn và đối tác quốc tế.',
    schemaType: 'WebPage',
  },
  '/coffee-lab': {
    title: 'ROAR Coffee Lab — Công Cụ Barista, Tỷ Lệ Pha & Thẩm Định Gu | ROAR COFFEE®',
    description:
      'Bộ công cụ pha chế tương tác chuẩn Barista: tính tỷ lệ nước/cà phê Phin, Espresso, V60, Cold Brew, tính giá vốn ly quán & trắc nghiệm gu vị.',
    schemaType: 'WebApplication',
  },
  '/gift': {
    title: 'Quà Tặng Doanh Nghiệp & Hộp Quà Cà Phê Cao Cấp | ROAR COFFEE®',
    description:
      'Thiết kế hộp quà Tết, quà tặng đối tác B2B khắc logo riêng với cà phê đặc sản Tây Nguyên & đặc sản cao nguyên từ ROAR COFFEE®.',
    schemaType: 'CollectionPage',
  },
  '/gia-thi-truong': {
    title: 'Giá Cà Phê Hôm Nay — Tây Nguyên, London Robusta & New York Arabica | ROAR COFFEE®',
    description:
      'Cập nhật nhanh giá cà phê nhân xô Đắk Lắk, Lâm Đồng, Gia Lai, Đắk Nông cùng sàn London Robusta & New York Arabica trực quan theo ngày.',
    schemaType: 'WebApplication',
  },
  '/lich-nhac-giong-noi': {
    title: 'Lịch Nhắc Giọng Nói & Âm Lịch Việt Nam Thông Minh | ROAR COFFEE®',
    description:
      'Tiện ích lịch vạn niên âm dương, tạo lịch nhắc nhở bằng giọng nói tự nhiên, đồng bộ đa thiết bị hoàn toàn miễn phí từ ROAR COFFEE®.',
    schemaType: 'WebApplication',
  },
  '/play': {
    title: 'ROAR Play — Săn Xu, Vòng Quay & Ưu Đãi Cà Phê Mỗi Ngày | ROAR COFFEE®',
    description:
      'Trải nghiệm mini-game nhận xu ROAR, đổi mã giảm giá cà phê rang mộc và quà tặng độc quyền mỗi ngày.',
    schemaType: 'WebApplication',
  },
  '/he-thong-cua-hang': {
    title: 'Hệ Thống Cửa Hàng & Xưởng Rang ROAR COFFEE®',
    description:
      'Tìm địa chỉ cửa hàng trải nghiệm, xưởng rang mộc và điểm kết nối đại lý ROAR COFFEE® trên toàn quốc.',
    schemaType: 'WebPage',
  },
  '/tinh-calo-ly-ca-phe': {
    title: 'Tính Calo, Đường & Macro Ly Cà Phê Việt (Eat-Clean / Keto) | ROAR COFFEE®',
    description:
      'Tính nhanh Kcal, lượng đường, protein/fat/carb của ly cà phê sữa đá, bạc xỉu, cà phê muối, cà phê trứng và đổi công thức Eat-Clean 1 chạm.',
    schemaType: 'WebApplication',
  },
  '/soi-nhan-ca-phe-sach': {
    title: 'Soi Thành Phần & Kiểm Định Cà Phê Sạch Rang Mộc 100% | ROAR COFFEE®',
    description:
      'Kiểm tra nhanh phụ gia độn bắp, đậu nành, bơ, caramel trên bao bì cà phê, chấm điểm Thuần Khiết 0–100 và xem 3 bài test nhận biết tại nhà.',
    schemaType: 'WebApplication',
  },
  '/ca-phe-du-lich': {
    title: 'Lập Kế Hoạch Cà Phê Du Lịch & Camping Theo Độ Cao | ROAR COFFEE®',
    description:
      'Tính số gói cà phê phin giấy theo ngày đi, hiệu chỉnh nhiệt độ nước sôi tại Đà Lạt, Sapa, Măng Đen và checklist dụng cụ pha gọn nhẹ.',
    schemaType: 'WebApplication',
  },
  '/can-pha-che-bluetooth': {
    title: 'Cân Pha Chế Bluetooth & Biểu Đồ Tốc Độ Rót (Flow-Rate) | ROAR COFFEE®',
    description:
      'Kết nối cân pha chế Web Bluetooth hoặc mô phỏng rót Pour-Over/V60, theo dõi biểu đồ Weight × Flow-Rate theo giây và lưu Nhật Ký Chiết Xuất.',
    schemaType: 'WebApplication',
  },
  '/kiem-dinh-nhan-xanh': {
    title: 'Máy Đếm Lỗi Cà Phê Nhân Xanh Chuẩn SCA / CQI (Mẫu 350g) | ROAR COFFEE®',
    description:
      'Đếm lỗi Cat 1 & Cat 2 quy đổi Full Defect Equivalents chuẩn quốc tế, kiểm tra độ ẩm, cỡ sàng S18/S16 và in phiếu QC nhân xanh A4.',
    schemaType: 'WebApplication',
  },
  '/eudr-xuat-khau': {
    title: 'Kiểm Tra Tọa Độ Xuất Khẩu Châu Âu EUDR (GeoJSON DDS) | ROAR COFFEE®',
    description:
      'Xác thực tọa độ WGS84 6 chữ số, tự tính diện tích hecta polygon >4ha chuẩn EUDR không phá rừng và tải tệp .geojson nộp hồ sơ DDS.',
    schemaType: 'WebApplication',
  },
  '/cham-diem-mat-bang-quan': {
    title: 'Chấm Điểm Mặt Bằng Mở Quán Café & So Sánh 3 Vị Trí | ROAR COFFEE®',
    description:
      'Thẩm định mặt bằng quán qua 10 tiêu chí F&B, cảnh báo Red Flag, tính số ly tối thiểu trả tiền thuê nhà và so sánh trực quan 3 địa điểm.',
    schemaType: 'WebApplication',
  },
  '/tinh-gia-san-tmdt': {
    title: 'Tính Giá Bán, Phí Sàn Shopee / TikTok Shop / Lazada & ROAS Hòa Vốn | ROAR COFFEE®',
    description:
      'Tính lãi ròng từng gói cà phê đóng gói trên 4 sàn TMĐT sau phí cố định, thanh toán, Freeship Xtra, hoa hồng KOC, thuế và chi phí quảng cáo.',
    schemaType: 'WebApplication',
  },
  '/thiet-ke-tem-nhan-ca-phe': {
    title: 'Thiết Kế & In Tem Nhãn Túi Cà Phê Chuẩn Nghị Định 43 + EAN-13 | ROAR COFFEE®',
    description:
      'Kiểm tra đủ 7 thông tin bắt buộc trên bao bì cà phê, tạo mã vạch GS1 EAN-13 kèm QR truy xuất mẻ rang và tải file in nhiệt 50×70mm / 70×100mm.',
    schemaType: 'WebApplication',
  },
  '/phan-tich-me-rang-ror': {
    title: 'Phân Tích Mẻ Rang Chuyên Sâu DTR% & Biểu Đồ RoR (Artisan CSV) | ROAR COFFEE®',
    description:
      'Nạp log CSV từ Artisan/Cropster vẽ đường nhiệt Bean Temp × RoR, tính DTR%, hao hụt rang và tự động chẩn đoán lỗi Crash, Flick, Baking.',
    schemaType: 'WebApplication',
  },
  '/chon-may-pha-ca-phe': {
    title: 'Tư Vấn Chọn Máy Pha & Máy Xay Cà Phê Theo Ngân Sách & Công Suất | ROAR COFFEE®',
    description:
      'Gợi ý cấu hình máy pha Espresso, máy xay và hệ lọc nước tối ưu cho Gia đình, Văn phòng, Xe Take-away và Quán 1–2 Group kèm bảng hoàn vốn.',
    schemaType: 'WebApplication',
  },
  '/mua-ngay': {
    title: 'Cà Phê Rang Mộc 100% Hái Chín Tây Nguyên — Combo Ưu Đãi Đến 22% | ROAR COFFEE®',
    description:
      'Không tẩm bơ, không độn đậu nành/bắp. Giao tươi trong 48h sau hạ mẻ, chọn cỡ xay theo dụng cụ pha, Freeship 0₫ & đổi gu miễn phí 7 ngày.',
    schemaType: 'OfferCatalog',
  },
  '/landing': {
    title: 'Cà Phê Rang Mộc 100% Hái Chín Tây Nguyên — Combo Ưu Đãi Đến 22% | ROAR COFFEE®',
    description:
      'Không tẩm bơ, không độn đậu nành/bắp. Giao tươi trong 48h sau hạ mẻ, chọn cỡ xay theo dụng cụ pha, Freeship 0₫ & đổi gu miễn phí 7 ngày.',
    schemaType: 'OfferCatalog',
  },
};

const ROUTE_FAQ_SNIPPETS: Record<string, Array<{ q: string; a: string }>> = {
  '/mua-ngay': [
    {
      q: 'Cà phê ROAR có cam kết 100% rang mộc không tẩm bơ, đậu nành không?',
      a: 'Có. Mọi lô hạt ROAR COFFEE® đều rang mộc 100% từ hạt hái chín Tây Nguyên, không độn đậu nành/bắp, không tẩm bơ thực vật hay hương liệu tổng hợp.',
    },
    {
      q: 'Khi đặt hàng có được chọn cỡ xay theo phin hoặc máy pha không?',
      a: 'Có. Bạn có thể chọn Nguyên hạt, Xay pha Phin truyền thống, Xay máy Espresso hoặc Xay Pour-Over / Cold Brew ngay tại trang đặt hàng.',
    },
  ],
  '/tinh-calo-ly-ca-phe': [
    {
      q: '1 ly cà phê sữa đá Việt Nam bao nhiêu calo?',
      a: 'Một ly cà phê sữa đá tiêu chuẩn (phin Robusta + 30ml sữa đặc) chứa khoảng 135–160 kcal và 18–22g đường.',
    },
    {
      q: 'Cà phê đen rang mộc không đường có giảm cân không?',
      a: 'Cà phê đen rang mộc nguyên chất chỉ chứa 2–5 kcal, 0g đường và giàu chất chống oxy hóa Chlorogenic Acid phù hợp chế độ Eat-Clean & Keto.',
    },
  ],
  '/soi-nhan-ca-phe-sach': [
    {
      q: 'Làm sao phân biệt cà phê nguyên chất và cà phê độn đậu nành, bắp?',
      a: 'Bột cà phê rang mộc thật nhẹ, nổi lâu trên mặt nước lọc và tan màu nâu cánh gián chậm; cà phê độn bắp/đậu nành nặng, chìm nhanh và loang đen kịt.',
    },
    {
      q: 'Tại sao cà phê rang mộc thật có màu nâu cánh gián chứ không đen đặc?',
      a: 'Không tẩm màu Caramel E150d nên cà phê nguyên chất luôn có màu nâu hổ phách đến nâu cánh gián trong trẻo khi tan đá.',
    },
  ],
  '/cham-diem-mat-bang-quan': [
    {
      q: 'Tiền thuê mặt bằng quán cà phê nên chiếm bao nhiêu phần trăm doanh thu?',
      a: 'Mức an toàn cho quán cà phê F&B là 10%–18% doanh thu dự kiến để đảm bảo biên lợi nhuận và hoàn vốn ổn định.',
    },
  ],
  '/tinh-gia-san-tmdt': [
    {
      q: 'Làm sao tính ROAS hòa vốn khi bán cà phê trên Shopee / TikTok Shop?',
      a: 'ROAS hòa vốn = Giá bán / Lợi nhuận gộp trước quảng cáo sau khi trừ giá vốn, bao bì, phí sàn, Freeship Xtra, hoa hồng KOC và thuế.',
    },
  ],
};

function buildRouteMeta(reqPath: string): RouteMeta {
  const cleanPath = sanitizePath(reqPath);
  const canonicalUrl = `${SITE_ORIGIN}${cleanPath === '/' ? '/' : cleanPath}`;
  const snapshot = loadSnapshot();

  // 1. Dynamic Product page: /product/:slug
  const productMatch = cleanPath.match(/^\/product\/([^/]+)$/);
  if (productMatch) {
    const slug = decodeURIComponent(productMatch[1]);
    const product = snapshot.products.find((p) => p.slug === slug);
    if (product) {
      const name = product.name_vi || product.name_en || 'Sản phẩm ROAR COFFEE®';
      const minPrice = resolveProductMinPrice(product);
      const priceLabel = minPrice > 0 ? ` — Chỉ từ ${formatVnd(minPrice)}` : '';
      const rawDesc =
        product.subtitle_vi ||
        product.tasting_notes_vi ||
        product.description_vi ||
        'Cà phê rang mộc nguyên chất Tây Nguyên từ ROAR COFFEE® Vietnam.';
      const description = rawDesc.replace(/\s+/g, ' ').trim().slice(0, 185);
      const image = resolveAbsoluteImage(product.image_key);
      const inStock = typeof product.inventory === 'number' ? product.inventory > 0 : true;

      const extraMetaTags: string[] = [];
      if (minPrice > 0) {
        extraMetaTags.push(`<meta property="product:price:amount" content="${minPrice}" />`);
        extraMetaTags.push(`<meta property="product:price:currency" content="VND" />`);
      }
      extraMetaTags.push(
        `<meta property="product:availability" content="${inStock ? 'in stock' : 'out of stock'}" />`
      );

      return {
        title: `${name}${priceLabel} | ${SITE_NAME}`,
        description,
        image,
        type: 'product',
        canonicalUrl,
        extraMetaTags,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name,
          sku: product.sku || slug,
          description,
          image: [image],
          brand: { '@type': 'Brand', name: SITE_NAME },
          offers: {
            '@type': 'Offer',
            url: canonicalUrl,
            priceCurrency: 'VND',
            price: minPrice || 0,
            availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            seller: { '@type': 'Organization', name: SITE_NAME },
          },
        },
      };
    }
  }

  // 2. Dynamic Journal article: /journal/:slug
  const journalMatch = cleanPath.match(/^\/journal\/([^/]+)$/);
  if (journalMatch) {
    const slug = decodeURIComponent(journalMatch[1]);
    const article = snapshot.articles.find((a) => a.slug === slug);
    if (article) {
      const title = article.title_vi || article.title_en || 'Tạp chí Cà phê ROAR COFFEE®';
      const description = (article.excerpt_vi || 'Kiến thức cà phê chuyên sâu từ đội ngũ rang xay ROAR COFFEE® Vietnam.')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 185);
      const image = resolveAbsoluteImage(article.image_key);
      const extraMetaTags: string[] = [];
      if (article.published_at) {
        extraMetaTags.push(`<meta property="article:published_time" content="${escapeHtml(article.published_at)}" />`);
      }
      if (article.author) {
        extraMetaTags.push(`<meta property="article:author" content="${escapeHtml(article.author)}" />`);
      }
      return {
        title: `${title} | ${SITE_NAME} Journal`,
        description,
        image,
        type: 'article',
        canonicalUrl,
        extraMetaTags,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: title,
          description,
          image: [image],
          datePublished: article.published_at || new Date().toISOString(),
          author: { '@type': 'Organization', name: article.author || SITE_NAME },
          publisher: {
            '@type': 'Organization',
            name: SITE_NAME,
            logo: { '@type': 'ImageObject', url: `${SITE_ORIGIN}/pwa-512x512.png` },
          },
          mainEntityOfPage: canonicalUrl,
        },
      };
    }
  }

  // 3. Key static pages
  const matchedStatic = STATIC_ROUTE_META[cleanPath];
  if (matchedStatic) {
    const isWebApp = matchedStatic.schemaType === 'WebApplication';
    const primaryNode: Record<string, unknown> = {
      '@type': matchedStatic.schemaType || 'WebPage',
      name: matchedStatic.title,
      description: matchedStatic.description,
      url: canonicalUrl,
      ...(isWebApp
        ? {
            applicationCategory: 'UtilitiesApplication',
            operatingSystem: 'All',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'VND' },
          }
        : {}),
      publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_ORIGIN },
    };
    const graph: Array<Record<string, unknown>> = [
      primaryNode,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${SITE_ORIGIN}/` },
          { '@type': 'ListItem', position: 2, name: matchedStatic.title.split('|')[0].trim(), item: canonicalUrl },
        ],
      },
    ];
    const faqs = ROUTE_FAQ_SNIPPETS[cleanPath];
    if (faqs && faqs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: faqs.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      });
    }
    return {
      title: matchedStatic.title,
      description: matchedStatic.description,
      image: DEFAULT_IMAGE,
      type: 'website',
      canonicalUrl,
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': graph,
      },
    };
  }

  // 4. Default Brand Meta
  return {
    title: 'ROAR COFFEE® — Cà Phê Rang Mộc Tây Nguyên & Xuất Khẩu B2B',
    description:
      'Khơi bản lĩnh. Đậm chất riêng. Cà phê rang mộc cao nguyên Việt Nam: Rang Xay, Hạt Rang S18, Phin Giấy, Nhân Xanh 27 SKU và Hòa Tan cao cấp.',
    image: DEFAULT_IMAGE,
    type: 'website',
    canonicalUrl,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: SITE_ORIGIN,
    },
  };
}

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  const urlObj = new URL(req.url || '/api/og', SITE_ORIGIN);
  const targetPath = urlObj.searchParams.get('path') || '/';
  const meta = buildRouteMeta(targetPath);

  const html = `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(meta.title)}</title>
    <meta name="description" content="${escapeHtml(meta.description)}" />
    <link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />
    <meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />
    <meta property="og:locale" content="vi_VN" />
    <meta property="og:type" content="${meta.type}" />
    <meta property="og:url" content="${escapeHtml(meta.canonicalUrl)}" />
    <meta property="og:title" content="${escapeHtml(meta.title)}" />
    <meta property="og:description" content="${escapeHtml(meta.description)}" />
    <meta property="og:image" content="${escapeHtml(meta.image)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${escapeHtml(meta.title)}" />
    ${(meta.extraMetaTags || []).join('\n    ')}
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(meta.title)}" />
    <meta name="twitter:description" content="${escapeHtml(meta.description)}" />
    <meta name="twitter:image" content="${escapeHtml(meta.image)}" />
    <script type="application/ld+json">${safeJsonLd(meta.jsonLd)}</script>
  </head>
  <body style="font-family:system-ui,sans-serif;background:#F8F5EF;color:#003D25;padding:32px;">
    <main style="max-width:720px;margin:0 auto;">
      <h1>${escapeHtml(meta.title)}</h1>
      <p>${escapeHtml(meta.description)}</p>
      <p><a href="${escapeHtml(meta.canonicalUrl)}">Truy cập ROAR COFFEE® Vietnam</a></p>
      <nav aria-label="ROAR Key Links" style="margin-top:24px;font-size:14px;line-height:1.8;">
        <a href="${SITE_ORIGIN}/mua-ngay">Combo Cà Phê Rang Mộc 100% (-22%)</a> ·
        <a href="${SITE_ORIGIN}/tinh-calo-ly-ca-phe">Tính Calo Ly Cà Phê</a> ·
        <a href="${SITE_ORIGIN}/soi-nhan-ca-phe-sach">Soi Nhãn Cà Phê Sạch</a> ·
        <a href="${SITE_ORIGIN}/tinh-gia-san-tmdt">Tính Giá Sàn Shopee / TikTok Shop</a> ·
        <a href="${SITE_ORIGIN}/cham-diem-mat-bang-quan">Chấm Điểm Mặt Bằng Quán</a> ·
        <a href="${SITE_ORIGIN}/chon-may-pha-ca-phe">Tư Vấn Chọn Máy Pha</a> ·
        <a href="${SITE_ORIGIN}/shop">Cửa Hàng ROAR COFFEE®</a>
      </nav>
    </main>
  </body>
</html>`;

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=86400');
  res.end(html);
}
